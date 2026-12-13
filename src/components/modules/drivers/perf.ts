import type { FleetDriver } from '../../../types/routeiq';
import type { FleetState } from '../../../store/fleetReducer';
import type { SafetyEvent } from '../../../lib/telemetry';
import { driverSafetyProfile, feedbackAverage, type DriverSafetyProfile } from '../../../lib/safety';

export interface DriverPerf {
  trips: number;
  deliveries: number;
  onTimePct: number;
  score: number;
  incidents: number;
  overspeed: number;
  harsh: number;
  mpg: number | null;
  feedbackAvg: number | null;
  feedbackCount: number;
  safety: DriverSafetyProfile;
}

export function driverPerf(state: FleetState, d: FleetDriver, events: SafetyEvent[]): DriverPerf {
  const safety = driverSafetyProfile(d, state.incidents, events, state.training, state.documents, state.documentSettings);
  const tx = state.fuelTransactions.filter((t) => t.driverName === d.name && t.efficiencyMpg > 0 && t.unitLabel !== 'kWh');
  const fb = feedbackAverage(state.driverFeedback, d.id);
  return {
    trips: d.completedTrips ?? 0, deliveries: d.completedDeliveries ?? 0, onTimePct: d.onTimePct, score: safety.score, incidents: safety.incidents.length,
    overspeed: safety.overspeed, harsh: safety.harsh, mpg: tx.length ? Math.round((tx.reduce((s, t) => s + t.efficiencyMpg, 0) / tx.length) * 10) / 10 : null,
    feedbackAvg: fb.avg, feedbackCount: fb.count, safety,
  };
}

/** mpg is the stored unit; show km per litre when the app is set to kilometres. */
export const efficiencyText = (mpg: number | null, metric: boolean) => (mpg === null ? 'No fuel records' : metric ? `${(mpg * 0.425144).toFixed(1)} km/L` : `${mpg} mpg`);
