import type { Dispatch, DispatchPriority, DispatchStatus, FleetDriver, FleetVehicle, HubNode, LeaveRecord, CustomerDelivery } from '../types/routeiq';
import { driverAvailability } from './safety';

export const ACTIVE_DISPATCH: DispatchStatus[] = ['In Progress', 'Paused', 'Delayed'];
export const OPEN_DISPATCH: DispatchStatus[] = ['Pending', 'Approved', ...ACTIVE_DISPATCH];

export const DISPATCH_TONE: Record<DispatchStatus, string> = {
  Pending: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
  Approved: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
  'In Progress': 'bg-blue-500/15 text-blue-600 dark:text-blue-400',
  Paused: 'bg-slate-500/20 text-slate-600 dark:text-slate-300',
  Delayed: 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
  Completed: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
  Cancelled: 'bg-slate-500/15 text-slate-500',
};
export const PRIORITY_TONE: Record<DispatchPriority, string> = {
  Standard: 'text-slate-500',
  High: 'text-amber-600 dark:text-amber-400 font-semibold',
  Urgent: 'text-rose-600 dark:text-rose-400 font-semibold',
};

/** High and Urgent dispatches need approval before the trip may start. */
export const needsApproval = (d: Dispatch) => d.status === 'Pending' && d.priority !== 'Standard';

export const availableVehicles = (vehicles: FleetVehicle[]) => vehicles.filter((v) => v.status === 'Available' && (v.lifecycle ?? 'Active') === 'Active');
export const availableDrivers = (drivers: FleetDriver[], leaves: LeaveRecord[]) => drivers.filter((d) => d.status === 'Available' && driverAvailability(d, leaves) === 'Available');

export function dispatchKpis(dispatches: Dispatch[], vehicles: FleetVehicle[], drivers: FleetDriver[], leaves: LeaveRecord[]) {
  return {
    total: dispatches.length,
    pending: dispatches.filter((d) => d.status === 'Pending').length,
    awaitingApproval: dispatches.filter(needsApproval).length,
    approved: dispatches.filter((d) => d.status === 'Approved').length,
    active: dispatches.filter((d) => d.status === 'In Progress' || d.status === 'Paused').length,
    delayed: dispatches.filter((d) => d.status === 'Delayed').length,
    completed: dispatches.filter((d) => d.status === 'Completed').length,
    availableVehicles: availableVehicles(vehicles).length,
    availableDrivers: availableDrivers(drivers, leaves).length,
  };
}

export const when = (iso?: string) => (iso ? new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '–');
export const localInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

/** Pickup / destination hub for a delivery: explicit ids first, then a city match. */
export function deliveryHubs(d: CustomerDelivery, hubs: HubNode[]) {
  const byCity = (c: string) => hubs.find((h) => h.city.toLowerCase() === c.toLowerCase())?.id ?? '';
  return { origin: d.originHubId || byCity(d.originCity), destination: d.destinationHubId || byCity(d.destinationCity) };
}
