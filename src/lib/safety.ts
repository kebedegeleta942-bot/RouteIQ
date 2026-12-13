import type { FleetDriver, Incident, IncidentCategory, IncidentSeverity, IncidentStatus, TrainingRecord, ComplianceDocument, DriverFeedback, LeaveRecord, DriverDutyStatus } from '../types/routeiq';
import type { FleetState } from '../store/fleetReducer';
import type { SafetyEvent } from './telemetry';
import { documentStatus } from './documents';

export const INCIDENT_CATEGORIES: IncidentCategory[] = ['Road accident', 'Vehicle breakdown', 'Vehicle damage', 'Driver safety violation', 'Property damage', 'Delivery-related incident', 'Emergency event', 'Other operational incident'];
export const SEVERITIES: IncidentSeverity[] = ['Low', 'Medium', 'High', 'Critical'];
export const STATUSES: IncidentStatus[] = ['Reported', 'Under Review', 'Investigation', 'Action Required', 'Resolved', 'Closed'];
export const OPEN_STATUSES: IncidentStatus[] = ['Reported', 'Under Review', 'Investigation', 'Action Required'];

/** Allowed next statuses. Reopening goes back to Investigation. */
export const NEXT_STATUS: Record<IncidentStatus, IncidentStatus[]> = {
  Reported: ['Under Review'],
  'Under Review': ['Investigation', 'Resolved'],
  Investigation: ['Action Required', 'Resolved'],
  'Action Required': ['Resolved', 'Investigation'],
  Resolved: ['Closed', 'Investigation'],
  Closed: ['Investigation'],
};

export const SEVERITY_TONE: Record<IncidentSeverity, string> = {
  Low: 'bg-slate-500/15 text-slate-600 dark:text-slate-300',
  Medium: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  High: 'bg-orange-500/20 text-orange-700 dark:text-orange-300',
  Critical: 'bg-rose-500/20 text-rose-700 dark:text-rose-300',
};
export const SEVERITY_COLOR: Record<IncidentSeverity, string> = { Low: '#94A3B8', Medium: '#F59E0B', High: '#F97316', Critical: '#EF4444' };
export const STATUS_TONE_INC: Record<IncidentStatus, string> = {
  Reported: 'bg-blue-500/15 text-blue-700 dark:text-blue-300',
  'Under Review': 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300',
  Investigation: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  'Action Required': 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  Resolved: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  Closed: 'bg-slate-500/15 text-slate-600 dark:text-slate-300',
};
export const isOpen = (i: Incident) => OPEN_STATUSES.includes(i.status);
export const SEV_PENALTY: Record<IncidentSeverity, number> = { Low: 1, Medium: 3, High: 6, Critical: 10 };

/** Cost counted for an incident. A linked work order owns the repair cost, so it is not counted twice. */
export function incidentCostUsd(i: Incident, orderCost: (id: string) => number): number {
  return i.linkedWorkOrderId ? orderCost(i.linkedWorkOrderId) : i.estimatedCostUsd ?? 0;
}

/** Display label for a driver's combined duty and employment state. */
export type DriverAvailability = 'Available' | 'On trip' | 'On break' | 'Off duty' | 'On leave' | 'Inactive';
export function driverAvailability(d: FleetDriver, leaves: LeaveRecord[], now = Date.now()): DriverAvailability {
  if (d.employment === 'Inactive') return 'Inactive';
  const today = new Date(now).toISOString().slice(0, 10);
  if (d.employment === 'On Leave' || leaves.some((l) => !l.cancelled && l.driverId === d.id && l.start <= today && today <= l.end)) return 'On leave';
  const map: Record<DriverDutyStatus, DriverAvailability> = { 'On Duty - Driving': 'On trip', Available: 'Available', 'Sleeper Berth': 'On break', 'Off Duty': 'Off duty' };
  return map[d.status];
}
export const AVAIL_TONE: Record<DriverAvailability, string> = {
  Available: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  'On trip': 'bg-blue-500/15 text-blue-700 dark:text-blue-300',
  'On break': 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  'Off duty': 'bg-slate-500/15 text-slate-600 dark:text-slate-300',
  'On leave': 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  Inactive: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
};

export interface DriverSafetyProfile {
  score: number;
  baseline: number;
  penalty: number;
  incidents: Incident[];
  accidents: number;
  violations: number;
  overspeed: number;
  harsh: number;
  idling: number;
  recommendations: Array<{ title: string; reason: string }>;
}

/**
 * Safety score = seeded telemetry baseline minus penalties for incidents in the last 90 days.
 * Overspeeding and harsh-braking counts come from simulated telematics, never from a real device.
 */
export function driverSafetyProfile(
  d: FleetDriver, incidents: Incident[], events: SafetyEvent[], training: TrainingRecord[], docs: ComplianceDocument[], settings: FleetState['documentSettings'], now = Date.now(),
): DriverSafetyProfile {
  const mine = incidents.filter((i) => i.driverId === d.id);
  const recent = mine.filter((i) => now - new Date(i.occurredAt).getTime() <= 90 * 86_400_000);
  const penalty = recent.reduce((s, i) => s + SEV_PENALTY[i.severity], 0);
  const score = Math.max(40, Math.min(100, Math.round(d.safetyScore - penalty)));
  const ev = events.filter((e) => e.driverName === d.name);
  const overspeed = ev.filter((e) => e.type === 'Overspeeding').length;
  const harsh = ev.filter((e) => e.type === 'Harsh braking').length;
  const idling = ev.filter((e) => e.type === 'Excessive idling').length;
  const accidents = mine.filter((i) => i.category === 'Road accident').length;
  const violations = mine.filter((i) => i.category === 'Driver safety violation').length;
  const recs: Array<{ title: string; reason: string }> = [];
  const has = (c: string) => training.some((t) => t.driverId === d.id && t.category === c && (!t.expiresAt || new Date(t.expiresAt) > new Date(now)));
  if (accidents && !has('Defensive driving')) recs.push({ title: 'Defensive driving refresher', reason: `${accidents} road accident(s) on record and no current defensive-driving training.` });
  if ((overspeed || violations) && !has('Speed management')) recs.push({ title: 'Speed management training', reason: `${overspeed} simulated overspeeding event(s) and ${violations} recorded violation(s).` });
  if (harsh >= 2 && !has('Vehicle safety')) recs.push({ title: 'Smooth braking and following distance', reason: `${harsh} simulated harsh-braking events in the last 3 days.` });
  if (!has('First aid')) recs.push({ title: 'First aid and roadside emergency', reason: 'No current first-aid certificate recorded.' });
  const lic = docs.find((x) => x.driverId === d.id && x.category === 'Driving license');
  if (!lic) recs.push({ title: 'Add driving license record', reason: 'No license document on file.' });
  else if (['Expired', 'Expiring Soon'].includes(documentStatus(lic, settings, now))) recs.push({ title: 'Renew driving license', reason: `License ${lic.expiryDate ? `expires ${lic.expiryDate}` : 'needs attention'}.` });
  return { score, baseline: d.safetyScore, penalty, incidents: mine, accidents, violations, overspeed, harsh, idling, recommendations: recs };
}

export function feedbackAverage(fb: DriverFeedback[], driverId: string): { avg: number | null; count: number } {
  const mine = fb.filter((f) => f.driverId === driverId);
  return { avg: mine.length ? Math.round((mine.reduce((s, f) => s + f.rating, 0) / mine.length) * 10) / 10 : null, count: mine.length };
}

export const initials = (name: string) => name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
