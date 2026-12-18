import { daysUntil, documentStatus, driverRequirements, vehicleRequirements } from '../lib/documents';
import { Dispatch, FleetVehicle, NavSection, TimeframeOption } from '../types/routeiq';
import { FleetState } from './fleetReducer';
import { ACTIVE_DISPATCH_STATUSES, HealthTier, vehicleHealthTier } from './rules';

const DAY = 86_400_000;

export const TIMEFRAME_DAYS: Record<TimeframeOption, number> = { Today: 1, '7 Days': 7, '30 Days': 30 };

const fuelDate = (d?: string) => (d ? new Date(`${d}T12:00:00`).getTime() : 0);
const isElectricTx = (fuelType: string) => fuelType.includes('kWh');

export type KpiFormat = 'count' | 'percent' | 'money';
export type KpiTone = 'good' | 'bad' | 'neutral';

export interface Kpi {
  key: string;
  label: string;
  value: number;
  previous: number | null;
  changePct: number | null;
  format: KpiFormat;
  /** Whether an increase is good news. */
  higherIsBetter: boolean | null;
  tone: KpiTone;
  href: NavSection;
  hint: string;
  series: number[];
  accent: 'blue' | 'cyan' | 'purple' | 'emerald' | 'amber' | 'rose';
}

export interface WindowSpec {
  now: number;
  from: number;
  to: number;
}

const inWin = (t: number, w: WindowSpec) => t > w.from && t <= w.to;

export function deliveriesInProgressAt(state: FleetState, t: number): number {
  return state.dispatches.reduce((sum, d) => {
    if (!d.startedAt) return sum;
    const start = new Date(d.startedAt).getTime();
    const end = d.completedAt ? new Date(d.completedAt).getTime() : Infinity;
    if (d.status === 'Cancelled') return sum;
    return start <= t && t < end ? sum + d.deliveryIds.length : sum;
  }, 0);
}

function snapshotAt(state: FleetState, t: number) {
  const iso = new Date(t).toISOString().slice(0, 10);
  const exact = state.snapshots.find((s) => s.date === iso);
  return exact ?? state.snapshots[0];
}

function change(cur: number, prev: number | null): number | null {
  if (prev === null) return null;
  if (prev === 0) return cur === 0 ? 0 : null;
  return ((cur - prev) / prev) * 100;
}

function tone(chg: number | null, higherIsBetter: boolean | null): KpiTone {
  if (chg === null || higherIsBetter === null || Math.abs(chg) < 0.5) return 'neutral';
  return chg > 0 === higherIsBetter ? 'good' : 'bad';
}

export interface CostBreakdown {
  fuel: number;
  electricity: number;
  maintenance: number;
  total: number;
}

export function costsInWindow(state: FleetState, w: WindowSpec): CostBreakdown {
  let fuel = 0;
  let electricity = 0;
  for (const t of state.fuelTransactions) {
    if (!inWin(fuelDate(t.date), w)) continue;
    if (isElectricTx(t.fuelType)) electricity += t.totalCostUsd;
    else fuel += t.totalCostUsd;
  }
  let maintenance = 0;
  for (const m of state.maintenanceOrders) {
    if (m.priority === 'Completed' && m.completedDate && inWin(fuelDate(m.completedDate), w)) maintenance += m.finalCostUsd ?? m.estimatedCostUsd;
  }
  return { fuel, electricity, maintenance, total: fuel + electricity + maintenance };
}

/** Kilometres driven by trips that started in the window (active trips count by progress). */
export function kmInWindow(state: FleetState, w: WindowSpec): number {
  let km = 0;
  for (const d of state.dispatches) {
    if (!d.startedAt || !inWin(new Date(d.startedAt).getTime(), w)) continue;
    if (d.actualDistanceKm) km += d.actualDistanceKm;
    else {
      const r = state.routes.find((x) => x.id === d.routeId);
      km += d.plannedDistanceKm * ((r?.progressPct ?? 0) / 100);
    }
  }
  return km;
}

function deliveryStats(state: FleetState, w: WindowSpec) {
  const done = state.deliveries.filter((d) => d.deliveredAt && inWin(new Date(d.deliveredAt).getTime(), w));
  const onTime = done.filter((d) => d.onTime !== false).length;
  const late = done.length - onTime;
  return { completed: done.length, onTime, late, rate: done.length ? (onTime / done.length) * 100 : 100 };
}

const windows = (now: number, days: number): { cur: WindowSpec; prev: WindowSpec } => ({
  cur: { now, from: now - days * DAY, to: now },
  prev: { now, from: now - 2 * days * DAY, to: now - days * DAY },
});

function dailySeries(state: FleetState, now: number, days: number, fn: (w: WindowSpec) => number): number[] {
  return Array.from({ length: days }, (_, i) => {
    const end = now - (days - 1 - i) * DAY;
    return fn({ now, from: end - DAY, to: end });
  });
}

export function computeKpis(state: FleetState, timeframe: TimeframeOption, now = Date.now()): Kpi[] {
  const days = TIMEFRAME_DAYS[timeframe];
  const { cur, prev } = windows(now, days);
  const pastT = now - days * DAY;
  const v = state.vehicles;
  const d = state.drivers;
  const maint = v.filter((x) => x.status === 'Maintenance').length;
  const active = v.filter((x) => x.status === 'In Transit').length;
  const available = v.filter((x) => (x.status === 'Available' || x.status === 'Charging') && (x.lifecycle ?? 'Active') === 'Active').length;
  const snapPrev = snapshotAt(state, pastT);
  const trend = state.snapshots.slice(-14);
  const utilization = Math.round((active / Math.max(1, v.length - maint)) * 100);

  const delivCur = deliveryStats(state, cur);
  const delivPrev = deliveryStats(state, prev);
  const inProgress = deliveriesInProgressAt(state, now);
  const inProgressPrev = deliveriesInProgressAt(state, pastT);
  const lateNow = state.deliveries.filter((x) => x.status === 'Delayed' || x.status === 'At Risk').length;
  const costCur = costsInWindow(state, cur);
  const costPrev = costsInWindow(state, prev);

  const mk = (k: Omit<Kpi, 'changePct' | 'tone'> ): Kpi => {
    const changePct = change(k.value, k.previous);
    return { ...k, changePct, tone: tone(changePct, k.higherIsBetter) };
  };

  const snapSeries = (pick: (s: (typeof trend)[number]) => number) => trend.map(pick);
  const costSeries = (pick: (c: CostBreakdown) => number) => dailySeries(state, now, 14, (w) => pick(costsInWindow(state, w)));

  return [
    mk({ key: 'totalVehicles', label: 'Total vehicles', value: v.length, previous: snapPrev.activeVehicles + snapPrev.availableVehicles + snapPrev.maintenanceVehicles, format: 'count', higherIsBetter: null, href: 'vehicles', hint: `${v.filter((x) => x.fuelType === 'Electric').length} electric · ${v.filter((x) => x.fuelType === 'Hybrid').length} hybrid`, series: trend.map((s) => s.activeVehicles + s.availableVehicles + s.maintenanceVehicles), accent: 'blue' }),
    mk({ key: 'activeVehicles', label: 'Active vehicles', value: active, previous: snapPrev.activeVehicles, format: 'count', higherIsBetter: true, href: 'live-tracking', hint: 'Currently on trips', series: snapSeries((s) => s.activeVehicles), accent: 'cyan' }),
    mk({ key: 'availableVehicles', label: 'Available vehicles', value: available, previous: snapPrev.availableVehicles, format: 'count', higherIsBetter: null, href: 'vehicles', hint: 'Ready for dispatch', series: snapSeries((s) => s.availableVehicles), accent: 'emerald' }),
    mk({ key: 'maintVehicles', label: 'Under maintenance', value: maint, previous: snapPrev.maintenanceVehicles, format: 'count', higherIsBetter: false, href: 'maintenance', hint: 'In workshop', series: snapSeries((s) => s.maintenanceVehicles), accent: 'rose' }),
    mk({ key: 'activeDrivers', label: 'Active drivers', value: d.filter((x) => x.status === 'On Duty - Driving').length, previous: snapPrev.activeDrivers, format: 'count', higherIsBetter: true, href: 'drivers', hint: `${d.length} on roster`, series: snapSeries((s) => s.activeDrivers), accent: 'purple' }),
    mk({ key: 'availableDrivers', label: 'Available drivers', value: d.filter((x) => x.status === 'Available').length, previous: snapPrev.availableDrivers, format: 'count', higherIsBetter: null, href: 'drivers', hint: 'Ready for assignment', series: snapSeries((s) => s.availableDrivers), accent: 'emerald' }),
    mk({ key: 'utilization', label: 'Fleet utilization', value: utilization, previous: snapPrev.utilizationPct, format: 'percent', higherIsBetter: true, href: 'analytics', hint: 'Active ÷ serviceable fleet', series: snapSeries((s) => s.utilizationPct), accent: 'blue' }),
    mk({ key: 'inProgress', label: 'Deliveries in progress', value: inProgress, previous: inProgressPrev, format: 'count', higherIsBetter: null, href: 'deliveries', hint: `${state.deliveries.filter((x) => x.status === 'Pending').length} awaiting dispatch`, series: dailySeries(state, now, 14, (w) => deliveriesInProgressAt(state, w.to)), accent: 'cyan' }),
    mk({ key: 'completed', label: 'Completed deliveries', value: delivCur.completed, previous: delivPrev.completed, format: 'count', higherIsBetter: true, href: 'deliveries', hint: `Last ${days === 1 ? '24 hours' : days + ' days'}`, series: dailySeries(state, now, 14, (w) => deliveryStats(state, w).completed), accent: 'emerald' }),
    mk({ key: 'delayed', label: 'Delayed deliveries', value: lateNow + delivCur.late, previous: delivPrev.late, format: 'count', higherIsBetter: false, href: 'deliveries', hint: `${lateNow} delayed or at risk now`, series: dailySeries(state, now, 14, (w) => deliveryStats(state, w).late), accent: 'amber' }),
    mk({ key: 'onTime', label: 'On-time delivery rate', value: Number(delivCur.rate.toFixed(1)), previous: Number(delivPrev.rate.toFixed(1)), format: 'percent', higherIsBetter: true, href: 'analytics', hint: 'Delivered within SLA', series: dailySeries(state, now, 14, (w) => Number(deliveryStats(state, w).rate.toFixed(1))), accent: 'emerald' }),
    mk({ key: 'opex', label: 'Operational expenses', value: costCur.total, previous: costPrev.total, format: 'money', higherIsBetter: false, href: 'analytics', hint: 'Energy + maintenance', series: costSeries((c) => c.total), accent: 'purple' }),
    mk({ key: 'energy', label: 'Fuel & electricity', value: costCur.fuel + costCur.electricity, previous: costPrev.fuel + costPrev.electricity, format: 'money', higherIsBetter: false, href: 'fuel', hint: `${Math.round(costCur.electricity)} electric share (USD)`, series: costSeries((c) => c.fuel + c.electricity), accent: 'amber' }),
    mk({ key: 'maintenance', label: 'Maintenance expenses', value: costCur.maintenance, previous: costPrev.maintenance, format: 'money', higherIsBetter: false, href: 'maintenance', hint: 'Completed work orders', series: costSeries((c) => c.maintenance), accent: 'rose' }),
  ];
}

/* ---------- Fleet health ---------- */

export function fleetHealth(vehicles: FleetVehicle[]) {
  const order: HealthTier[] = ['Excellent', 'Good', 'Requires inspection', 'Under maintenance', 'Critical'];
  const counts = Object.fromEntries(order.map((t) => [t, 0])) as Record<HealthTier, number>;
  const byTier = Object.fromEntries(order.map((t) => [t, [] as FleetVehicle[]])) as Record<HealthTier, FleetVehicle[]>;
  vehicles.forEach((v) => {
    const t = vehicleHealthTier(v);
    counts[t] += 1;
    byTier[t].push(v);
  });
  return { order, counts, byTier };
}

/* ---------- Live operations ---------- */

export function liveOperations(state: FleetState) {
  const activeDispatches = state.dispatches.filter((d) => ACTIVE_DISPATCH_STATUSES.includes(d.status));
  const routeById = new Map(state.routes.map((r) => [r.id, r]));
  const approaching = activeDispatches
    .map((d) => ({ d, r: routeById.get(d.routeId) }))
    .filter((x) => x.r && x.r.progressPct >= 85 && x.r.progressPct < 100);
  return {
    activeTrips: activeDispatches.length,
    moving: state.vehicles.filter((v) => v.status === 'In Transit' && state.dispatches.find((d) => d.vehicleId === v.id && d.status === 'Paused') === undefined).length,
    idle: state.vehicles.filter((v) => v.status === 'Available').length,
    delayedDeliveries: state.deliveries.filter((x) => x.status === 'Delayed' || x.status === 'At Risk').length,
    approaching,
    driversOnDuty: state.drivers.filter((d) => d.status === 'On Duty - Driving').length,
  };
}

/* ---------- Financial trend ---------- */

export function costTrend(state: FleetState, timeframe: TimeframeOption, now = Date.now()) {
  const n = timeframe === '30 Days' ? 30 : 7;
  return Array.from({ length: n }, (_, i) => {
    const end = now - (n - 1 - i) * DAY;
    const c = costsInWindow(state, { now, from: end - DAY, to: end });
    const date = new Date(end);
    return { label: date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }), fuel: c.fuel, electricity: c.electricity, maintenance: c.maintenance };
  });
}

/* ---------- Alerts ---------- */

export type AlertGroup = 'critical' | 'maintenance' | 'documents' | 'deviation' | 'energy' | 'safety';
export interface OperationalAlert {
  id: string;
  group: AlertGroup;
  severity: 'critical' | 'warning' | 'info';
  title: string;
  detail: string;
  section: NavSection;
  meta?: string;
}

export function buildOperationalAlerts(state: FleetState, now = Date.now()): OperationalAlert[] {
  const out: OperationalAlert[] = [];
  const dayDiff = (iso?: string) => (iso ? Math.ceil((new Date(iso.length === 10 ? `${iso}T23:59:59` : iso).getTime() - now) / DAY) : Infinity);

  state.sosDemos.filter((x) => x.status === 'Active').forEach((x) =>
    out.push({ id: `sos-${x.id}`, group: 'critical', severity: 'critical', title: `SOS demonstration — ${x.vehicleId}`, detail: 'Demo emergency raised from Live Tracking (no real service contacted)', section: 'live-tracking' })
  );
  state.routes.filter((r) => r.status === 'Delayed').forEach((r) =>
    out.push({ id: `late-${r.id}`, group: 'critical', severity: 'critical', title: `${r.id} delayed — ${r.vehicleId}`, detail: r.delayReason ?? 'Delay recorded by dispatch', section: 'live-tracking', meta: r.corridor.split(' · ')[1] })
  );
  state.vehicles.filter((v) => v.status !== 'Maintenance' && Object.values(v.conditions).includes('Critical')).forEach((v) =>
    out.push({ id: `crit-${v.id}`, group: 'critical', severity: 'critical', title: `${v.id} has a critical component`, detail: 'Manually recorded condition marked Critical — schedule inspection.', section: 'vehicles' })
  );
  state.deliveries.filter((x) => x.status === 'Failed' && x.createdAt && now - new Date(x.createdAt).getTime() < 14 * DAY).slice(0, 2).forEach((x) =>
    out.push({ id: `fail-${x.id}`, group: 'critical', severity: 'warning', title: `${x.id} delivery failed`, detail: x.failureReason ?? 'Failed delivery attempt', section: 'deliveries' })
  );
  state.maintenanceOrders.filter((m) => m.priority === 'Critical').forEach((m) =>
    out.push({ id: `mc-${m.id}`, group: 'critical', severity: 'critical', title: `${m.vehicleId} out of service`, detail: `${m.serviceType} (${m.hubCode})`, section: 'maintenance' })
  );

  state.maintenanceOrders
    .filter((m) => m.priority === 'Overdue' || m.priority === 'Scheduled')
    .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate))
    .forEach((m) => {
      const dd = dayDiff(m.scheduledDate);
      out.push({ id: `mnt-${m.id}`, group: 'maintenance', severity: m.priority === 'Overdue' ? 'critical' : dd <= 3 ? 'warning' : 'info', title: `${m.vehicleId} · ${m.serviceType}`, detail: m.priority === 'Overdue' ? `Overdue by ${Math.abs(dd)} day(s)` : dd <= 0 ? 'Due today' : `Due in ${dd} day(s)`, section: 'maintenance', meta: m.hubCode });
    });

  if (state.documentSettings.includeInAlerts) {
    const nowMs = Date.now();
    state.documents.forEach((doc) => {
      const st = documentStatus(doc, state.documentSettings, nowMs);
      if (st === 'Valid') return;
      const dd = daysUntil(doc.expiryDate, nowMs);
      const veh = doc.vehicleId ? state.vehicles.find((x) => x.id === doc.vehicleId) : undefined;
      const drv = doc.driverId ? state.drivers.find((x) => x.id === doc.driverId) : undefined;
      if (veh && (veh.lifecycle === 'Retired')) return;
      const owner = veh ? veh.id : drv ? drv.name : 'Organization';
      const detail = st === 'Expired' ? `Expired ${Math.abs(dd ?? 0)} day(s) ago` : st === 'Expiring Soon' ? `Expires in ${dd} day(s)` : 'Uploaded but not yet verified';
      out.push({ id: `doc-${doc.id}`, group: 'documents', severity: st === 'Expired' ? 'critical' : st === 'Expiring Soon' ? 'warning' : 'info', title: `${owner} — ${doc.category.toLowerCase()}`, detail, section: drv ? 'drivers' : 'vehicles', meta: veh?.registrationNumber ?? drv?.id });
    });
    state.vehicles.filter((v) => (v.lifecycle ?? 'Active') === 'Active').forEach((v) => {
      const missing = vehicleRequirements(v, state.documents, state.documentSettings, nowMs).filter((r) => r.state === 'Missing');
      if (missing.length) out.push({ id: `docmiss-${v.id}`, group: 'documents', severity: 'warning', title: `${v.id} — missing documents`, detail: `No ${missing.map((m) => m.category.toLowerCase()).join(', ')} on file`, section: 'vehicles', meta: v.registrationNumber });
    });
    state.drivers.forEach((d) => {
      const missing = driverRequirements(d, state.documents, state.documentSettings, nowMs).filter((r) => r.state === 'Missing');
      if (missing.length) out.push({ id: `docmiss-${d.id}`, group: 'documents', severity: 'info', title: `${d.name} — missing documents`, detail: `No ${missing.map((m) => m.category.toLowerCase()).join(', ')} on file`, section: 'drivers', meta: d.id });
    });
  }

  state.incidents.filter((i) => ['Reported', 'Under Review', 'Investigation', 'Action Required'].includes(i.status) && (i.severity === 'Critical' || i.severity === 'High')).forEach((i) => {
    const driver = i.driverId ? state.drivers.find((d) => d.id === i.driverId)?.name : undefined;
    out.push({ id: `inc-${i.id}`, group: 'safety', severity: i.severity === 'Critical' ? 'critical' : 'warning', title: `${i.severity} incident ${i.id}${i.vehicleId ? ` — ${i.vehicleId}` : ''}`, detail: `${i.category} · ${i.status}${driver ? ` · ${driver}` : ''}`, section: 'drivers', meta: i.vehicleId });
  });
  state.incidents.forEach((i) => i.actions.filter((a) => !a.done && dayDiff(a.dueDate) < 0 && i.status !== 'Closed').slice(0, 1).forEach((a) => {
    out.push({ id: `inc-act-${i.id}-${a.id}`, group: 'safety', severity: 'warning', title: `Overdue corrective action on ${i.id}`, detail: `${a.description} · owner ${a.owner}`, section: 'drivers' });
  }));

  state.deliveries.filter((d) => d.status === 'Failed').slice(0, 6).forEach((d) =>
    out.push({ id: `delfail-${d.id}`, group: 'critical', severity: 'warning', title: `${d.id} failed — ${d.customerName}`, detail: `${d.failureReason ?? 'Delivery attempt failed'}. Reschedule or return to origin.`, section: 'deliveries' })
  );
  const openFb = state.customerFeedback.filter((f) => f.resolution === 'Open').length;
  const awaiting = state.dispatches.filter((d) => d.status === 'Pending' && d.priority !== 'Standard');
  if (awaiting.length) out.push({ id: 'dsp-approval', group: 'critical', severity: 'warning', title: `${awaiting.length} dispatch${awaiting.length > 1 ? 'es' : ''} awaiting approval`, detail: `${awaiting.slice(0, 3).map((d) => d.reference).join(', ')} — High and Urgent trips cannot start until approved.`, section: 'dispatch' });
  if (openFb) out.push({ id: 'cfb-open', group: 'critical', severity: 'info', title: `${openFb} customer feedback item${openFb > 1 ? 's' : ''} awaiting follow-up`, detail: 'Low ratings are opened for follow-up automatically.', section: 'deliveries' });

  state.routes.filter((r) => r.deviationKm && r.status !== 'Completed' && !state.ackedAlerts[`dev:${r.id}`]).forEach((r) =>
    out.push({ id: `dev-${r.id}`, group: 'deviation', severity: 'warning', title: `${r.id} off planned path by ${r.deviationKm} km`, detail: `${r.vehicleId} · ${r.driverName}. ${r.deviationNote ?? ''} (simulated)`, section: 'live-tracking' })
  );

  state.vehicles.filter((v) => v.status === 'In Transit' || v.status === 'Charging' || v.status === 'Available').forEach((v) => {
    const electric = v.fuelType === 'Electric';
    const limit = electric ? 25 : 20;
    if (v.fuelOrBatteryPct < limit)
      out.push({ id: `en-${v.id}`, group: 'energy', severity: v.fuelOrBatteryPct < 15 ? 'critical' : 'warning', title: `${v.id} ${electric ? 'battery' : 'fuel'} at ${v.fuelOrBatteryPct}%`, detail: `${v.manufacturer} ${v.makeModel} · ${v.status}`, section: 'fuel' });
  });

  const rank = { critical: 0, warning: 1, info: 2 } as const;
  return out.sort((a, b) => rank[a.severity] - rank[b.severity]);
}

/* ---------- Schedule ---------- */

export function todaysSchedule(state: FleetState, now = Date.now()): Dispatch[] {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const end = start.getTime() + 2 * DAY;
  return state.dispatches
    .filter((d) => {
      if (d.status === 'Cancelled' || d.status === 'Completed') return false;
      const dep = new Date(d.scheduledDeparture).getTime();
      return ACTIVE_DISPATCH_STATUSES.includes(d.status) || (dep >= start.getTime() && dep < end);
    })
    .sort((a, b) => a.scheduledDeparture.localeCompare(b.scheduledDeparture));
}
