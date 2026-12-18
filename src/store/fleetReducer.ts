import {
  ActivityRecord,
  AppNotification,
  CustomerDelivery,
  Customer,
  ServiceAgreement,
  CustomerFeedback,
  DeliveryEvent,
  DeliveryMessage,
  DeliveryStatus,
  Dispatch,
  FleetDriver,
  FleetSnapshot,
  FleetVehicle,
  FreightRoute,
  FuelTransaction,
  GeneralSettingsState,
  HubNode,
  HubVisit,
  MaintenanceCategory,
  MaintenanceOrder,
  OrganizationSettingsState,
  RepairTicket,
  RouteStatus,
  CorridorMetric,
  UserProfileState,
  VehicleConditionMap,
  VehicleOperationalStatus,
  DriverDutyStatus,
  Geofence,
  SosDemo,
  ComplianceDocument,
  DocumentSettings,
  InspectionRecord,
  VehicleLifecycle,
  Incident,
  TrainingRecord,
  LeaveRecord,
  DriverFeedback,
  DriverEmployment,
} from '../types/routeiq';
import { recomputeHubStats } from '../data/seed';
import { KM_PER_MILE } from '../data/seed/helpers';
import { nextParkingSlot } from './rules';

export interface FleetState {
  version: number;
  seededAt: string;
  hubs: HubNode[];
  routes: FreightRoute[];
  vehicles: FleetVehicle[];
  drivers: FleetDriver[];
  deliveries: CustomerDelivery[];
  customers: Customer[];
  agreements: ServiceAgreement[];
  customerFeedback: CustomerFeedback[];
  dispatches: Dispatch[];
  maintenanceOrders: MaintenanceOrder[];
  repairTickets: RepairTicket[];
  fuelTransactions: FuelTransaction[];
  notifications: AppNotification[];
  activities: ActivityRecord[];
  hubVisits: HubVisit[];
  snapshots: FleetSnapshot[];
  corridorMetrics: CorridorMetric[];
  orgSettings: OrganizationSettingsState;
  userProfile: UserProfileState;
  generalSettings: GeneralSettingsState;
  geofences: Geofence[];
  sosDemos: SosDemo[];
  /** alert id → ISO timestamp it was acknowledged. */
  ackedAlerts: Record<string, string>;
  documents: ComplianceDocument[];
  documentSettings: DocumentSettings;
  incidents: Incident[];
  training: TrainingRecord[];
  leaves: LeaveRecord[];
  driverFeedback: DriverFeedback[];
}

export const STATE_VERSION = 3;

const MAINT_TO_CONDITION: Record<MaintenanceCategory, keyof VehicleConditionMap> = {
  'Engine Maintenance': 'engine',
  'Tire Maintenance': 'tires',
  'Brake System': 'brakes',
  'Transmission & Gearbox': 'transmission',
  'Electrical System': 'battery',
  'Cooling System': 'cooling',
  'Suspension & Steering': 'suspension',
};

type Note = Pick<AppNotification, 'category' | 'severity' | 'title' | 'message' | 'targetSection'>;
type Act = Pick<ActivityRecord, 'category' | 'title' | 'detail' | 'entityId'>;

export type FleetAction =
  | { type: 'REGISTER_VEHICLE'; vehicle: FleetVehicle; at: string }
  | { type: 'UPDATE_VEHICLE'; vehicle: FleetVehicle }
  | { type: 'UPDATE_VEHICLE_STATUS'; id: string; status: VehicleOperationalStatus }
  | { type: 'ADD_DRIVER'; driver: FleetDriver; at: string }
  | { type: 'UPDATE_DRIVER_STATUS'; id: string; status: DriverDutyStatus }
  | { type: 'UPDATE_DRIVER'; id: string; patch: Partial<FleetDriver> }
  | { type: 'SET_DRIVER_EMPLOYMENT'; id: string; employment: DriverEmployment; reason: string; at: string }
  | { type: 'ADD_INCIDENT'; incident: Incident; at: string }
  | { type: 'UPDATE_INCIDENT'; incident: Incident; at: string; activity?: string }
  | { type: 'ADD_TRAINING'; record: TrainingRecord; at: string }
  | { type: 'DELETE_TRAINING'; id: string }
  | { type: 'ADD_LEAVE'; record: LeaveRecord; at: string }
  | { type: 'CANCEL_LEAVE'; id: string; at: string }
  | { type: 'ASSIGN_DRIVER'; vehicleId: string; driverId: string | null; at: string }
  | { type: 'CREATE_DELIVERY'; delivery: CustomerDelivery; at: string }
  | { type: 'UPDATE_DELIVERY_STATUS'; id: string; status: DeliveryStatus; at: string }
  | { type: 'PATCH_DELIVERY'; id: string; patch: Partial<CustomerDelivery>; event?: DeliveryEvent; messages?: DeliveryMessage[]; title?: string; detail?: string; severity?: 'Info' | 'Medium' | 'High'; notify?: boolean; at: string }
  | { type: 'ADD_CUSTOMER'; customer: Customer; at: string }
  | { type: 'UPDATE_CUSTOMER'; id: string; patch: Partial<Customer> }
  | { type: 'ADD_AGREEMENT'; agreement: ServiceAgreement }
  | { type: 'UPDATE_AGREEMENT'; id: string; patch: Partial<ServiceAgreement> }
  | { type: 'ADD_CUSTOMER_FEEDBACK'; feedback: CustomerFeedback }
  | { type: 'UPDATE_CUSTOMER_FEEDBACK'; id: string; patch: Partial<CustomerFeedback> }
  | { type: 'CREATE_DISPATCH'; dispatch: Dispatch; route: FreightRoute; at: string }
  | { type: 'APPROVE_DISPATCH'; id: string; at: string; by?: string; note?: string }
  | { type: 'PATCH_DISPATCH'; id: string; at: string; event: string; note?: string; patch?: Partial<Dispatch> }
  | { type: 'REASSIGN_DISPATCH'; id: string; at: string; vehicleId: string; driverId: string; reason: string }
  | { type: 'START_TRIP'; id: string; at: string }
  | { type: 'PAUSE_TRIP'; id: string; at: string }
  | { type: 'RESUME_TRIP'; id: string; at: string }
  | { type: 'ADVANCE_TRIP'; id: string; pct: number }
  | { type: 'COMPLETE_TRIP'; id: string; at: string; actualKm: number; actualHours: number }
  | { type: 'CANCEL_DISPATCH'; id: string; at: string; reason?: string; rejected?: boolean }
  | { type: 'RECORD_DELAY'; id: string; reason: string; at: string }
  | { type: 'CREATE_ROUTE'; route: FreightRoute; at: string }
  | { type: 'UPDATE_ROUTE_STATUS'; routeId: string; status: RouteStatus; at: string; actualKm?: number; actualHours?: number }
  | { type: 'CREATE_MAINTENANCE'; order: MaintenanceOrder; ticket?: RepairTicket; takeOutOfService: boolean; at: string }
  | {
      type: 'COMPLETE_MAINTENANCE';
      id: string;
      at: string;
      payload: { finalCostUsd: number; completedDate: string; beforeImageUrl?: string; afterImageUrl?: string; markSystemHealthy: boolean };
    }
  | { type: 'ADD_REPAIR_TICKET'; ticket: RepairTicket }
  | { type: 'UPDATE_REPAIR_TICKET'; ticket: RepairTicket; markSystemHealthy?: boolean }
  | { type: 'RECORD_FUEL'; tx: FuelTransaction; at: string }
  | { type: 'UPDATE_FUEL'; tx: FuelTransaction }
  | { type: 'DELETE_FUEL'; id: string }
  | { type: 'REGISTER_HUB'; hub: HubNode; at: string }
  | { type: 'HUB_ARRIVAL'; visit: HubVisit; at: string }
  | { type: 'HUB_DEPARTURE'; visitId: string; at: string }
  | { type: 'PUSH_NOTIFICATION'; notification: AppNotification }
  | { type: 'MARK_NOTIFICATION_READ'; id: string }
  | { type: 'MARK_ALL_NOTIFICATIONS_READ' }
  | { type: 'SET_ORG_SETTINGS'; value: OrganizationSettingsState }
  | { type: 'SET_USER_PROFILE'; value: UserProfileState }
  | { type: 'SET_GENERAL_SETTINGS'; value: GeneralSettingsState }
  | { type: 'ADD_GEOFENCE'; geofence: Geofence; at: string }
  | { type: 'UPDATE_GEOFENCE'; geofence: Geofence }
  | { type: 'DELETE_GEOFENCE'; id: string; at: string }
  | { type: 'ACK_ALERT'; id: string; at: string }
  | { type: 'TRIGGER_SOS'; sos: SosDemo }
  | { type: 'RESOLVE_SOS'; id: string; at: string }
  | { type: 'ADD_DOCUMENT'; doc: ComplianceDocument; at: string }
  | { type: 'UPDATE_DOCUMENT'; doc: ComplianceDocument; at: string; activity?: string }
  | { type: 'DELETE_DOCUMENT'; id: string; at: string }
  | { type: 'SET_DOCUMENT_SETTINGS'; value: DocumentSettings }
  | { type: 'SET_VEHICLE_LIFECYCLE'; id: string; lifecycle: VehicleLifecycle; reason: string; at: string }
  | { type: 'RECORD_INSPECTION'; vehicleId: string; inspection: InspectionRecord; at: string }
  | { type: 'REPLACE_STATE'; state: FleetState };

/* ---------- helpers ---------- */

function withNote(s: FleetState, n: Note, at: string): AppNotification[] {
  const id = `NOTIF-${s.notifications.length + 1}-${at.slice(11, 19).replace(/:/g, '')}`;
  return [{ ...n, id, read: false, timestamp: 'Just now', at }, ...s.notifications];
}

function withAct(s: FleetState, a: Act, at: string): ActivityRecord[] {
  const id = `ACT-${s.activities.length + 1}-${at.slice(11, 19).replace(/:/g, '')}`;
  const d = new Date(at);
  const ts = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return [{ ...a, id, at, timestamp: ts }, ...s.activities].slice(0, 120);
}

function withHubStats(s: FleetState, visits: HubVisit[]): Pick<FleetState, 'hubVisits' | 'hubs'> {
  return { hubVisits: visits, hubs: recomputeHubStats(s.hubs, visits) };
}

/** Keep vehicle and driver expiry fields in step with their documents so every module agrees. */
function syncExpiry(s: FleetState, doc: ComplianceDocument, cleared = false): Pick<FleetState, 'vehicles' | 'drivers'> {
  const expiry = cleared ? undefined : doc.expiryDate;
  let { vehicles, drivers } = s;
  if (doc.vehicleId && doc.category === 'Vehicle registration') vehicles = vehicles.map((v) => (v.id === doc.vehicleId ? { ...v, registrationExpiry: expiry } : v));
  if (doc.vehicleId && doc.category === 'Insurance') vehicles = vehicles.map((v) => (v.id === doc.vehicleId ? { ...v, insuranceExpiry: expiry } : v));
  if (doc.driverId && doc.category === 'Driving license') drivers = drivers.map((d) => (d.id === doc.driverId ? { ...d, licenseExpiry: expiry } : d));
  return { vehicles, drivers };
}

const mapRoute = (s: FleetState, id: string, fn: (r: FreightRoute) => FreightRoute) =>
  s.routes.map((r) => (r.id === id ? fn(r) : r));

const hubCodeOf = (s: FleetState, id: string) => s.hubs.find((h) => h.id === id)?.code ?? id;
const hubCityOf = (s: FleetState, id: string) => s.hubs.find((h) => h.id === id)?.city ?? id;

function applyStart(s: FleetState, d: Dispatch, at: string): FleetState {
  const origin = hubCityOf(s, d.originHubId);
  const dest = hubCityOf(s, d.destinationHubId);
  let visits = s.hubVisits.map((v) =>
    v.vehicleId === d.vehicleId && !v.departure ? { ...v, departure: at } : v
  );
  const next: FleetState = {
    ...s,
    dispatches: s.dispatches.map((x) => (x.id === d.id ? { ...x, status: 'In Progress', startedAt: at } : x)),
    routes: mapRoute(s, d.routeId, (r) => ({ ...r, status: 'En Route', progressPct: Math.max(r.progressPct, 4), departureAt: at })),
    vehicles: s.vehicles.map((v) =>
      v.id === d.vehicleId
        ? { ...v, status: 'In Transit', currentRouteId: d.routeId, utilizationPct: Math.max(v.utilizationPct, 80), deliveryHistory: [...d.deliveryIds.slice(0, 1).map((id) => ({ id, date: at.slice(0, 10), lane: `${origin} → ${dest}`, status: 'In Transit' })), ...v.deliveryHistory] }
        : v
    ),
    drivers: s.drivers.map((dr) => (dr.id === d.driverId ? { ...dr, status: 'On Duty - Driving', activeRouteId: d.routeId } : dr)),
    deliveries: s.deliveries.map((x) => (d.deliveryIds.includes(x.id) && ['Assigned', 'Pending'].includes(x.status) ? { ...x, status: 'In Transit' } : x)),
    ...withHubStats(s, visits),
  };
  visits = next.hubVisits;
  return {
    ...next,
    notifications: withNote(next, { category: 'Dispatch', severity: 'Info', title: `${d.reference} trip started`, message: `${d.vehicleId} departed ${hubCodeOf(s, d.originHubId)} for ${hubCodeOf(s, d.destinationHubId)} with ${d.deliveryIds.length} deliveries.`, targetSection: 'live-tracking' }, at),
    activities: withAct(next, { category: 'Dispatch', title: `${d.reference} departed ${hubCodeOf(s, d.originHubId)}`, detail: `${d.vehicleId} · ${d.deliveryIds.length} deliveries · simulated tracking`, entityId: d.id }, at),
  };
}

function applyComplete(s: FleetState, d: Dispatch, at: string, actualKm: number, actualHours: number): FleetState {
  const plannedHours = (new Date(d.expectedArrival).getTime() - new Date(d.scheduledDeparture).getTime()) / 3_600_000;
  const onTime = d.status !== 'Delayed' && actualHours <= plannedHours * 1.15;
  const miles = actualKm / KM_PER_MILE;
  const slot = nextParkingSlot(s.hubVisits, d.destinationHubId);
  const visit: HubVisit = {
    id: `HV-${s.hubVisits.length + 900}-${at.slice(14, 19).replace(':', '')}`,
    hubId: d.destinationHubId,
    vehicleId: d.vehicleId,
    driverId: d.driverId,
    arrival: at,
    parkingSlot: slot,
    reason: 'Trip completed — cargo unloading',
  };
  const next: FleetState = {
    ...s,
    dispatches: s.dispatches.map((x) => (x.id === d.id ? { ...x, status: 'Completed', completedAt: at, actualDistanceKm: actualKm, actualDurationHours: Number(actualHours.toFixed(1)), notes: onTime ? 'Trip completed (simulated).' : 'Trip completed behind schedule (simulated).' } : x)),
    routes: mapRoute(s, d.routeId, (r) => ({ ...r, status: 'Completed', progressPct: 100, completedAt: at, actualDistanceMiles: Number(miles.toFixed(1)), stops: r.stops.map((st) => ({ ...st, status: 'Departed' as const })) })),
    deliveries: s.deliveries.map((x) => (d.deliveryIds.includes(x.id) && !['Failed', 'Returned', 'Cancelled', 'Pending'].includes(x.status) ? { ...x, status: 'Delivered', deliveredAt: at, onTime, history: [...(x.history ?? []), { at, status: 'Delivered' as const, note: 'Trip completed' }] } : x)),
    vehicles: s.vehicles.map((v) =>
      v.id === d.vehicleId
        ? {
            ...v,
            status: 'Available',
            currentRouteId: null,
            odometerMiles: Math.round((v.odometerMiles + miles) * 10) / 10,
            nextServiceMiles: Math.max(0, Math.round(v.nextServiceMiles - miles)),
            fuelOrBatteryPct: Math.max(8, v.fuelOrBatteryPct - Math.min(45, Math.round(actualKm / 9))),
            deliveryHistory: v.deliveryHistory.map((h) => (d.deliveryIds.includes(h.id) ? { ...h, status: 'Delivered' } : h)),
          }
        : v
    ),
    drivers: s.drivers.map((dr) =>
      dr.id === d.driverId
        ? {
            ...dr,
            status: 'Available',
            activeRouteId: null,
            completedTrips: (dr.completedTrips ?? 0) + 1,
            completedDeliveries: (dr.completedDeliveries ?? 0) + d.deliveryIds.length,
            milesDriven30d: Math.round(dr.milesDriven30d + miles),
            hosRemainingHours: Math.max(0, Number((dr.hosRemainingHours - actualHours).toFixed(1))),
          }
        : dr
    ),
    ...withHubStats(s, [visit, ...s.hubVisits]),
  };
  return {
    ...next,
    notifications: withNote(next, { category: 'Dispatch', severity: onTime ? 'Info' : 'Medium', title: `${d.reference} completed`, message: `${d.vehicleId} reached ${hubCodeOf(s, d.destinationHubId)} after ${Math.round(actualKm)} km · ${actualHours.toFixed(1)} h (simulated).`, targetSection: 'dispatch' }, at),
    activities: withAct(next, { category: 'Delivery', title: `${d.reference} completed at ${hubCodeOf(s, d.destinationHubId)}`, detail: `${d.vehicleId} · ${Math.round(actualKm)} km · ${d.deliveryIds.length} deliveries delivered`, entityId: d.id }, at),
  };
}

/** Appends a dispatch audit-trail event whenever a dispatch is created or changes status. */
export function fleetReducer(s: FleetState, a: FleetAction): FleetState {
  const next = baseReducer(s, a);
  if (next === s || next.dispatches === s.dispatches || a.type === 'REPLACE_STATE') return next;
  const at = ('at' in a && typeof a.at === 'string' ? a.at : undefined) ?? new Date().toISOString();
  const note = 'reason' in a && typeof a.reason === 'string' ? a.reason : 'note' in a && typeof a.note === 'string' ? a.note : undefined;
  const prev = new Map(s.dispatches.map((d) => [d.id, d]));
  const dispatches = next.dispatches.map((d) => {
    const before = prev.get(d.id);
    if (!before) return d.history?.length ? d : { ...d, history: [{ at, event: 'Created', note: `${d.priority} priority · ${d.deliveryIds.length} deliveries` }] };
    if (before.status === d.status) return d;
    const label = a.type === 'CANCEL_DISPATCH' && a.rejected ? 'Rejected' : d.status === 'Approved' ? 'Approved' : d.status === 'In Progress' ? (before.status === 'Paused' ? 'Resumed' : before.status === 'Delayed' ? 'Back on schedule' : 'Trip started') : d.status;
    return { ...d, history: [...(d.history ?? []), { at, event: label, note }] };
  });
  return { ...next, dispatches };
}

function baseReducer(s: FleetState, a: FleetAction): FleetState {
  switch (a.type) {
    case 'REPLACE_STATE':
      return a.state;

    case 'REGISTER_VEHICLE':
      return {
        ...s,
        vehicles: [a.vehicle, ...s.vehicles],
        notifications: withNote(s, { category: 'Fleet', severity: 'Info', title: `Vehicle ${a.vehicle.id} registered`, message: `${a.vehicle.manufacturer} ${a.vehicle.makeModel} (${a.vehicle.registrationNumber}) added and available for dispatch.`, targetSection: 'vehicles' }, a.at),
        activities: withAct(s, { category: 'Fleet', title: `Vehicle ${a.vehicle.id} registered`, detail: `${a.vehicle.registrationNumber} · ${a.vehicle.category}`, entityId: a.vehicle.id }, a.at),
      };
    case 'UPDATE_VEHICLE':
      return { ...s, vehicles: s.vehicles.map((v) => (v.id === a.vehicle.id ? a.vehicle : v)) };
    case 'UPDATE_VEHICLE_STATUS':
      return { ...s, vehicles: s.vehicles.map((v) => (v.id === a.id ? { ...v, status: a.status } : v)) };

    case 'ADD_DRIVER':
      return {
        ...s,
        drivers: [a.driver, ...s.drivers],
        activities: withAct(s, { category: 'Fleet', title: `Driver ${a.driver.name} added`, detail: `${a.driver.id} · ${a.driver.licenseClass}`, entityId: a.driver.id }, a.at),
      };
    case 'UPDATE_DRIVER_STATUS':
      return { ...s, drivers: s.drivers.map((d) => (d.id === a.id ? { ...d, status: a.status } : d)) };

    case 'ASSIGN_DRIVER': {
      const vehicle = s.vehicles.find((v) => v.id === a.vehicleId);
      const driver = a.driverId ? s.drivers.find((d) => d.id === a.driverId) : null;
      if (!vehicle) return s;
      const prevDriverId = vehicle.driverId ?? null;
      return {
        ...s,
        vehicles: s.vehicles.map((v) => {
          if (v.id === a.vehicleId)
            return {
              ...v,
              driverId: driver?.id ?? null,
              driverName: driver?.name ?? null,
              assignedDriversHistory: driver && !v.assignedDriversHistory.includes(driver.name) ? [...v.assignedDriversHistory, driver.name] : v.assignedDriversHistory,
            };
          if (driver && v.driverId === driver.id) return { ...v, driverId: null, driverName: null };
          return v;
        }),
        drivers: s.drivers.map((d) => {
          if (driver && d.id === driver.id) return { ...d, assignedVehicleId: a.vehicleId };
          if (d.id === prevDriverId || (driver && d.assignedVehicleId === a.vehicleId)) return { ...d, assignedVehicleId: null };
          return d;
        }),
        activities: withAct(s, { category: 'Fleet', title: driver ? `${driver.name} assigned to ${a.vehicleId}` : `Driver unassigned from ${a.vehicleId}`, detail: 'Assignment visible in Vehicles and Drivers', entityId: a.vehicleId }, a.at),
      };
    }

    case 'CREATE_DELIVERY':
      return {
        ...s,
        deliveries: [a.delivery, ...s.deliveries],
        notifications: withNote(s, { category: 'Dispatch', severity: 'Info', title: `Delivery ${a.delivery.id} awaiting dispatch`, message: `${a.delivery.customerName}: ${a.delivery.originCity} → ${a.delivery.destinationCity}.`, targetSection: 'deliveries' }, a.at),
        activities: withAct(s, { category: 'Delivery', title: `Delivery ${a.delivery.id} created`, detail: `${a.delivery.customerName} · ${a.delivery.cargoSummary}`, entityId: a.delivery.id }, a.at),
      };
    case 'UPDATE_DELIVERY_STATUS':
      return {
        ...s,
        deliveries: s.deliveries.map((d) => (d.id === a.id ? { ...d, status: a.status, deliveredAt: a.status === 'Delivered' ? a.at : d.deliveredAt, onTime: a.status === 'Delivered' ? d.onTime ?? true : d.onTime } : d)),
      };

    case 'CREATE_DISPATCH': {
      const d = a.dispatch;
      return {
        ...s,
        dispatches: [d, ...s.dispatches],
        routes: [a.route, ...s.routes],
        deliveries: s.deliveries.map((x) => (d.deliveryIds.includes(x.id) ? { ...x, status: 'Assigned', routeId: a.route.id, dispatchId: d.id, vehicleId: d.vehicleId, driverId: d.driverId } : x)),
        notifications: withNote(s, { category: 'Dispatch', severity: 'Info', title: `${d.reference} created`, message: `${d.vehicleId} · ${d.deliveryIds.length} deliveries · ${hubCodeOf(s, d.originHubId)} → ${hubCodeOf(s, d.destinationHubId)}.`, targetSection: 'dispatch' }, a.at),
        activities: withAct(s, { category: 'Dispatch', title: `${d.reference} created`, detail: `${d.vehicleId} · ${d.priority} priority`, entityId: d.id }, a.at),
      };
    }
    case 'APPROVE_DISPATCH':
      return { ...s, dispatches: s.dispatches.map((d) => (d.id === a.id && d.status === 'Pending' ? { ...d, status: 'Approved', approvedBy: a.by ?? 'Operations', approvedAt: a.at, approvalNote: a.note } : d)), activities: withAct(s, { category: 'Dispatch', title: `Dispatch approved`, detail: a.id, entityId: a.id }, a.at) };
    case 'PATCH_DISPATCH': {
      const d = s.dispatches.find((x) => x.id === a.id);
      if (!d) return s;
      return {
        ...s,
        dispatches: s.dispatches.map((x) => (x.id === a.id ? { ...x, ...a.patch, history: [...(x.history ?? []), { at: a.at, event: a.event, note: a.note }] } : x)),
      };
    }
    case 'REASSIGN_DISPATCH': {
      const d = s.dispatches.find((x) => x.id === a.id);
      if (!d) return s;
      const newVeh = s.vehicles.find((v) => v.id === a.vehicleId);
      const newDrv = s.drivers.find((x) => x.id === a.driverId);
      if (!newVeh || !newDrv) return s;
      const live = ['In Progress', 'Paused', 'Delayed'].includes(d.status);
      const vChanged = a.vehicleId !== d.vehicleId;
      const dChanged = a.driverId !== d.driverId;
      const parts = [vChanged ? `vehicle ${d.vehicleId} → ${a.vehicleId}` : '', dChanged ? `driver ${d.driverId} → ${a.driverId}` : ''].filter(Boolean).join(', ');
      return {
        ...s,
        dispatches: s.dispatches.map((x) => (x.id === a.id ? { ...x, vehicleId: a.vehicleId, driverId: a.driverId, history: [...(x.history ?? []), { at: a.at, event: `Reassigned: ${parts}`, note: a.reason }] } : x)),
        routes: mapRoute(s, d.routeId, (r) => ({ ...r, vehicleId: a.vehicleId, vehicleType: newVeh.vehicleType, driverName: newDrv.name, driverId: newDrv.id })),
        deliveries: s.deliveries.map((x) => (d.deliveryIds.includes(x.id) ? { ...x, vehicleId: a.vehicleId, driverId: a.driverId } : x)),
        vehicles: s.vehicles.map((v) => {
          if (vChanged && v.id === d.vehicleId && live) return { ...v, status: 'Available', currentRouteId: null };
          if (vChanged && v.id === a.vehicleId && live) return { ...v, status: 'In Transit', currentRouteId: d.routeId };
          return v;
        }),
        drivers: s.drivers.map((x) => {
          if (dChanged && x.id === d.driverId && live) return { ...x, status: 'Available', activeRouteId: null };
          if (dChanged && x.id === a.driverId && live) return { ...x, status: 'On Duty - Driving', activeRouteId: d.routeId };
          return x;
        }),
        notifications: withNote(s, { category: 'Dispatch', severity: 'Info', title: `${d.reference} reassigned`, message: `${parts}. Reason: ${a.reason}`, targetSection: 'dispatch' }, a.at),
        activities: withAct(s, { category: 'Dispatch', title: `${d.reference} reassigned`, detail: parts, entityId: d.id }, a.at),
      };
    }
    case 'START_TRIP': {
      const d = s.dispatches.find((x) => x.id === a.id);
      if (!d || !['Pending', 'Approved'].includes(d.status)) return s;
      return applyStart(s, d, a.at);
    }
    case 'PAUSE_TRIP':
    case 'RESUME_TRIP': {
      const pause = a.type === 'PAUSE_TRIP';
      const d = s.dispatches.find((x) => x.id === a.id);
      if (!d) return s;
      return {
        ...s,
        dispatches: s.dispatches.map((x) => (x.id === a.id ? { ...x, status: pause ? 'Paused' : 'In Progress' } : x)),
        activities: withAct(s, { category: 'Dispatch', title: `${d.reference} ${pause ? 'paused' : 'resumed'}`, detail: d.vehicleId, entityId: d.id }, a.at),
      };
    }
    case 'ADVANCE_TRIP': {
      const d = s.dispatches.find((x) => x.id === a.id);
      if (!d) return s;
      return { ...s, routes: mapRoute(s, d.routeId, (r) => ({ ...r, progressPct: Math.min(99, Math.max(r.progressPct, a.pct)) })) };
    }
    case 'COMPLETE_TRIP': {
      const d = s.dispatches.find((x) => x.id === a.id);
      if (!d || !['In Progress', 'Paused', 'Delayed'].includes(d.status)) return s;
      return applyComplete(s, d, a.at, a.actualKm, a.actualHours);
    }
    case 'CANCEL_DISPATCH': {
      const d = s.dispatches.find((x) => x.id === a.id);
      if (!d || !['Pending', 'Approved'].includes(d.status)) return s;
      return {
        ...s,
        dispatches: s.dispatches.map((x) => (x.id === a.id ? { ...x, status: 'Cancelled', rejectionReason: a.reason } : x)),
        routes: mapRoute(s, d.routeId, (r) => ({ ...r, status: 'Scheduled' as const, delayReason: 'Dispatch cancelled' })),
        deliveries: s.deliveries.map((x) => (d.deliveryIds.includes(x.id) ? { ...x, status: 'Pending', dispatchId: '', vehicleId: undefined, driverId: undefined, routeId: '' } : x)),
        activities: withAct(s, { category: 'Dispatch', title: `${d.reference} cancelled`, detail: 'Deliveries returned to the unassigned list', entityId: d.id }, a.at),
      };
    }
    case 'RECORD_DELAY': {
      const d = s.dispatches.find((x) => x.id === a.id);
      if (!d) return s;
      return {
        ...s,
        dispatches: s.dispatches.map((x) => (x.id === a.id ? { ...x, status: 'Delayed', delayReason: a.reason } : x)),
        routes: mapRoute(s, d.routeId, (r) => ({ ...r, status: 'Delayed', delayReason: a.reason, onTimeProbability: Math.min(r.onTimeProbability, 70) })),
        deliveries: s.deliveries.map((x) => (d.deliveryIds.includes(x.id) && ['In Transit', 'Out for Delivery', 'Picked Up'].includes(x.status) ? { ...x, status: 'At Risk' } : x)),
        notifications: withNote(s, { category: 'Delay Alerts', severity: 'High', title: `${d.reference} delayed`, message: a.reason, targetSection: 'dispatch' }, a.at),
        activities: withAct(s, { category: 'Alert', title: `${d.reference} delay recorded`, detail: a.reason, entityId: d.id }, a.at),
      };
    }

    case 'CREATE_ROUTE':
      return { ...s, routes: [a.route, ...s.routes], activities: withAct(s, { category: 'Route', title: `Route ${a.route.id} planned`, detail: a.route.corridor, entityId: a.route.id }, a.at) };
    case 'UPDATE_ROUTE_STATUS': {
      const r = s.routes.find((x) => x.id === a.routeId);
      if (!r) return s;
      const linked = r.dispatchId ? s.dispatches.find((d) => d.id === r.dispatchId) : undefined;
      if (a.status === 'Completed' && linked && ['In Progress', 'Paused', 'Delayed'].includes(linked.status)) {
        return applyComplete(s, linked, a.at, a.actualKm ?? linked.plannedDistanceKm, a.actualHours ?? r.estimatedHours);
      }
      if (a.status === 'En Route' && linked && ['Pending', 'Approved'].includes(linked.status)) return applyStart(s, linked, a.at);
      const progress = a.status === 'Completed' ? 100 : a.status === 'En Route' && r.progressPct === 0 ? 14 : r.progressPct;
      return {
        ...s,
        routes: mapRoute(s, r.id, (x) => ({ ...x, status: a.status, progressPct: progress, delayReason: a.status === 'On Schedule' ? undefined : x.delayReason })),
        dispatches: linked ? s.dispatches.map((d) => (d.id === linked.id ? { ...d, status: a.status === 'Delayed' ? 'Delayed' : d.status === 'Delayed' && a.status === 'On Schedule' ? 'In Progress' : d.status } : d)) : s.dispatches,
      };
    }

    case 'CREATE_MAINTENANCE': {
      const v = s.vehicles.find((x) => x.id === a.order.vehicleId);
      const out = a.takeOutOfService && v && v.status !== 'In Transit';
      const key = MAINT_TO_CONDITION[a.order.category];
      return {
        ...s,
        maintenanceOrders: [a.order, ...s.maintenanceOrders],
        repairTickets: a.ticket ? [a.ticket, ...s.repairTickets] : s.repairTickets,
        vehicles: s.vehicles.map((x) =>
          x.id === a.order.vehicleId
            ? { ...x, status: out ? 'Maintenance' : x.status, conditions: a.order.priority === 'Critical' ? { ...x.conditions, [key]: 'Critical' } : x.conditions[key] === 'Healthy' ? { ...x.conditions, [key]: 'Needs attention' } : x.conditions }
            : x
        ),
        notifications: withNote(s, { category: 'Maintenance', severity: a.order.priority === 'Critical' ? 'High' : 'Medium', title: `Maintenance requested — ${a.order.vehicleId}`, message: `${a.order.serviceType}${out ? ' · vehicle moved to Under Maintenance and blocked from dispatch.' : '.'}`, targetSection: 'maintenance' }, a.at),
        activities: withAct(s, { category: 'Maintenance', title: `${a.order.id} created for ${a.order.vehicleId}`, detail: a.order.serviceType, entityId: a.order.id }, a.at),
      };
    }
    case 'COMPLETE_MAINTENANCE': {
      const order = s.maintenanceOrders.find((m) => m.id === a.id);
      if (!order) return s;
      const key = MAINT_TO_CONDITION[order.category];
      const stillCritical = s.maintenanceOrders.some((m) => m.id !== a.id && m.vehicleId === order.vehicleId && m.priority === 'Critical');
      return {
        ...s,
        maintenanceOrders: s.maintenanceOrders.map((m) => (m.id === a.id ? { ...m, priority: 'Completed', finalCostUsd: a.payload.finalCostUsd, completedDate: a.payload.completedDate, beforeImageUrl: a.payload.beforeImageUrl ?? m.beforeImageUrl, afterImageUrl: a.payload.afterImageUrl ?? m.afterImageUrl } : m)),
        repairTickets: s.repairTickets.map((t) => (t.vehicleId === order.vehicleId && t.component === order.category && !['Completed', 'Cancelled'].includes(t.status) ? { ...t, status: 'Completed', finalCostUsd: a.payload.finalCostUsd, completedDate: a.payload.completedDate } : t)),
        vehicles: s.vehicles.map((v) =>
          v.id === order.vehicleId
            ? {
                ...v,
                status: v.status === 'Maintenance' && !stillCritical ? 'Available' : v.status,
                lastMaintenanceDate: a.payload.completedDate,
                conditions: a.payload.markSystemHealthy ? { ...v.conditions, [key]: 'Healthy' } : v.conditions,
              }
            : v
        ),
        notifications: withNote(s, { category: 'Maintenance', severity: 'Info', title: `Maintenance completed — ${order.vehicleId}`, message: `${order.serviceType} · final cost recorded.`, targetSection: 'maintenance' }, a.at),
        activities: withAct(s, { category: 'Maintenance', title: `${order.id} completed`, detail: `${order.vehicleId} · ${order.serviceType}`, entityId: order.id }, a.at),
      };
    }
    case 'ADD_REPAIR_TICKET':
      return { ...s, repairTickets: [a.ticket, ...s.repairTickets] };
    case 'UPDATE_REPAIR_TICKET': {
      const key = MAINT_TO_CONDITION[a.ticket.component];
      return {
        ...s,
        repairTickets: s.repairTickets.map((t) => (t.id === a.ticket.id ? a.ticket : t)),
        vehicles: a.markSystemHealthy ? s.vehicles.map((v) => (v.id === a.ticket.vehicleId ? { ...v, conditions: { ...v.conditions, [key]: 'Healthy' } } : v)) : s.vehicles,
      };
    }

    case 'RECORD_FUEL': {
      const isElectric = a.tx.fuelType.includes('kWh');
      const flagged = a.tx.flaggedAnomaly;
      const next: FleetState = {
        ...s,
        fuelTransactions: [a.tx, ...s.fuelTransactions],
        vehicles: s.vehicles.map((v) =>
          v.id === a.tx.vehicleId
            ? { ...v, odometerMiles: Math.max(v.odometerMiles, a.tx.odometerMiles ?? 0), lastFuelDate: a.tx.date, fuelOrBatteryPct: Math.min(100, Math.max(v.fuelOrBatteryPct, isElectric ? v.fuelOrBatteryPct + 30 : 92)) }
            : v
        ),
      };
      return {
        ...next,
        notifications: flagged ? withNote(next, { category: 'Fuel & Billing', severity: 'Medium', title: `Fuel variance flagged on ${a.tx.vehicleId}`, message: `${a.tx.id}: efficiency below baseline.`, targetSection: 'fuel' }, a.at) : next.notifications,
        activities: withAct(next, { category: 'Fuel', title: `${isElectric ? 'Charging' : 'Fuel'} recorded for ${a.tx.vehicleId}`, detail: `${a.tx.volumeUnits} ${a.tx.unitLabel} · ${a.tx.stationCity.split(' · ')[0]}`, entityId: a.tx.id }, a.at),
      };
    }
    case 'UPDATE_FUEL':
      return { ...s, fuelTransactions: s.fuelTransactions.map((t) => (t.id === a.tx.id ? a.tx : t)) };
    case 'DELETE_FUEL':
      return { ...s, fuelTransactions: s.fuelTransactions.filter((t) => t.id !== a.id) };

    case 'REGISTER_HUB':
      return {
        ...s,
        hubs: recomputeHubStats([...s.hubs, a.hub], s.hubVisits),
        activities: withAct(s, { category: 'Hub', title: `Hub ${a.hub.code} registered`, detail: `${a.hub.name} · ${a.hub.city}`, entityId: a.hub.id }, a.at),
      };
    case 'HUB_ARRIVAL':
      return {
        ...s,
        ...withHubStats(s, [a.visit, ...s.hubVisits]),
        activities: withAct(s, { category: 'Hub', title: `${a.visit.vehicleId} arrived at ${hubCodeOf(s, a.visit.hubId)}`, detail: `${a.visit.reason} · slot ${a.visit.parkingSlot}`, entityId: a.visit.id }, a.at),
      };
    case 'HUB_DEPARTURE': {
      const v = s.hubVisits.find((x) => x.id === a.visitId);
      if (!v || v.departure) return s;
      return {
        ...s,
        ...withHubStats(s, s.hubVisits.map((x) => (x.id === a.visitId ? { ...x, departure: a.at } : x))),
        activities: withAct(s, { category: 'Hub', title: `${v.vehicleId} departed ${hubCodeOf(s, v.hubId)}`, detail: `Slot ${v.parkingSlot} released`, entityId: v.id }, a.at),
      };
    }

    case 'ADD_GEOFENCE':
      return {
        ...s,
        geofences: [a.geofence, ...s.geofences],
        activities: withAct(s, { category: 'Fleet', title: `Geofence "${a.geofence.name}" created`, detail: `${a.geofence.category} · ${a.geofence.radiusKm} km radius`, entityId: a.geofence.id }, a.at),
      };
    case 'UPDATE_GEOFENCE':
      return { ...s, geofences: s.geofences.map((g) => (g.id === a.geofence.id ? a.geofence : g)) };
    case 'DELETE_GEOFENCE': {
      const g = s.geofences.find((x) => x.id === a.id);
      if (!g) return s;
      return {
        ...s,
        geofences: s.geofences.filter((x) => x.id !== a.id),
        activities: withAct(s, { category: 'Fleet', title: `Geofence "${g.name}" deleted`, detail: g.category, entityId: g.id }, a.at),
      };
    }
    case 'ACK_ALERT':
      return { ...s, ackedAlerts: { ...s.ackedAlerts, [a.id]: a.at } };
    case 'TRIGGER_SOS': {
      const at = a.sos.at;
      return {
        ...s,
        sosDemos: [a.sos, ...s.sosDemos],
        notifications: withNote(s, { category: 'Fleet', severity: 'High', title: `SOS demonstration — ${a.sos.vehicleId}`, message: 'Demo emergency state raised from Live Tracking. No real emergency service was contacted.', targetSection: 'live-tracking' }, at),
        activities: withAct(s, { category: 'Alert', title: `SOS demonstration raised for ${a.sos.vehicleId}`, detail: 'Simulated emergency state', entityId: a.sos.id }, at),
      };
    }
    case 'RESOLVE_SOS':
      return {
        ...s,
        sosDemos: s.sosDemos.map((x) => (x.id === a.id ? { ...x, status: 'Resolved', resolvedAt: a.at } : x)),
        activities: withAct(s, { category: 'Alert', title: 'SOS demonstration resolved', detail: s.sosDemos.find((x) => x.id === a.id)?.vehicleId ?? '', entityId: a.id }, a.at),
      };

    case 'ADD_DOCUMENT':
      return {
        ...s,
        documents: [a.doc, ...s.documents],
        ...syncExpiry(s, a.doc),
        activities: withAct(s, { category: 'Fleet', title: `Document added: ${a.doc.name}`, detail: `${a.doc.category}${a.doc.expiryDate ? ` · expires ${a.doc.expiryDate}` : ''}`, entityId: a.doc.id }, a.at),
      };
    case 'UPDATE_DOCUMENT':
      return {
        ...s,
        documents: s.documents.map((d) => (d.id === a.doc.id ? a.doc : d)),
        ...syncExpiry(s, a.doc),
        activities: a.activity ? withAct(s, { category: 'Fleet', title: a.activity, detail: a.doc.name, entityId: a.doc.id }, a.at) : s.activities,
      };
    case 'DELETE_DOCUMENT': {
      const doc = s.documents.find((d) => d.id === a.id);
      if (!doc) return s;
      const rest = { ...s, documents: s.documents.filter((d) => d.id !== a.id) };
      // Another document of the same kind may still cover the requirement; resync from it if so.
      const sibling = rest.documents.filter((d) => d.category === doc.category && d.vehicleId === doc.vehicleId && d.driverId === doc.driverId).sort((x, y) => (y.expiryDate ?? '').localeCompare(x.expiryDate ?? ''))[0];
      return {
        ...rest,
        ...(sibling ? syncExpiry(rest, sibling) : syncExpiry(rest, doc, true)),
        activities: withAct(s, { category: 'Fleet', title: `Document deleted: ${doc.name}`, detail: doc.category, entityId: doc.id }, a.at),
      };
    }
    case 'SET_DOCUMENT_SETTINGS':
      return { ...s, documentSettings: a.value };
    case 'SET_VEHICLE_LIFECYCLE': {
      const v = s.vehicles.find((x) => x.id === a.id);
      if (!v) return s;
      return {
        ...s,
        vehicles: s.vehicles.map((x) => (x.id === a.id ? { ...x, lifecycle: a.lifecycle, lifecycleReason: a.reason, lifecycleAt: a.at } : x)),
        notifications: withNote(s, { category: 'Fleet', severity: a.lifecycle === 'Active' ? 'Info' : 'Medium', title: `${v.id} ${a.lifecycle === 'Active' ? 'reactivated' : a.lifecycle === 'Retired' ? 'retired' : 'deactivated'}`, message: `${a.reason || 'No reason recorded'}. ${a.lifecycle === 'Active' ? 'The vehicle can be dispatched again.' : 'It can no longer be assigned to new dispatches.'}`, targetSection: 'vehicles' }, a.at),
        activities: withAct(s, { category: 'Fleet', title: `${v.id} lifecycle set to ${a.lifecycle}`, detail: a.reason, entityId: v.id }, a.at),
      };
    }
    case 'RECORD_INSPECTION': {
      const v = s.vehicles.find((x) => x.id === a.vehicleId);
      if (!v) return s;
      const failed = a.inspection.result === 'Failed';
      return {
        ...s,
        vehicles: s.vehicles.map((x) => (x.id === a.vehicleId ? { ...x, inspections: [a.inspection, ...(x.inspections ?? [])] } : x)),
        notifications: failed ? withNote(s, { category: 'Fleet', severity: 'High', title: `${v.id} failed inspection`, message: a.inspection.notes || 'Inspection failed — schedule repairs before dispatching.', targetSection: 'vehicles' }, a.at) : s.notifications,
        activities: withAct(s, { category: 'Fleet', title: `${v.id} inspection: ${a.inspection.result}`, detail: a.inspection.inspector, entityId: v.id }, a.at),
      };
    }

    case 'UPDATE_DRIVER':
      return { ...s, drivers: s.drivers.map((d) => (d.id === a.id ? { ...d, ...a.patch } : d)) };
    case 'SET_DRIVER_EMPLOYMENT': {
      const d = s.drivers.find((x) => x.id === a.id);
      if (!d) return s;
      const unassign = a.employment === 'Inactive' && d.assignedVehicleId;
      return {
        ...s,
        drivers: s.drivers.map((x) => (x.id === a.id ? { ...x, employment: a.employment, employmentReason: a.employment === 'Active' ? undefined : a.reason, employmentAt: a.at, assignedVehicleId: unassign ? null : x.assignedVehicleId, status: a.employment === 'Active' ? x.status : x.activeRouteId ? x.status : 'Off Duty' } : x)),
        vehicles: unassign ? s.vehicles.map((v) => (v.driverId === a.id ? { ...v, driverId: null, driverName: null } : v)) : s.vehicles,
        activities: withAct(s, { category: 'Fleet', title: `${d.name} is now ${a.employment.toLowerCase()}`, detail: a.reason || 'Status restored', entityId: d.id }, a.at),
      };
    }
    case 'ADD_INCIDENT': {
      const inc = a.incident;
      const hot = inc.severity === 'High' || inc.severity === 'Critical';
      return {
        ...s,
        incidents: [inc, ...s.incidents],
        notifications: hot ? withNote(s, { category: 'Safety', severity: inc.severity === 'Critical' ? 'High' : 'Medium', title: `${inc.severity} incident ${inc.id}${inc.vehicleId ? ` — ${inc.vehicleId}` : ''}`, message: `${inc.category}: ${inc.description.slice(0, 120)}`, targetSection: 'drivers' }, a.at) : s.notifications,
        activities: withAct(s, { category: 'Safety', title: `Incident ${inc.id} reported`, detail: `${inc.category} · ${inc.severity}${inc.vehicleId ? ` · ${inc.vehicleId}` : ''}`, entityId: inc.id }, a.at),
      };
    }
    case 'UPDATE_INCIDENT':
      return {
        ...s,
        incidents: s.incidents.map((i) => (i.id === a.incident.id ? a.incident : i)),
        activities: a.activity ? withAct(s, { category: 'Safety', title: `${a.incident.id}: ${a.activity}`, detail: `${a.incident.category} · ${a.incident.status}`, entityId: a.incident.id }, a.at) : s.activities,
      };
    case 'ADD_TRAINING':
      return { ...s, training: [a.record, ...s.training], activities: withAct(s, { category: 'Fleet', title: `Training recorded: ${a.record.title}`, detail: s.drivers.find((d) => d.id === a.record.driverId)?.name ?? a.record.driverId, entityId: a.record.driverId }, a.at) };
    case 'DELETE_TRAINING':
      return { ...s, training: s.training.filter((t) => t.id !== a.id) };
    case 'ADD_LEAVE':
      return { ...s, leaves: [a.record, ...s.leaves], activities: withAct(s, { category: 'Fleet', title: `${a.record.type} scheduled`, detail: `${s.drivers.find((d) => d.id === a.record.driverId)?.name ?? a.record.driverId} · ${a.record.start} to ${a.record.end}`, entityId: a.record.driverId }, a.at) };
    case 'CANCEL_LEAVE':
      return { ...s, leaves: s.leaves.map((l) => (l.id === a.id ? { ...l, cancelled: true } : l)) };

    case 'PATCH_DELIVERY': {
      if (!s.deliveries.some((d) => d.id === a.id)) return s;
      const deliveries = s.deliveries.map((d) => (d.id === a.id ? { ...d, ...a.patch, history: a.event ? [...(d.history ?? []), a.event] : d.history, messages: a.messages?.length ? [...(d.messages ?? []), ...a.messages] : d.messages } : d));
      const d = deliveries.find((x) => x.id === a.id)!;
      const next = { ...s, deliveries };
      return {
        ...next,
        notifications: a.notify ? withNote(next, { category: 'Dispatch', severity: a.severity ?? 'Info', title: a.title ?? `Delivery ${d.id} updated`, message: a.detail ?? d.status, targetSection: 'deliveries' }, a.at) : s.notifications,
        activities: a.title ? withAct(next, { category: 'Delivery', title: a.title, detail: a.detail ?? d.customerName, entityId: d.id }, a.at) : s.activities,
      };
    }
    case 'ADD_CUSTOMER':
      return { ...s, customers: [a.customer, ...s.customers], activities: withAct(s, { category: 'Delivery', title: `Customer ${a.customer.name} registered`, detail: a.customer.id, entityId: a.customer.id }, a.at) };
    case 'UPDATE_CUSTOMER':
      return { ...s, customers: s.customers.map((c) => (c.id === a.id ? { ...c, ...a.patch } : c)) };
    case 'ADD_AGREEMENT':
      return { ...s, agreements: [a.agreement, ...s.agreements] };
    case 'UPDATE_AGREEMENT':
      return { ...s, agreements: s.agreements.map((x) => (x.id === a.id ? { ...x, ...a.patch } : x)) };
    case 'ADD_CUSTOMER_FEEDBACK':
      return { ...s, customerFeedback: [a.feedback, ...s.customerFeedback] };
    case 'UPDATE_CUSTOMER_FEEDBACK':
      return { ...s, customerFeedback: s.customerFeedback.map((x) => (x.id === a.id ? { ...x, ...a.patch } : x)) };

    case 'PUSH_NOTIFICATION':
      return { ...s, notifications: [a.notification, ...s.notifications] };
    case 'MARK_NOTIFICATION_READ':
      return { ...s, notifications: s.notifications.map((n) => (n.id === a.id ? { ...n, read: true } : n)) };
    case 'MARK_ALL_NOTIFICATIONS_READ':
      return { ...s, notifications: s.notifications.map((n) => ({ ...n, read: true })) };
    case 'SET_ORG_SETTINGS':
      return { ...s, orgSettings: a.value };
    case 'SET_USER_PROFILE':
      return { ...s, userProfile: a.value };
    case 'SET_GENERAL_SETTINGS':
      return { ...s, generalSettings: a.value };
    default:
      return s;
  }
}
