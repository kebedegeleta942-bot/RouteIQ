import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef } from 'react';
import {
  ComplianceDocument,
  DocumentCategory,
  DocumentFile,
  DocumentSettings,
  Geofence,
  GeofenceCategory,
  InspectionRecord,
  SosDemo,
  VehicleLifecycle,
  Incident,
  IncidentCategory,
  IncidentSeverity,
  IncidentStatus,
  CorrectiveAction,
  TrainingRecord,
  TrainingCategory,
  LeaveRecord,
  LeaveType,
  DriverEmployment,
  CustomerDelivery,
  Customer,
  CustomerType,
  CustomerStatus,
  CustomerFeedback,
  DeliveryStatus,
  FeedbackResolution,
  ProofOfDelivery,
  ServiceAgreement,
  Dispatch,
  DispatchPriority,
  FleetDriver,
  FleetVehicle,
  FreightRoute,
  FuelTransaction,
  HubNode,
  HubVisit,
  MaintenanceOrder,
  RepairTicket,
  VehicleCategory,
  VehicleConditionMap,
} from '../types/routeiq';
import { buildSeed } from '../data/seed';
import {
  DEFAULT_GENERAL_SETTINGS,
  DEFAULT_ORG_SETTINGS,
  DEFAULT_USER_PROFILE,
} from '../data/mockLogisticsData';
import { projectToMap } from '../data/ethiopia';
import { ETB_PER_USD, kmToMiles, kgToLbs } from '../data/seed/helpers';
import { buildGeofences } from '../data/seed/tracking';
import { buildIncidents, buildTraining, buildLeaves, buildFeedback, enrichDrivers } from '../data/seed/safety';
import { buildDocuments } from '../data/seed/documents';
import { buildAgreements, buildCustomerFeedback, buildCustomers, enrichDeliveries } from '../data/seed/customers';
import { NEXT_DELIVERY, STATUS_MESSAGE, makeMessage } from '../lib/delivery';
import { DEFAULT_DOCUMENT_SETTINGS, EXPIRING_CATEGORIES, ACCEPTED_MIME, MAX_FILE_KB } from '../lib/documents';
import { NEXT_STATUS } from '../lib/safety';
import { Formatter, makeFormatter } from '../lib/format';
import { FleetAction, FleetState, STATE_VERSION, fleetReducer } from './fleetReducer';
import { buildDispatchRecord, buildRoute } from './builders';
import { ValidationResult, nextId, nextParkingSlot, validateDispatch, vehicleCapacityKg } from './rules';

const STORAGE_KEY = 'routeiq_state_v3';
const LEGACY_KEYS = ['routeiq_routes_v2'];
const DAY_MS = 86_400_000;

export function createInitialState(now = new Date()): FleetState {
  const seed = buildSeed(now);
  const enriched = enrichDrivers(seed.drivers, seed.vehicles, now);
  seed.drivers = enriched.drivers;
  seed.vehicles = enriched.vehicles;
  const customers = buildCustomers(now);
  seed.deliveries = enrichDeliveries(seed.deliveries, customers, seed.hubs, now);
  return {
    version: STATE_VERSION,
    seededAt: now.toISOString(),
    hubs: seed.hubs,
    routes: seed.routes,
    vehicles: seed.vehicles,
    drivers: seed.drivers,
    deliveries: seed.deliveries,
    dispatches: seed.dispatches,
    maintenanceOrders: seed.maintenanceOrders,
    repairTickets: seed.repairTickets,
    fuelTransactions: seed.fuelTransactions,
    notifications: seed.notifications,
    activities: seed.activities,
    hubVisits: seed.hubVisits,
    snapshots: seed.snapshots,
    corridorMetrics: seed.corridorMetrics,
    orgSettings: DEFAULT_ORG_SETTINGS,
    userProfile: DEFAULT_USER_PROFILE,
    generalSettings: DEFAULT_GENERAL_SETTINGS,
    geofences: buildGeofences(seed.hubs, now),
    sosDemos: [],
    ackedAlerts: {},
    documents: buildDocuments(seed.vehicles, seed.drivers, now),
    documentSettings: DEFAULT_DOCUMENT_SETTINGS,
    incidents: buildIncidents(seed.vehicles, seed.drivers, seed.dispatches, seed.maintenanceOrders, now),
    training: buildTraining(seed.drivers, now),
    leaves: buildLeaves(seed.drivers, now),
    driverFeedback: buildFeedback(seed.drivers, seed.deliveries, now),
    customers,
    agreements: buildAgreements(customers, now),
    customerFeedback: buildCustomerFeedback(seed.deliveries, customers, now),
  };
}

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})(T[\d:.]+Z)?$/;

/** Shift every ISO date in a persisted state by whole days so demo data stays "current". */
export function rebaseState<T>(value: T, days: number): T {
  if (days === 0) return value;
  const walk = (v: unknown): unknown => {
    if (typeof v === 'string') {
      const m = DATE_RE.exec(v);
      if (!m) return v;
      if (m[4]) return new Date(new Date(v).getTime() + days * DAY_MS).toISOString();
      const t = Date.UTC(+m[1], +m[2] - 1, +m[3]) + days * DAY_MS;
      return new Date(t).toISOString().slice(0, 10);
    }
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, walk(x)]));
    return v;
  };
  return walk(value) as T;
}

function loadState(): FleetState {
  try {
    LEGACY_KEYS.forEach((k) => localStorage.removeItem(k));
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as FleetState;
      if (parsed.version === STATE_VERSION && Array.isArray(parsed.vehicles) && parsed.vehicles.length) {
        const days = Math.floor((Date.now() - new Date(parsed.seededAt).getTime()) / DAY_MS);
        const { seededAt, ...rest } = parsed;
        const rebased = rebaseState(rest, days);
        const { seededAt: _ignored, ...defaultRest } = createInitialState(new Date(parsed.seededAt));
        void _ignored;
        // Slices added by newer updates come from a fresh seed, shifted by the same number of days.
        const defaults = rebaseState(defaultRest, days);
        const merged = { ...defaults, ...rebased } as Omit<FleetState, 'seededAt'>;
        // Drivers saved by an older update lack profile fields: copy them from the matching seeded driver.
        merged.drivers = merged.drivers.map((d) => {
          if (d.employment) return d;
          const seed = defaults.drivers.find((x) => x.id === d.id);
          if (!seed) return d;
          const idle = !d.activeRouteId && d.status === 'Available';
          const employment = seed.employment === 'On Leave' && idle ? 'On Leave' : 'Active';
          return { ...d, address: seed.address, email: seed.email, jobTitle: seed.jobTitle, employmentType: seed.employmentType, emergencyContactName: seed.emergencyContactName, emergencyContactPhone: seed.emergencyContactPhone, employment, employmentReason: employment === 'On Leave' ? seed.employmentReason : undefined, employmentAt: employment === 'On Leave' ? seed.employmentAt : undefined };
        });
        // Deliveries saved by an older update: link them to customers and copy the lifecycle history from the matching seeded delivery.
        merged.deliveries = merged.deliveries.map((d) => {
          if (d.history) return d;
          const seed = defaults.deliveries.find((x) => x.id === d.id);
          const cust = merged.customers.find((c) => c.name === d.customerName);
          if (seed) return { ...seed, ...d, customerId: seed.customerId, packageName: seed.packageName, pickupAddress: seed.pickupAddress, destinationAddress: seed.destinationAddress, recipientName: seed.recipientName, recipientPhone: seed.recipientPhone, fragile: seed.fragile, handling: seed.handling, attempts: d.status === seed.status ? seed.attempts : undefined, pod: d.status === 'Delivered' ? seed.pod : undefined, history: d.status === seed.status ? seed.history : [...(seed.history ?? []), { at: d.deliveredAt ?? new Date().toISOString(), status: d.status }], messages: seed.messages };
          return { ...d, customerId: cust?.id, history: [{ at: d.createdAt ?? merged.activities[0]?.at ?? new Date().toISOString(), status: 'Created' as const }], messages: [] };
        });
        return { ...merged, seededAt: new Date(new Date(seededAt).getTime() + days * DAY_MS).toISOString() };
      }
    }
  } catch {
    // fall through to a fresh seed
  }
  return createInitialState();
}

export type Result<T = unknown> = { ok: true; data?: T } | { ok: false; error: string; errors?: string[] };
const fail = (error: string, errors?: string[]): Result<never> => ({ ok: false, error, errors });

/** Builds the dispatch and route for a set of deliveries without touching state, so callers can validate before committing. */
export const DISPATCH_APPROVER = 'Fleet Operations Director';

function planDispatch(st: FleetState, i: DispatchCreateInput): Result<{ dispatchRec: Dispatch; route: FreightRoute }> {
  const nowIso = () => new Date().toISOString();
  const v = validateDispatch(st, i);
  if (v.errors.length) return fail(v.errors[0], v.errors);
  const vehicle = st.vehicles.find((x) => x.id === i.vehicleId)!;
  const driver = st.drivers.find((x) => x.id === i.driverId)!;
  const deliveries = i.deliveryIds.map((id) => st.deliveries.find((d) => d.id === id)!);
  const dispatchId = nextId('DSP-', st.dispatches.map((d) => d.id), 2400);
  const routeId = nextId('RT-', st.routes.map((r) => r.id), 4091);
  const route = buildRoute({
    routeId,
    vehicle,
    driver,
    hubs: st.hubs,
    stopHubIds: [i.originHubId, i.destinationHubId],
    departure: new Date(i.scheduledDeparture),
    status: 'Scheduled',
    dispatchId,
    cargo: deliveries[0]?.cargoSummary.split(' (')[0],
    loadFactorPct: Math.min(99, Math.round((deliveries.reduce((sum, d) => sum + d.weightLbs / 2.20462, 0) / Math.max(1, vehicleCapacityKg(vehicle))) * 100)),
  });
  const dispatchRec = buildDispatchRecord({
    id: dispatchId,
    reference: `DSP-2026-${dispatchId.slice(4).padStart(4, '0')}`,
    route,
    deliveries,
    vehicle,
    driver,
    originHubId: i.originHubId,
    destinationHubId: i.destinationHubId,
    priority: i.priority,
    departure: new Date(i.scheduledDeparture).toISOString(),
    arrival: new Date(i.expectedArrival).toISOString(),
    instructions: i.instructions,
    createdAt: nowIso(),
  });
  return { ok: true, data: { dispatchRec, route } };
}

export interface VehicleInput {
  registrationNumber: string;
  manufacturer: string;
  makeModel: string;
  year: number;
  category: VehicleCategory;
  fuelType: FleetVehicle['fuelType'];
  transmission: string;
  vin: string;
  odometerKm: number;
  homeHubCode: string;
  initialCondition: 'Excellent' | 'Good' | 'Requires inspection';
  capacityKg?: number;
  imageUrl?: string;
  driverId?: string | null;
  engineNumber?: string;
  purchaseDate?: string;
  purchasePriceUsd?: number;
  registrationExpiry?: string;
  insuranceExpiry?: string;
  /** Documents captured with the registration form (e.g. the registration certificate). */
  documents?: DocumentInput[];
}

export interface DocumentInput {
  name: string;
  category: DocumentCategory;
  vehicleId?: string;
  driverId?: string;
  hubId?: string;
  issueDate: string;
  expiryDate?: string;
  issuingAuthority: string;
  notes?: string;
  file?: DocumentFile;
  verified?: boolean;
}

export interface InspectionInput {
  vehicleId: string;
  date: string;
  inspector: string;
  result: InspectionRecord['result'];
  odometerKm: number;
  notes?: string;
}

export interface DriverInput {
  name: string;
  phone: string;
  licenseNumber: string;
  licenseClass: string;
  licenseExpiry: string;
  homeHubCode: string;
  endorsements: string;
  vehicleId?: string | null;
  address?: string;
  email?: string;
  jobTitle?: string;
  employmentType?: FleetDriver['employmentType'];
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  photoUrl?: string;
  hireDate?: string;
  /** Optional scan of the driving license; the license record is created either way. */
  licenseFile?: DocumentFile;
}

export type DriverProfilePatch = Partial<Pick<FleetDriver, 'name' | 'phone' | 'email' | 'address' | 'licenseNumber' | 'licenseClass' | 'homeHubCode' | 'endorsements' | 'jobTitle' | 'employmentType' | 'emergencyContactName' | 'emergencyContactPhone' | 'photoUrl' | 'hireDate'>>;

export interface IncidentInput {
  category: IncidentCategory;
  severity: IncidentSeverity;
  occurredAt: string;
  location: string;
  vehicleId?: string;
  driverId?: string;
  routeId?: string;
  deliveryId?: string;
  description: string;
  reportedBy?: string;
  source?: Incident['source'];
  estimatedCostUsd?: number;
  linkedWorkOrderId?: string;
  evidence?: DocumentFile[];
}

export interface TrainingInput {
  driverId: string;
  title: string;
  category: TrainingCategory;
  provider: string;
  completedAt: string;
  expiresAt?: string;
  notes?: string;
}

export interface DeliveryInput {
  customerName: string;
  contactPhone: string;
  originHubId: string;
  destinationHubId: string;
  packageName: string;
  quantity: number;
  weightKg: number;
  temperature: string;
  priority: CustomerDelivery['priority'];
  slaAt: string;
  /** Update 5 wizard fields (all optional so older callers keep working). */
  customerId?: string;
  description?: string;
  dimensions?: string;
  handling?: string[];
  fragile?: boolean;
  pickupAddress?: string;
  destinationAddress?: string;
  recipientName?: string;
  recipientPhone?: string;
  scheduledPickupAt?: string;
  vehicleId?: string;
  driverId?: string;
}

export interface CustomerInput {
  name: string;
  type: CustomerType;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  notes?: string;
}
export interface AgreementInput {
  customerId: string;
  serviceType: string;
  startDate: string;
  endDate: string;
  valueUsd: number;
  conditions: string;
  document?: DocumentFile;
}
export interface PodInput { recipientName: string; signatureDataUrl?: string; photo?: DocumentFile; notes?: string }

export interface DispatchCreateInput {
  deliveryIds: string[];
  vehicleId: string;
  driverId: string;
  originHubId: string;
  destinationHubId: string;
  scheduledDeparture: string;
  expectedArrival: string;
  priority: DispatchPriority;
  instructions?: string;
}

export interface RoutePlanInput {
  vehicleId: string;
  driverId: string;
  stopHubIds: string[];
  departure: string;
  cargo?: string;
}

export interface MaintenanceInput {
  vehicleId: string;
  category: MaintenanceOrder['category'];
  serviceType: string;
  problem: string;
  priority: 'Critical' | 'Scheduled';
  scheduledDate: string;
  technician: string;
  estimatedCostUsd: number;
  parts: string[];
  takeOutOfService: boolean;
}

export interface FuelInput {
  vehicleId: string;
  driverId?: string | null;
  fuelType: FuelTransaction['fuelType'];
  quantity: number;
  unitPriceUsd: number;
  station: string;
  odometerKm: number;
  date: string;
  paymentMethod: NonNullable<FuelTransaction['paymentMethod']>;
}

export interface HubArrivalInput {
  hubId: string;
  vehicleId: string;
  driverId?: string | null;
  reason: string;
  notes?: string;
}

export interface HubInput {
  name: string;
  city: string;
  state: string;
  category: HubNode['category'];
  lat: number;
  lng: number;
  manager: string;
  phone: string;
  hours: string;
  parkingCapacity: number;
}

export interface GeofenceInput {
  name: string;
  category: GeofenceCategory;
  lat: number;
  lng: number;
  radiusKm: number;
  alertOnEntry: boolean;
  alertOnExit: boolean;
  notes?: string;
}

export interface FleetActions {
  registerVehicle: (input: VehicleInput) => Result<FleetVehicle>;
  addDriver: (input: DriverInput) => Result<FleetDriver>;
  assignDriver: (vehicleId: string, driverId: string | null) => Result;
  createDelivery: (input: DeliveryInput) => Result<CustomerDelivery>;
  advanceDelivery: (id: string, status: DeliveryStatus, note?: string) => Result;
  recordProofOfDelivery: (id: string, input: PodInput) => Result;
  failDelivery: (id: string, reason: string, notes?: string) => Result;
  rescheduleDelivery: (id: string, slaAt: string, note?: string) => Result;
  returnDelivery: (id: string, note?: string) => Result;
  cancelDelivery: (id: string, reason: string) => Result;
  sendDeliveryMessage: (id: string, channel: 'SMS' | 'Email', subject: string, body: string) => Result;
  registerCustomer: (input: CustomerInput) => Result<Customer>;
  updateCustomer: (id: string, input: Partial<CustomerInput>) => Result;
  setCustomerStatus: (id: string, status: CustomerStatus, reason?: string) => Result;
  addAgreement: (input: AgreementInput) => Result<ServiceAgreement>;
  terminateAgreement: (id: string, reason: string) => Result;
  addAgreementDocument: (id: string, file: DocumentFile) => Result;
  addCustomerFeedback: (input: { customerId: string; deliveryId?: string; rating: number; comment: string }) => Result<CustomerFeedback>;
  resolveCustomerFeedback: (id: string, resolution: FeedbackResolution, note?: string) => Result;
  validateDispatchInput: (input: DispatchCreateInput) => ValidationResult;
  createDispatch: (input: DispatchCreateInput) => Result<Dispatch>;
  approveDispatch: (id: string, note?: string) => Result;
  rejectDispatch: (id: string, reason: string) => Result;
  reassignDispatch: (id: string, input: { vehicleId: string; driverId: string; reason: string }) => Result;
  addDispatchNote: (id: string, note: string) => Result;
  startTrip: (id: string) => Result;
  pauseTrip: (id: string) => Result;
  resumeTrip: (id: string) => Result;
  advanceTrip: (id: string, pct: number) => Result;
  completeTrip: (id: string) => Result;
  cancelDispatch: (id: string, reason?: string) => Result;
  recordDelay: (id: string, reason: string) => Result;
  planRoute: (input: RoutePlanInput) => Result<FreightRoute>;
  createMaintenance: (input: MaintenanceInput) => Result<MaintenanceOrder>;
  completeMaintenance: (
    id: string,
    payload: { finalCostUsd: number; completedDate: string; beforeImageUrl?: string; afterImageUrl?: string; markSystemHealthy: boolean }
  ) => Result;
  recordFuel: (input: FuelInput) => Result<FuelTransaction>;
  recordHubArrival: (input: HubArrivalInput) => Result<HubVisit>;
  recordHubDeparture: (visitId: string) => Result;
  registerHub: (input: HubInput) => Result<HubNode>;
  createGeofence: (input: GeofenceInput) => Result<Geofence>;
  setGeofenceActive: (id: string, active: boolean) => Result;
  deleteGeofence: (id: string) => Result;
  acknowledgeAlert: (id: string) => void;
  triggerSos: (vehicleId: string) => Result<SosDemo>;
  resolveSos: (id: string) => Result;
  addDocument: (input: DocumentInput) => Result<ComplianceDocument>;
  updateDocument: (id: string, patch: Partial<Pick<ComplianceDocument, 'name' | 'category' | 'issueDate' | 'expiryDate' | 'issuingAuthority' | 'notes' | 'vehicleId' | 'driverId'>>) => Result;
  replaceDocumentFile: (id: string, file: DocumentFile, expiryDate?: string) => Result;
  verifyDocument: (id: string, verified: boolean) => Result;
  deleteDocument: (id: string) => Result;
  sendDocumentReminder: (id: string) => Result;
  setDocumentSettings: (value: DocumentSettings) => void;
  setVehicleLifecycle: (id: string, lifecycle: VehicleLifecycle, reason: string) => Result;
  recordInspection: (input: InspectionInput) => Result<InspectionRecord>;
  updateDriver: (id: string, patch: DriverProfilePatch) => Result;
  setDriverEmployment: (id: string, employment: DriverEmployment, reason: string) => Result;
  reportIncident: (input: IncidentInput) => Result<Incident>;
  advanceIncident: (id: string, to: IncidentStatus, note?: string) => Result;
  updateIncident: (id: string, patch: Partial<Pick<Incident, 'investigator' | 'findings' | 'resolution' | 'estimatedCostUsd' | 'linkedWorkOrderId' | 'severity'>>) => Result;
  addIncidentNote: (id: string, text: string) => Result;
  addCorrectiveAction: (id: string, a: { description: string; owner: string; dueDate: string }) => Result;
  toggleCorrectiveAction: (id: string, actionId: string) => Result;
  addIncidentEvidence: (id: string, file: DocumentFile) => Result;
  addTraining: (input: TrainingInput) => Result<TrainingRecord>;
  deleteTraining: (id: string) => Result;
  scheduleLeave: (input: { driverId: string; type: LeaveType; start: string; end: string; note?: string }) => Result<LeaveRecord>;
  cancelLeave: (id: string) => Result;
  resetDemo: () => void;
}

interface FleetContextValue {
  state: FleetState;
  dispatch: React.Dispatch<FleetAction>;
  actions: FleetActions;
  fmt: Formatter;
}

const FleetContext = createContext<FleetContextValue | null>(null);

const defaultConditions = (tier: VehicleInput['initialCondition']): VehicleConditionMap => ({
  engine: 'Healthy',
  tires: tier === 'Requires inspection' ? 'Needs attention' : 'Healthy',
  brakes: tier === 'Requires inspection' ? 'Needs attention' : 'Healthy',
  battery: 'Healthy',
  transmission: tier === 'Good' ? 'Needs attention' : 'Healthy',
  cooling: 'Healthy',
  suspension: 'Healthy',
});

const PREFIX_BY_CATEGORY: Record<VehicleCategory, string> = {
  'Heavy-duty trucks': 'TRK',
  'Cargo trucks': 'CGO',
  'Refrigerated trucks': 'RFR',
  'Delivery vans': 'VAN',
  'Pickup trucks': 'PKP',
  SUVs: 'SUV',
  Sedans: 'SDN',
  Buses: 'BUS',
  'Tanker trucks': 'TNK',
};

const docId = (ids: string[], extra = 0) => {
  let max = 0;
  ids.forEach((id) => { const n = parseInt(id.replace(/\D/g, ''), 10); if (!Number.isNaN(n) && n > max) max = n; });
  return `DOC-${String(max + 1 + extra).padStart(4, '0')}`;
};

function makeDocument(st: FleetState, i: DocumentInput, at: string, demo: boolean): ComplianceDocument {
  const by = st.userProfile.fullName;
  const ids = st.documents.map((d) => d.id);
  return {
    id: docId(ids, Math.floor(Math.random() * 3)),
    name: i.name.trim(), category: i.category, vehicleId: i.vehicleId, driverId: i.driverId, hubId: i.hubId,
    issueDate: i.issueDate, expiryDate: i.expiryDate || undefined, issuingAuthority: i.issuingAuthority.trim() || 'Not specified',
    notes: i.notes?.trim() || undefined, verified: !!i.verified, verifiedBy: i.verified ? by : undefined, verifiedAt: i.verified ? at : undefined,
    isDemo: demo, file: i.file,
    history: [{ at, action: i.file ? 'Uploaded' : 'Created', by, note: i.file ? i.file.name : 'Record created without an attachment' }],
    createdAt: at,
  };
}

export function validateDocumentInput(st: FleetState, i: DocumentInput): string[] {
  const errs: string[] = [];
  if (!i.name.trim()) errs.push('Document name is required.');
  if (!i.vehicleId && !i.driverId && !i.hubId) errs.push('Link the document to a vehicle, a driver or a branch.');
  if (i.vehicleId && !st.vehicles.some((v) => v.id === i.vehicleId)) errs.push('Selected vehicle was not found.');
  if (i.driverId && !st.drivers.some((d) => d.id === i.driverId)) errs.push('Selected driver was not found.');
  if (!i.issueDate) errs.push('Issue date is required.');
  if (EXPIRING_CATEGORIES.includes(i.category) && !i.expiryDate) errs.push(`${i.category} documents need an expiry date.`);
  if (i.issueDate && i.expiryDate && i.expiryDate < i.issueDate) errs.push('Expiry date cannot be before the issue date.');
  if (i.file) {
    if (!ACCEPTED_MIME.includes(i.file.mime)) errs.push('Unsupported file type. Use PDF, JPG, JPEG, PNG or WebP.');
    if (i.file.sizeKb > MAX_FILE_KB) errs.push(`File is larger than ${MAX_FILE_KB} KB.`);
  }
  return errs;
}

export const FleetProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(fleetReducer, undefined, loadState);
  const ref = useRef(state);
  ref.current = state;

  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        // Storage full (usually uploaded files): keep records but drop file bodies so the rest still persists.
        try {
          const slim = { ...state, documents: state.documents.map((d) => (d.file ? { ...d, file: { ...d.file, dataUrl: undefined } } : d)) };
          localStorage.setItem(STORAGE_KEY, JSON.stringify(slim));
        } catch {
          // storage unavailable — demo continues in memory
        }
      }
    }, 350);
    return () => window.clearTimeout(t);
  }, [state]);

  const actions = useMemo<FleetActions>(() => {
    const nowIso = () => new Date().toISOString();
    const s = () => ref.current;

    return {
      registerVehicle: (i) => {
        const st = s();
        const errs: string[] = [];
        if (!i.registrationNumber.trim()) errs.push('Registration number is required.');
        if (st.vehicles.some((v) => v.registrationNumber.toLowerCase() === i.registrationNumber.trim().toLowerCase())) errs.push('A vehicle with this registration number already exists.');
        if (!i.manufacturer.trim() || !i.makeModel.trim()) errs.push('Manufacturer and model are required.');
        if (i.year < 1990 || i.year > new Date().getFullYear() + 1) errs.push('Enter a valid manufacturing year.');
        if (i.vin.trim().length < 6) errs.push('VIN / chassis number must have at least 6 characters.');
        if (i.driverId && !st.drivers.find((d) => d.id === i.driverId)) errs.push('Selected driver was not found.');
        if (errs.length) return fail(errs[0], errs);
        const isEv = i.fuelType === 'Electric';
        const prefix = isEv ? 'EV' : PREFIX_BY_CATEGORY[i.category];
        const id = nextId(`${prefix}-`, st.vehicles.map((v) => v.id), 100 + Math.floor(Math.random() * 50));
        const driver = i.driverId ? st.drivers.find((d) => d.id === i.driverId) : undefined;
        const vehicle: FleetVehicle = {
          id,
          registrationNumber: i.registrationNumber.trim().toUpperCase(),
          vin: i.vin.trim().toUpperCase(),
          manufacturer: i.manufacturer.trim(),
          makeModel: i.makeModel.trim(),
          year: i.year,
          category: i.category,
          vehicleType: isEv ? 'Electric Box' : i.category === 'Refrigerated trucks' ? 'Refrigerated Van' : i.category === 'Pickup trucks' || i.category === 'Cargo trucks' ? 'Flatbed Carrier' : 'Class 8 Tractor',
          fuelType: i.fuelType,
          transmission: i.transmission || 'Manual',
          status: 'Available',
          homeHubCode: i.homeHubCode,
          currentRouteId: null,
          driverName: null,
          driverId: null,
          odometerMiles: kmToMiles(i.odometerKm),
          lastMaintenanceDate: nowIso().slice(0, 10),
          fuelOrBatteryPct: 100,
          avgMpgOrMpge: isEv ? 90 : 12,
          idleTimePct: 0,
          utilizationPct: 0,
          harshEvents30d: 0,
          nextServiceMiles: kmToMiles(10000),
          customImageUrl: i.imageUrl,
          conditions: defaultConditions(i.initialCondition),
          assignedDriversHistory: [],
          deliveryHistory: [],
          capacityKg: i.capacityKg,
          // Expiry dates come only from what the user supplied; without documents the vehicle shows as incomplete.
          insuranceExpiry: i.insuranceExpiry || undefined,
          registrationExpiry: i.registrationExpiry || undefined,
          engineNumber: i.engineNumber?.trim() || undefined,
          purchaseDate: i.purchaseDate || undefined,
          purchasePriceUsd: i.purchasePriceUsd && i.purchasePriceUsd > 0 ? i.purchasePriceUsd : undefined,
          lifecycle: 'Active',
          inspections: [],
        };
        dispatch({ type: 'REGISTER_VEHICLE', vehicle, at: nowIso() });
        (i.documents ?? []).forEach((d) => {
          const doc = makeDocument(s(), { ...d, vehicleId: id }, nowIso(), false);
          dispatch({ type: 'ADD_DOCUMENT', doc, at: nowIso() });
        });
        if (driver) dispatch({ type: 'ASSIGN_DRIVER', vehicleId: id, driverId: driver.id, at: nowIso() });
        return { ok: true, data: vehicle };
      },

      addDriver: (i) => {
        const st = s();
        const errs: string[] = [];
        if (!i.name.trim()) errs.push('Full name is required.');
        if (!/^\+?[\d\s-]{7,}$/.test(i.phone.trim())) errs.push('Enter a valid phone number.');
        if (!i.licenseNumber.trim()) errs.push('License number is required.');
        else if (st.drivers.some((d) => d.licenseNumber?.toLowerCase() === i.licenseNumber.trim().toLowerCase())) errs.push('This license number is already registered.');
        if (i.email && !/^\S+@\S+\.\S+$/.test(i.email.trim())) errs.push('Enter a valid email address.');
        if (i.hireDate && i.hireDate > nowIso().slice(0, 10)) errs.push('Hire date cannot be in the future.');
        if (!i.licenseExpiry) errs.push('License expiry date is required.');
        else if (new Date(i.licenseExpiry) < new Date()) errs.push('This license has already expired.');
        if (errs.length) return fail(errs[0], errs);
        const driver: FleetDriver = {
          id: nextId('DRV-', st.drivers.map((d) => d.id), 100),
          name: i.name.trim(),
          licenseClass: i.licenseClass,
          homeHubCode: i.homeHubCode,
          status: 'Available',
          assignedVehicleId: null,
          activeRouteId: null,
          hosRemainingHours: 11,
          safetyScore: 90,
          onTimePct: 95,
          milesDriven30d: 0,
          phone: i.phone.trim(),
          endorsements: i.endorsements.trim() || 'None recorded',
          licenseNumber: i.licenseNumber.trim(),
          licenseExpiry: i.licenseExpiry,
          hireDate: i.hireDate || nowIso().slice(0, 10),
          completedTrips: 0,
          completedDeliveries: 0,
          employment: 'Active',
          address: i.address?.trim() || undefined,
          email: i.email?.trim() || undefined,
          jobTitle: i.jobTitle || 'Driver',
          employmentType: i.employmentType ?? 'Probation',
          emergencyContactName: i.emergencyContactName?.trim() || undefined,
          emergencyContactPhone: i.emergencyContactPhone?.trim() || undefined,
          photoUrl: i.photoUrl,
        };
        dispatch({ type: 'ADD_DRIVER', driver, at: nowIso() });
        const licenseDoc = makeDocument({ ...st, documents: st.documents }, { name: `Driving license — ${driver.name}`, category: 'Driving license', driverId: driver.id, issueDate: nowIso().slice(0, 10), expiryDate: i.licenseExpiry, issuingAuthority: 'Licensing authority', file: i.licenseFile }, nowIso(), false);
        dispatch({ type: 'ADD_DOCUMENT', doc: licenseDoc, at: nowIso() });
        if (i.vehicleId) dispatch({ type: 'ASSIGN_DRIVER', vehicleId: i.vehicleId, driverId: driver.id, at: nowIso() });
        return { ok: true, data: driver };
      },

      assignDriver: (vehicleId, driverId) => {
        const st = s();
        if (!st.vehicles.some((v) => v.id === vehicleId)) return fail('Vehicle not found.');
        if (driverId && !st.drivers.some((d) => d.id === driverId)) return fail('Driver not found.');
        dispatch({ type: 'ASSIGN_DRIVER', vehicleId, driverId, at: nowIso() });
        return { ok: true };
      },

      createDelivery: (i) => {
        const st = s();
        const errs: string[] = [];
        const customer = i.customerId ? st.customers.find((c) => c.id === i.customerId) : st.customers.find((c) => c.name.toLowerCase() === i.customerName.trim().toLowerCase());
        if (!i.customerName.trim() && !customer) errs.push('Customer name is required.');
        if (customer && customer.status !== 'Active') errs.push(`${customer.name} is ${customer.status} and cannot receive new deliveries.`);
        if (!i.packageName.trim()) errs.push('Package name is required.');
        if (!(i.weightKg > 0)) errs.push('Weight must be greater than zero.');
        if (!(i.quantity > 0)) errs.push('Quantity must be at least 1.');
        if (!i.originHubId || !i.destinationHubId) errs.push('Select pickup and destination hubs.');
        else if (i.originHubId === i.destinationHubId) errs.push('Pickup and destination must differ.');
        if (!i.slaAt) errs.push('Choose a delivery deadline.');
        else if (Number.isNaN(new Date(i.slaAt).getTime())) errs.push('The delivery deadline is not a valid date.');
        if (i.scheduledPickupAt && i.slaAt && new Date(i.scheduledPickupAt).getTime() >= new Date(i.slaAt).getTime()) errs.push('Pickup must be before the delivery deadline.');
        if ((i.vehicleId && !i.driverId) || (!i.vehicleId && i.driverId)) errs.push('Choose both a vehicle and a driver, or neither.');
        if (errs.length) return fail(errs[0], errs);
        const origin = st.hubs.find((h) => h.id === i.originHubId)!;
        const dest = st.hubs.find((h) => h.id === i.destinationHubId)!;
        const sla = new Date(i.slaAt);
        const at = nowIso();
        const handling = [...(i.handling ?? [])];
        if (i.fragile && !handling.includes('Fragile')) handling.push('Fragile');
        const delivery: CustomerDelivery = {
          id: nextId('DEL-', st.deliveries.map((d) => d.id), 9040),
          trackingNumber: `RQ-${Math.floor(80000 + Math.random() * 19999)}-ET`,
          customerName: customer?.name ?? i.customerName.trim(),
          customerId: customer?.id,
          routeId: '',
          originCity: origin.city,
          destinationCity: dest.city,
          cargoSummary: `${i.packageName.trim()} (${i.quantity} units)`,
          packageName: i.packageName.trim(),
          description: i.description?.trim() || undefined,
          dimensions: i.dimensions?.trim() || undefined,
          handling: handling.length ? handling : undefined,
          fragile: i.fragile || undefined,
          weightLbs: kgToLbs(i.weightKg),
          tempRequirement: i.temperature.trim() || 'Ambient',
          slaWindow: `${sla.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · ${sla.toTimeString().slice(0, 5)}`,
          slaAt: sla.toISOString(),
          scheduledPickupAt: i.scheduledPickupAt ? new Date(i.scheduledPickupAt).toISOString() : undefined,
          status: 'Pending',
          priority: i.priority,
          dispatchId: '',
          createdAt: at,
          quantity: i.quantity,
          contactPhone: i.contactPhone,
          recipientName: i.recipientName?.trim() || customer?.contactPerson,
          recipientPhone: i.recipientPhone?.trim() || i.contactPhone || customer?.phone,
          pickupAddress: i.pickupAddress?.trim() || `${origin.name}, ${origin.city}`,
          destinationAddress: i.destinationAddress?.trim() || `${dest.name}, ${dest.city}`,
          originHubId: origin.id,
          destinationHubId: dest.id,
          history: [{ at, status: 'Created', note: 'Delivery request recorded' }],
          messages: [],
        };
        let plan: { dispatchRec: Dispatch; route: FreightRoute } | undefined;
        if (i.vehicleId && i.driverId) {
          const res = planDispatch({ ...st, deliveries: [delivery, ...st.deliveries] }, {
            deliveryIds: [delivery.id], vehicleId: i.vehicleId, driverId: i.driverId, originHubId: origin.id, destinationHubId: dest.id,
            scheduledDeparture: i.scheduledPickupAt || new Date(Date.now() + 3600000).toISOString(), expectedArrival: sla.toISOString(),
            priority: i.priority === 'Standard' ? 'Standard' : i.priority === 'Priority' ? 'High' : 'Urgent',
          });
          if (!res.ok) return fail(res.error, res.errors);
          plan = res.data;
        }
        dispatch({ type: 'CREATE_DELIVERY', delivery, at });
        if (plan) dispatch({ type: 'CREATE_DISPATCH', dispatch: plan.dispatchRec, route: plan.route, at });
        const created = plan ? { ...delivery, status: 'Assigned' as const, dispatchId: plan.dispatchRec.id, vehicleId: i.vehicleId, driverId: i.driverId } : delivery;
        if (plan) {
          const [subject, text] = STATUS_MESSAGE.Assigned!;
          dispatch({ type: 'PATCH_DELIVERY', id: delivery.id, patch: {}, event: { at, status: 'Assigned', note: `Dispatch ${plan.dispatchRec.reference}` }, messages: [makeMessage(created, customer, subject, text.replace('{t}', delivery.trackingNumber), 'SMS', at, 1)], at });
        }
        return { ok: true, data: created };
      },

      advanceDelivery: (id, status, note) => {
        const d = s().deliveries.find((x) => x.id === id);
        if (!d) return fail('Delivery not found.');
        if (status === 'Delivered') return fail('Record proof of delivery to complete a delivery.');
        if (status === 'Failed') return fail('Use "Mark failed" so a reason is recorded.');
        if (status === 'Cancelled') return fail('Use Cancel delivery so a reason is recorded.');
        if (!NEXT_DELIVERY[d.status].includes(status)) return fail(`${d.id} is ${d.status} and cannot move to ${status}.`);
        const at = nowIso();
        const cust = s().customers.find((c) => c.id === d.customerId);
        const m = STATUS_MESSAGE[status];
        dispatch({ type: 'PATCH_DELIVERY', id, patch: { status }, event: { at, status, note }, messages: m ? [makeMessage(d, cust, m[0], m[1].replace('{t}', d.trackingNumber), 'SMS', at, 1)] : [], title: `${d.id} ${status.toLowerCase()}`, detail: `${d.customerName} · ${d.originCity} → ${d.destinationCity}`, notify: status === 'Delayed', severity: 'Medium', at });
        return { ok: true };
      },

      recordProofOfDelivery: (id, i) => {
        const d = s().deliveries.find((x) => x.id === id);
        if (!d) return fail('Delivery not found.');
        const canComplete = ['In Transit', 'Out for Delivery', 'Delayed', 'At Risk'].includes(d.status);
        if (!canComplete && !(d.status === 'Delivered' && !d.pod)) return fail(`${d.id} is ${d.status}; proof of delivery cannot be recorded now.`);
        const errs: string[] = [];
        if (!i.recipientName.trim()) errs.push('Recipient name is required.');
        if (!i.signatureDataUrl) errs.push('Capture the recipient signature.');
        if (errs.length) return fail(errs[0], errs);
        const at = nowIso();
        const pod: ProofOfDelivery = { recipientName: i.recipientName.trim(), deliveredAt: at, signatureDataUrl: i.signatureDataUrl, photo: i.photo, notes: i.notes?.trim() || undefined, confirmation: 'Confirmed' };
        const cust = s().customers.find((c) => c.id === d.customerId);
        const first = d.status !== 'Delivered';
        const onTime = first ? (d.slaAt ? Date.parse(at) <= Date.parse(d.slaAt) : d.onTime ?? true) : d.onTime;
        const m = STATUS_MESSAGE.Delivered!;
        dispatch({
          type: 'PATCH_DELIVERY', id, patch: first ? { status: 'Delivered', deliveredAt: at, onTime, pod, attempts: [...(d.attempts ?? []), { at, outcome: 'Delivered' }] } : { pod },
          event: { at, status: first ? 'Delivered' : 'POD recorded', note: `Received by ${pod.recipientName}` },
          messages: first ? [makeMessage(d, cust, m[0], m[1].replace('{t}', d.trackingNumber), 'SMS', at, 1), makeMessage(d, cust, 'Proof of delivery', `Proof of delivery for ${d.trackingNumber}, signed by ${pod.recipientName}.`, 'Email', at, 2)] : [],
          title: `${d.id} delivered`, detail: `${d.customerName} · received by ${pod.recipientName}`, at,
        });
        return { ok: true };
      },

      failDelivery: (id, reason, notes) => {
        const d = s().deliveries.find((x) => x.id === id);
        if (!d) return fail('Delivery not found.');
        if (!NEXT_DELIVERY[d.status].includes('Failed')) return fail(`${d.id} is ${d.status} and cannot be marked failed.`);
        if (!reason.trim()) return fail('Choose a failure reason.');
        const at = nowIso();
        const cust = s().customers.find((c) => c.id === d.customerId);
        const m = STATUS_MESSAGE.Failed!;
        dispatch({
          type: 'PATCH_DELIVERY', id, patch: { status: 'Failed', failureReason: reason, onTime: false, attempts: [...(d.attempts ?? []), { at, outcome: 'Failed', reason, notes: notes?.trim() || undefined }] },
          event: { at, status: 'Failed', note: reason }, messages: [makeMessage(d, cust, m[0], `${m[1].replace('{t}', d.trackingNumber)} Reason: ${reason}.`, 'SMS', at, 1)],
          title: `${d.id} delivery failed`, detail: `${d.customerName} · ${reason}`, notify: true, severity: 'High', at,
        });
        return { ok: true };
      },

      rescheduleDelivery: (id, slaAt, note) => {
        const d = s().deliveries.find((x) => x.id === id);
        if (!d) return fail('Delivery not found.');
        if (d.status !== 'Failed') return fail('Only failed deliveries can be rescheduled.');
        const when = new Date(slaAt);
        if (Number.isNaN(when.getTime())) return fail('Choose a new delivery date and time.');
        if (when.getTime() < Date.now()) return fail('The new delivery time must be in the future.');
        const at = nowIso();
        const cust = s().customers.find((c) => c.id === d.customerId);
        dispatch({
          type: 'PATCH_DELIVERY', id,
          patch: { status: 'Pending', dispatchId: '', routeId: '', vehicleId: undefined, driverId: undefined, slaAt: when.toISOString(), slaWindow: `${when.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · ${when.toTimeString().slice(0, 5)}`, failureReason: undefined, onTime: undefined },
          event: { at, status: 'Rescheduled', note: note?.trim() || `New deadline ${when.toLocaleString()}` },
          messages: [makeMessage(d, cust, 'Delivery rescheduled', `Your delivery ${d.trackingNumber} was rescheduled to ${when.toLocaleString()}.`, 'SMS', at, 1)],
          title: `${d.id} rescheduled`, detail: `${d.customerName} · back in the unassigned list`, at,
        });
        return { ok: true };
      },

      returnDelivery: (id, note) => {
        const d = s().deliveries.find((x) => x.id === id);
        if (!d) return fail('Delivery not found.');
        if (d.status !== 'Failed') return fail('Only failed deliveries can be returned to origin.');
        const at = nowIso();
        const cust = s().customers.find((c) => c.id === d.customerId);
        const m = STATUS_MESSAGE.Returned!;
        dispatch({ type: 'PATCH_DELIVERY', id, patch: { status: 'Returned' }, event: { at, status: 'Returned', note: note?.trim() || `Return to ${d.originCity}` }, messages: [makeMessage(d, cust, m[0], m[1].replace('{t}', d.trackingNumber), 'SMS', at, 1)], title: `${d.id} returned to origin`, detail: d.customerName, at });
        return { ok: true };
      },

      cancelDelivery: (id, reason) => {
        const d = s().deliveries.find((x) => x.id === id);
        if (!d) return fail('Delivery not found.');
        if (d.status === 'Assigned') return fail(`${d.id} is part of dispatch ${d.dispatchId}. Cancel that dispatch first, then cancel the delivery.`);
        if (d.status !== 'Pending') return fail(`${d.id} is ${d.status} and cannot be cancelled.`);
        if (!reason.trim()) return fail('Enter a cancellation reason.');
        const at = nowIso();
        const cust = s().customers.find((c) => c.id === d.customerId);
        const m = STATUS_MESSAGE.Cancelled!;
        dispatch({ type: 'PATCH_DELIVERY', id, patch: { status: 'Cancelled', cancelReason: reason.trim() }, event: { at, status: 'Cancelled', note: reason.trim() }, messages: [makeMessage(d, cust, m[0], m[1].replace('{t}', d.trackingNumber), 'SMS', at, 1)], title: `${d.id} cancelled`, detail: `${d.customerName} · ${reason.trim()}`, at });
        return { ok: true };
      },

      sendDeliveryMessage: (id, channel, subject, body) => {
        const d = s().deliveries.find((x) => x.id === id);
        if (!d) return fail('Delivery not found.');
        if (!subject.trim() || !body.trim()) return fail('Enter a subject and a message.');
        const at = nowIso();
        const cust = s().customers.find((c) => c.id === d.customerId);
        if (channel === 'Email' && !cust?.email) return fail('This customer has no email address on file.');
        dispatch({ type: 'PATCH_DELIVERY', id, patch: {}, messages: [makeMessage(d, cust, subject.trim(), body.trim(), channel, at, 1)], at });
        return { ok: true };
      },

      registerCustomer: (i) => {
        const st = s();
        const errs: string[] = [];
        if (!i.name.trim()) errs.push('Customer name is required.');
        else if (st.customers.some((c) => c.name.toLowerCase() === i.name.trim().toLowerCase())) errs.push(`A customer named "${i.name.trim()}" already exists.`);
        if (!i.contactPerson.trim()) errs.push('Contact person is required.');
        if (!/^\+?[0-9 ()-]{7,}$/.test(i.phone.trim())) errs.push('Enter a valid phone number.');
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(i.email.trim())) errs.push('Enter a valid email address.');
        if (!i.city.trim()) errs.push('City is required.');
        if (!i.address.trim()) errs.push('Address is required.');
        if (errs.length) return fail(errs[0], errs);
        const at = nowIso();
        const customer: Customer = { id: nextId('CUS-', st.customers.map((c) => c.id), 1000), name: i.name.trim(), type: i.type, contactPerson: i.contactPerson.trim(), phone: i.phone.trim(), email: i.email.trim(), address: i.address.trim(), city: i.city.trim(), status: 'Active', registeredAt: at.slice(0, 10), notes: i.notes?.trim() || undefined };
        dispatch({ type: 'ADD_CUSTOMER', customer, at });
        return { ok: true, data: customer };
      },

      updateCustomer: (id, i) => {
        const st = s();
        const c = st.customers.find((x) => x.id === id);
        if (!c) return fail('Customer not found.');
        const errs: string[] = [];
        if (i.name !== undefined) {
          if (!i.name.trim()) errs.push('Customer name is required.');
          else if (st.customers.some((x) => x.id !== id && x.name.toLowerCase() === i.name!.trim().toLowerCase())) errs.push(`A customer named "${i.name.trim()}" already exists.`);
        }
        if (i.phone !== undefined && !/^\+?[0-9 ()-]{7,}$/.test(i.phone.trim())) errs.push('Enter a valid phone number.');
        if (i.email !== undefined && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(i.email.trim())) errs.push('Enter a valid email address.');
        if (errs.length) return fail(errs[0], errs);
        const patch: Partial<Customer> = {};
        (Object.keys(i) as Array<keyof CustomerInput>).forEach((k) => { const v = i[k]; if (typeof v === 'string') (patch as Record<string, unknown>)[k] = v.trim(); });
        dispatch({ type: 'UPDATE_CUSTOMER', id, patch });
        // Keep denormalised names on deliveries in step so lists and search stay consistent.
        if (patch.name && patch.name !== c.name) st.deliveries.filter((d) => d.customerId === id).forEach((d) => dispatch({ type: 'PATCH_DELIVERY', id: d.id, patch: { customerName: patch.name! }, at: nowIso() }));
        return { ok: true };
      },

      setCustomerStatus: (id, status, reason) => {
        const c = s().customers.find((x) => x.id === id);
        if (!c) return fail('Customer not found.');
        if (c.status === status) return fail(`${c.name} is already ${status}.`);
        if (status !== 'Active' && !reason?.trim()) return fail('Enter a reason.');
        const note = status === 'Active' ? undefined : `${status}: ${reason!.trim()}`;
        dispatch({ type: 'UPDATE_CUSTOMER', id, patch: { status, notes: note ?? c.notes } });
        return { ok: true };
      },

      addAgreement: (i) => {
        const st = s();
        const c = st.customers.find((x) => x.id === i.customerId);
        const errs: string[] = [];
        if (!c) errs.push('Choose a customer.');
        if (!i.serviceType.trim()) errs.push('Service type is required.');
        if (!i.startDate || !i.endDate) errs.push('Start and end dates are required.');
        else if (i.endDate <= i.startDate) errs.push('The end date must be after the start date.');
        if (!(i.valueUsd > 0)) errs.push('Contract value must be greater than zero.');
        if (errs.length) return fail(errs[0], errs);
        const n = st.agreements.length + 1;
        const agreement: ServiceAgreement = {
          id: nextId('AGR-', st.agreements.map((a) => a.id), 0), reference: `SA-${i.startDate.slice(0, 4)}-${String(n).padStart(3, '0')}`, customerId: i.customerId, serviceType: i.serviceType.trim(), startDate: i.startDate, endDate: i.endDate,
          valueUsd: i.valueUsd, conditions: i.conditions.trim(), status: i.startDate > new Date().toISOString().slice(0, 10) ? 'Pending' : 'Active', documents: i.document ? [i.document] : [],
        };
        dispatch({ type: 'ADD_AGREEMENT', agreement });
        return { ok: true, data: agreement };
      },

      terminateAgreement: (id, reason) => {
        const a = s().agreements.find((x) => x.id === id);
        if (!a) return fail('Agreement not found.');
        if (a.status === 'Terminated') return fail('This agreement is already terminated.');
        if (!reason.trim()) return fail('Enter a reason.');
        dispatch({ type: 'UPDATE_AGREEMENT', id, patch: { status: 'Terminated', conditions: `${a.conditions}\nTerminated: ${reason.trim()}` } });
        return { ok: true };
      },

      addAgreementDocument: (id, file) => {
        const a = s().agreements.find((x) => x.id === id);
        if (!a) return fail('Agreement not found.');
        dispatch({ type: 'UPDATE_AGREEMENT', id, patch: { documents: [...a.documents, file] } });
        return { ok: true };
      },

      addCustomerFeedback: (i) => {
        const st = s();
        if (!st.customers.some((c) => c.id === i.customerId)) return fail('Choose a customer.');
        if (!(i.rating >= 1 && i.rating <= 5)) return fail('Choose a rating from 1 to 5.');
        if (!i.comment.trim()) return fail('Enter the feedback.');
        const feedback: CustomerFeedback = { id: nextId('CFB-', st.customerFeedback.map((f) => f.id), 0), customerId: i.customerId, deliveryId: i.deliveryId || undefined, rating: i.rating, comment: i.comment.trim(), at: nowIso(), resolution: i.rating <= 3 ? 'Open' : 'Resolved' };
        dispatch({ type: 'ADD_CUSTOMER_FEEDBACK', feedback });
        return { ok: true, data: feedback };
      },

      resolveCustomerFeedback: (id, resolution, note) => {
        const f = s().customerFeedback.find((x) => x.id === id);
        if (!f) return fail('Feedback not found.');
        if (resolution === 'Resolved' && !note?.trim()) return fail('Describe how the issue was resolved.');
        dispatch({ type: 'UPDATE_CUSTOMER_FEEDBACK', id, patch: { resolution, resolutionNote: note?.trim() || f.resolutionNote } });
        return { ok: true };
      },

      validateDispatchInput: (i) => validateDispatch(s(), i),

      createDispatch: (i) => {
        const plan = planDispatch(s(), i);
        if (!plan.ok) return plan;
        const { dispatchRec, route } = plan.data!;
        dispatch({ type: 'CREATE_DISPATCH', dispatch: dispatchRec, route, at: nowIso() });
        return { ok: true, data: dispatchRec };
      },

      approveDispatch: (id, note) => {
        const d = s().dispatches.find((x) => x.id === id);
        if (!d) return fail('Dispatch not found.');
        if (d.status !== 'Pending') return fail(`${d.reference} is ${d.status}; only Pending dispatches can be approved.`);
        dispatch({ type: 'APPROVE_DISPATCH', id, at: nowIso(), by: DISPATCH_APPROVER, note: note?.trim() || undefined });
        return { ok: true };
      },
      rejectDispatch: (id, reason) => {
        const d = s().dispatches.find((x) => x.id === id);
        if (!d) return fail('Dispatch not found.');
        if (d.status !== 'Pending') return fail(`${d.reference} is ${d.status}; only Pending dispatches can be rejected.`);
        if (!reason.trim()) return fail('Enter a rejection reason.');
        dispatch({ type: 'CANCEL_DISPATCH', id, at: nowIso(), reason: reason.trim(), rejected: true });
        return { ok: true };
      },
      addDispatchNote: (id, note) => {
        const d = s().dispatches.find((x) => x.id === id);
        if (!d) return fail('Dispatch not found.');
        if (!note.trim()) return fail('Enter a note.');
        dispatch({ type: 'PATCH_DISPATCH', id, at: nowIso(), event: 'Note added', note: note.trim(), patch: { notes: [d.notes, note.trim()].filter(Boolean).join(' · ') } });
        return { ok: true };
      },
      reassignDispatch: (id, input) => {
        const st = s();
        const d = st.dispatches.find((x) => x.id === id);
        if (!d) return fail('Dispatch not found.');
        if (!['Pending', 'Approved', 'Paused'].includes(d.status)) return fail(d.status === 'In Progress' || d.status === 'Delayed' ? 'Pause the trip before reassigning it.' : `${d.reference} is ${d.status} and cannot be reassigned.`);
        if (!input.reason.trim()) return fail('Enter a reason for the reassignment.');
        const vChanged = input.vehicleId !== d.vehicleId;
        const dChanged = input.driverId !== d.driverId;
        if (!vChanged && !dChanged) return fail('Choose a different vehicle or driver.');
        // Validate as if this dispatch were being created fresh; the vehicle/driver that stay on the trip count as available.
        const ctx = {
          ...st,
          deliveries: st.deliveries.map((x) => (d.deliveryIds.includes(x.id) ? { ...x, status: 'Pending' as const } : x)),
          dispatches: st.dispatches.filter((x) => x.id !== id),
          vehicles: st.vehicles.map((x) => (x.id === d.vehicleId && !vChanged ? { ...x, status: 'Available' as const } : x)),
          drivers: st.drivers.map((x) => (x.id === d.driverId && !dChanged ? { ...x, status: 'Available' as const } : x)),
        };
        const v = validateDispatch(ctx, { deliveryIds: d.deliveryIds, vehicleId: input.vehicleId, driverId: input.driverId, originHubId: d.originHubId, destinationHubId: d.destinationHubId, scheduledDeparture: d.scheduledDeparture, expectedArrival: d.expectedArrival });
        if (v.errors.length) return fail(v.errors[0], v.errors);
        dispatch({ type: 'REASSIGN_DISPATCH', id, at: nowIso(), vehicleId: input.vehicleId, driverId: input.driverId, reason: input.reason.trim() });
        return { ok: true };
      },
      startTrip: (id) => {
        const d = s().dispatches.find((x) => x.id === id);
        if (!d) return fail('Dispatch not found.');
        if (!['Pending', 'Approved'].includes(d.status)) return fail(`${d.reference} is ${d.status} and cannot be started.`);
        if (d.status === 'Pending' && d.priority !== 'Standard') return fail(`${d.priority} priority dispatches must be approved before the trip starts.`);
        const veh = s().vehicles.find((x) => x.id === d.vehicleId);
        const drv = s().drivers.find((x) => x.id === d.driverId);
        if (veh?.status !== 'Available') return fail(`${d.vehicleId} is ${veh?.status ?? 'unavailable'} and cannot start a trip.`);
        if (drv?.status !== 'Available') return fail(`${drv?.name ?? d.driverId} is ${drv?.status ?? 'unavailable'} and cannot start a trip.`);
        dispatch({ type: 'START_TRIP', id, at: nowIso() });
        return { ok: true };
      },
      pauseTrip: (id) => {
        dispatch({ type: 'PAUSE_TRIP', id, at: nowIso() });
        return { ok: true };
      },
      resumeTrip: (id) => {
        dispatch({ type: 'RESUME_TRIP', id, at: nowIso() });
        return { ok: true };
      },
      advanceTrip: (id, pct) => {
        dispatch({ type: 'ADVANCE_TRIP', id, pct });
        return { ok: true };
      },
      completeTrip: (id) => {
        const d = s().dispatches.find((x) => x.id === id);
        if (!d) return fail('Dispatch not found.');
        if (!['In Progress', 'Paused', 'Delayed'].includes(d.status)) return fail(`${d.reference} is ${d.status} and cannot be completed.`);
        const planned = (new Date(d.expectedArrival).getTime() - new Date(d.scheduledDeparture).getTime()) / 3_600_000;
        const elapsed = d.startedAt ? (Date.now() - new Date(d.startedAt).getTime()) / 3_600_000 : planned;
        // Simulated: actual distance ±4% of plan; duration = elapsed time floored at 85% of plan.
        const actualKm = Math.round(d.plannedDistanceKm * (0.98 + Math.random() * 0.06));
        const actualHours = Math.max(elapsed, planned * 0.85);
        dispatch({ type: 'COMPLETE_TRIP', id, at: nowIso(), actualKm, actualHours });
        return { ok: true };
      },
      cancelDispatch: (id, reason) => {
        const d = s().dispatches.find((x) => x.id === id);
        if (!d) return fail('Dispatch not found.');
        if (!['Pending', 'Approved'].includes(d.status)) return fail(`${d.reference} is ${d.status}; started trips cannot be cancelled.`);
        dispatch({ type: 'CANCEL_DISPATCH', id, at: nowIso(), reason: reason?.trim() || undefined });
        return { ok: true };
      },
      recordDelay: (id, reason) => {
        if (!reason.trim()) return fail('Enter a delay reason.');
        dispatch({ type: 'RECORD_DELAY', id, reason: reason.trim(), at: nowIso() });
        return { ok: true };
      },

      planRoute: (i) => {
        const st = s();
        const vehicle = st.vehicles.find((v) => v.id === i.vehicleId);
        const driver = st.drivers.find((d) => d.id === i.driverId);
        const errs: string[] = [];
        if (!vehicle) errs.push('Select a vehicle.');
        if (!driver) errs.push('Select a driver.');
        if (i.stopHubIds.length < 2) errs.push('A route needs an origin and at least one destination.');
        if (new Set(i.stopHubIds).size !== i.stopHubIds.length) errs.push('Each stop can only appear once in a route.');
        if (!i.departure) errs.push('Set a departure time.');
        if (vehicle && vehicle.status === 'Maintenance') errs.push(`${vehicle.id} is under maintenance.`);
        if (errs.length) return fail(errs[0], errs);
        const route = buildRoute({
          routeId: nextId('RT-', st.routes.map((r) => r.id), 4091),
          vehicle: vehicle!,
          driver: driver!,
          hubs: st.hubs,
          stopHubIds: i.stopHubIds,
          departure: new Date(i.departure),
          status: 'Scheduled',
          cargo: i.cargo,
        });
        dispatch({ type: 'CREATE_ROUTE', route, at: nowIso() });
        return { ok: true, data: route };
      },

      createMaintenance: (i) => {
        const st = s();
        const vehicle = st.vehicles.find((v) => v.id === i.vehicleId);
        const errs: string[] = [];
        if (!vehicle) errs.push('Select a vehicle.');
        if (!i.serviceType.trim()) errs.push('Describe the service required.');
        if (!i.problem.trim()) errs.push('Describe the reported problem.');
        if (!(i.estimatedCostUsd >= 0)) errs.push('Estimated cost must be zero or more.');
        if (vehicle?.status === 'In Transit' && i.takeOutOfService) errs.push(`${vehicle.id} is on an active trip — schedule the work instead of taking it out of service now.`);
        if (errs.length) return fail(errs[0], errs);
        const hub = vehicle!.category === 'Heavy-duty trucks' || vehicle!.category === 'Tanker trucks' ? 'BSH-04' : vehicle!.homeHubCode;
        const order: MaintenanceOrder = {
          id: nextId('MNT-', st.maintenanceOrders.map((m) => m.id), 3100),
          vehicleId: vehicle!.id,
          vehicleModel: `${vehicle!.manufacturer} ${vehicle!.makeModel}`,
          registrationNumber: vehicle!.registrationNumber,
          category: i.category,
          serviceType: i.serviceType.trim(),
          description: `${i.serviceType.trim()}. Manually entered request.`,
          identifiedProblem: i.problem.trim(),
          recommendedRepair: 'To be confirmed at inspection.',
          requiredParts: i.parts,
          hubCode: hub,
          scheduledDate: i.scheduledDate,
          nextServiceDate: new Date(new Date(i.scheduledDate).getTime() + 120 * DAY_MS).toISOString().slice(0, 10),
          odometerAtService: Math.round(vehicle!.odometerMiles),
          estimatedCostUsd: i.estimatedCostUsd,
          priority: i.priority,
          technician: i.technician,
        };
        const ticket: RepairTicket | undefined =
          i.priority === 'Critical'
            ? {
                id: nextId('RPR-', st.repairTickets.map((t) => t.id), 500),
                vehicleId: vehicle!.id,
                vehicleModel: order.vehicleModel,
                component: i.category,
                problemDescription: i.problem.trim(),
                priority: 'Critical',
                status: 'Reported',
                technician: i.technician,
                requiredParts: i.parts,
                estimatedCostUsd: i.estimatedCostUsd,
                reportedDate: new Date().toISOString().slice(0, 10),
              }
            : undefined;
        dispatch({ type: 'CREATE_MAINTENANCE', order, ticket, takeOutOfService: i.takeOutOfService, at: nowIso() });
        return { ok: true, data: order };
      },

      completeMaintenance: (id, payload) => {
        if (!s().maintenanceOrders.some((m) => m.id === id)) return fail('Work order not found.');
        dispatch({ type: 'COMPLETE_MAINTENANCE', id, payload, at: nowIso() });
        return { ok: true };
      },

      recordFuel: (i) => {
        const st = s();
        const vehicle = st.vehicles.find((v) => v.id === i.vehicleId);
        const errs: string[] = [];
        if (!vehicle) errs.push('Select a vehicle.');
        if (!(i.quantity > 0)) errs.push('Quantity must be greater than zero.');
        if (!(i.unitPriceUsd > 0)) errs.push('Unit price must be greater than zero.');
        if (!i.station.trim()) errs.push('Enter the fuel station or charging location.');
        const electric = i.fuelType.includes('kWh');
        if (vehicle) {
          if (electric && !['Electric', 'Hybrid'].includes(vehicle.fuelType)) errs.push(`${vehicle.id} is not an electric or hybrid vehicle.`);
          if (!electric && vehicle.fuelType === 'Electric') errs.push(`${vehicle.id} is electric and cannot take liquid fuel.`);
        }
        if (errs.length) return fail(errs[0], errs);
        const driver = i.driverId ? st.drivers.find((d) => d.id === i.driverId) : st.drivers.find((d) => d.id === vehicle!.driverId);
        const km = vehicle!.avgMpgOrMpge;
        const total = Number((i.quantity * i.unitPriceUsd).toFixed(2));
        const tx: FuelTransaction = {
          id: nextId('FUL-', st.fuelTransactions.map((t) => t.id), 7600),
          vehicleId: vehicle!.id,
          driverName: driver?.name ?? vehicle!.driverName ?? 'Unassigned',
          stationCity: i.station.trim(),
          fuelType: i.fuelType,
          volumeUnits: i.quantity,
          unitLabel: electric ? 'kWh' : 'L',
          litersQuantity: electric ? undefined : i.quantity,
          unitPriceUsd: i.unitPriceUsd,
          totalCostUsd: total,
          efficiencyMpg: km,
          odometerMiles: kmToMiles(i.odometerKm),
          date: i.date,
          paymentMethod: i.paymentMethod,
          energyCategory: vehicle!.fuelType === 'Hybrid' ? (electric ? 'Hybrid Electric' : 'Hybrid Fuel') : electric ? 'Electricity' : 'Fuel',
          timestamp: `Today · ${new Date().toTimeString().slice(0, 5)}`,
        };
        dispatch({ type: 'RECORD_FUEL', tx, at: nowIso() });
        return { ok: true, data: tx };
      },

      recordHubArrival: (i) => {
        const st = s();
        const hub = st.hubs.find((h) => h.id === i.hubId);
        const vehicle = st.vehicles.find((v) => v.id === i.vehicleId);
        if (!hub || !vehicle) return fail('Select a hub and a vehicle.');
        if (vehicle.status === 'In Transit') return fail(`${vehicle.id} is on an active trip.`);
        const open = st.hubVisits.find((v) => v.vehicleId === i.vehicleId && !v.departure);
        if (open) return fail(`${vehicle.id} is already parked at ${st.hubs.find((h) => h.id === open.hubId)?.code ?? 'another hub'} — record its departure first.`);
        const used = st.hubVisits.filter((v) => v.hubId === hub.id && !v.departure).length;
        if (used >= (hub.parkingCapacity ?? 0)) return fail(`${hub.code} parking is full (${used}/${hub.parkingCapacity}).`);
        const visit: HubVisit = {
          id: nextId('HV-', st.hubVisits.map((v) => v.id), 800),
          hubId: hub.id,
          vehicleId: vehicle.id,
          driverId: i.driverId ?? vehicle.driverId ?? null,
          arrival: nowIso(),
          parkingSlot: nextParkingSlot(st.hubVisits, hub.id),
          reason: i.reason,
          notes: i.notes,
        };
        dispatch({ type: 'HUB_ARRIVAL', visit, at: nowIso() });
        return { ok: true, data: visit };
      },
      recordHubDeparture: (visitId) => {
        dispatch({ type: 'HUB_DEPARTURE', visitId, at: nowIso() });
        return { ok: true };
      },
      createGeofence: (i) => {
        const st = s();
        const errs: string[] = [];
        if (!i.name.trim()) errs.push('Zone name is required.');
        if (st.geofences.some((g) => g.name.toLowerCase() === i.name.trim().toLowerCase())) errs.push('A zone with this name already exists.');
        if (!(i.radiusKm >= 0.2 && i.radiusKm <= 60)) errs.push('Radius must be between 0.2 and 60 km.');
        if (i.lat < 3 || i.lat > 15 || i.lng < 32 || i.lng > 48) errs.push('Coordinates must fall within Ethiopia (lat 3–15, lng 32–48).');
        if (!i.alertOnEntry && !i.alertOnExit) errs.push('Enable at least one alert (entry or exit).');
        if (errs.length) return fail(errs[0], errs);
        const geofence: Geofence = { ...i, name: i.name.trim(), id: nextId('GF-', st.geofences.map((g) => g.id), 100), active: true, createdAt: nowIso() };
        dispatch({ type: 'ADD_GEOFENCE', geofence, at: nowIso() });
        return { ok: true, data: geofence };
      },
      setGeofenceActive: (id, active) => {
        const g = s().geofences.find((x) => x.id === id);
        if (!g) return fail('Geofence not found.');
        dispatch({ type: 'UPDATE_GEOFENCE', geofence: { ...g, active } });
        return { ok: true };
      },
      deleteGeofence: (id) => {
        if (!s().geofences.some((x) => x.id === id)) return fail('Geofence not found.');
        dispatch({ type: 'DELETE_GEOFENCE', id, at: nowIso() });
        return { ok: true };
      },
      acknowledgeAlert: (id) => dispatch({ type: 'ACK_ALERT', id, at: nowIso() }),
      triggerSos: (vehicleId) => {
        const st = s();
        const v = st.vehicles.find((x) => x.id === vehicleId);
        if (!v) return fail('Select a vehicle.');
        if (st.sosDemos.some((x) => x.vehicleId === vehicleId && x.status === 'Active')) return fail(`${vehicleId} already has an active SOS demonstration.`);
        const sos: SosDemo = { id: nextId('SOS-', st.sosDemos.map((x) => x.id), 1), vehicleId, driverId: v.driverId ?? null, at: nowIso(), status: 'Active' };
        dispatch({ type: 'TRIGGER_SOS', sos });
        return { ok: true, data: sos };
      },
      resolveSos: (id) => {
        if (!s().sosDemos.some((x) => x.id === id && x.status === 'Active')) return fail('No active SOS demonstration with this id.');
        dispatch({ type: 'RESOLVE_SOS', id, at: nowIso() });
        return { ok: true };
      },

      addDocument: (i) => {
        const st = s();
        const errs = validateDocumentInput(st, i);
        if (errs.length) return fail(errs[0], errs);
        const doc = makeDocument(st, i, nowIso(), false);
        dispatch({ type: 'ADD_DOCUMENT', doc, at: nowIso() });
        return { ok: true, data: doc };
      },
      updateDocument: (id, patch) => {
        const st = s();
        const doc = st.documents.find((d) => d.id === id);
        if (!doc) return fail('Document not found.');
        const merged = { ...doc, ...patch };
        const errs = validateDocumentInput(st, { ...merged, file: merged.file, issuingAuthority: merged.issuingAuthority });
        if (errs.length) return fail(errs[0], errs);
        const by = st.userProfile.fullName;
        const history = [...doc.history];
        if (patch.expiryDate !== undefined && patch.expiryDate !== doc.expiryDate) history.unshift({ at: nowIso(), action: 'Expiry changed', by, note: `${doc.expiryDate ?? 'none'} → ${patch.expiryDate || 'none'}` });
        const other = Object.keys(patch).some((k) => k !== 'expiryDate' && (patch as Record<string, unknown>)[k] !== (doc as unknown as Record<string, unknown>)[k]);
        if (other) history.unshift({ at: nowIso(), action: 'Details edited', by });
        // Changing the expiry invalidates a previous manual verification so the new date gets re-checked.
        const reverify = patch.expiryDate !== undefined && patch.expiryDate !== doc.expiryDate;
        const next: ComplianceDocument = { ...merged, expiryDate: merged.expiryDate || undefined, history, verified: reverify ? false : doc.verified, verifiedBy: reverify ? undefined : doc.verifiedBy, verifiedAt: reverify ? undefined : doc.verifiedAt };
        dispatch({ type: 'UPDATE_DOCUMENT', doc: next, at: nowIso(), activity: `Document updated: ${doc.name}` });
        return { ok: true };
      },
      replaceDocumentFile: (id, file, expiryDate) => {
        const st = s();
        const doc = st.documents.find((d) => d.id === id);
        if (!doc) return fail('Document not found.');
        if (!ACCEPTED_MIME.includes(file.mime)) return fail('Unsupported file type. Use PDF, JPG, JPEG, PNG or WebP.');
        if (file.sizeKb > MAX_FILE_KB) return fail(`File is larger than ${MAX_FILE_KB} KB.`);
        const by = st.userProfile.fullName;
        const history = [{ at: nowIso(), action: 'Replaced' as const, by, note: `${doc.file?.name ?? 'No previous file'} → ${file.name}` }, ...doc.history];
        if (expiryDate && expiryDate !== doc.expiryDate) history.unshift({ at: nowIso(), action: 'Expiry changed', by, note: `${doc.expiryDate ?? 'none'} → ${expiryDate}` });
        dispatch({ type: 'UPDATE_DOCUMENT', doc: { ...doc, file, isDemo: false, expiryDate: expiryDate || doc.expiryDate, verified: false, verifiedBy: undefined, verifiedAt: undefined, history }, at: nowIso(), activity: `Document file replaced: ${doc.name}` });
        return { ok: true };
      },
      verifyDocument: (id, verified) => {
        const st = s();
        const doc = st.documents.find((d) => d.id === id);
        if (!doc) return fail('Document not found.');
        const by = st.userProfile.fullName;
        dispatch({ type: 'UPDATE_DOCUMENT', doc: { ...doc, verified, verifiedBy: verified ? by : undefined, verifiedAt: verified ? nowIso() : undefined, history: [{ at: nowIso(), action: verified ? 'Verified' : 'Verification removed', by, note: 'Manual flag in this demo, not an authority check' }, ...doc.history] }, at: nowIso(), activity: `${verified ? 'Verified' : 'Verification removed'}: ${doc.name}` });
        return { ok: true };
      },
      deleteDocument: (id) => {
        if (!s().documents.some((d) => d.id === id)) return fail('Document not found.');
        dispatch({ type: 'DELETE_DOCUMENT', id, at: nowIso() });
        return { ok: true };
      },
      sendDocumentReminder: (id) => {
        const st = s();
        const doc = st.documents.find((d) => d.id === id);
        if (!doc) return fail('Document not found.');
        const by = st.userProfile.fullName;
        dispatch({ type: 'UPDATE_DOCUMENT', doc: { ...doc, history: [{ at: nowIso(), action: 'Reminder sent', by, note: 'Simulated in-app reminder' }, ...doc.history] }, at: nowIso() });
        dispatch({ type: 'PUSH_NOTIFICATION', notification: { id: `NOTIF-DOC-${Date.now()}`, category: 'Fleet', severity: 'Medium', title: `Reminder: ${doc.name}`, message: doc.expiryDate ? `Expires ${doc.expiryDate}. Simulated reminder — no email or SMS was sent.` : 'Simulated reminder — no email or SMS was sent.', timestamp: 'Just now', read: false, targetSection: 'vehicles', at: nowIso() } });
        return { ok: true };
      },
      setDocumentSettings: (value) => dispatch({ type: 'SET_DOCUMENT_SETTINGS', value }),
      setVehicleLifecycle: (id, lifecycle, reason) => {
        const st = s();
        const v = st.vehicles.find((x) => x.id === id);
        if (!v) return fail('Vehicle not found.');
        if (lifecycle !== 'Active') {
          if (!reason.trim()) return fail('Enter a reason before deactivating or retiring a vehicle.');
          if (st.dispatches.some((d) => d.vehicleId === id && ['In Progress', 'Paused', 'Delayed'].includes(d.status))) return fail(`${id} is on an active trip. Complete the trip first.`);
          if (st.dispatches.some((d) => d.vehicleId === id && ['Pending', 'Approved'].includes(d.status))) return fail(`${id} has scheduled dispatches. Cancel or reassign them first.`);
        }
        dispatch({ type: 'SET_VEHICLE_LIFECYCLE', id, lifecycle, reason: reason.trim(), at: nowIso() });
        return { ok: true };
      },
      recordInspection: (i) => {
        const st = s();
        const v = st.vehicles.find((x) => x.id === i.vehicleId);
        const errs: string[] = [];
        if (!v) errs.push('Select a vehicle.');
        if (!i.inspector.trim()) errs.push('Inspector name is required.');
        if (!i.date) errs.push('Inspection date is required.');
        if (i.date && i.date > nowIso().slice(0, 10)) errs.push('Inspection date cannot be in the future.');
        if (errs.length) return fail(errs[0], errs);
        const inspection: InspectionRecord = { id: `INS-${i.vehicleId}-${(v!.inspections?.length ?? 0) + 1}-${Date.now() % 10000}`, date: i.date, inspector: i.inspector.trim(), result: i.result, odometerKm: i.odometerKm, notes: i.notes?.trim() || undefined };
        dispatch({ type: 'RECORD_INSPECTION', vehicleId: i.vehicleId, inspection, at: nowIso() });
        return { ok: true, data: inspection };
      },

      updateDriver: (id, patch) => {
        const st = s();
        const d = st.drivers.find((x) => x.id === id);
        if (!d) return fail('Driver not found.');
        const errs: string[] = [];
        if (patch.name !== undefined && !patch.name.trim()) errs.push('Full name is required.');
        if (patch.phone !== undefined && !/^\+?[\d\s-]{7,}$/.test(patch.phone.trim())) errs.push('Enter a valid phone number.');
        if (patch.email && !/^\S+@\S+\.\S+$/.test(patch.email.trim())) errs.push('Enter a valid email address.');
        if (patch.licenseNumber !== undefined) {
          if (!patch.licenseNumber.trim()) errs.push('License number is required.');
          else if (st.drivers.some((x) => x.id !== id && x.licenseNumber?.toLowerCase() === patch.licenseNumber!.trim().toLowerCase())) errs.push('This license number belongs to another driver.');
        }
        if (patch.hireDate && patch.hireDate > nowIso().slice(0, 10)) errs.push('Hire date cannot be in the future.');
        if (errs.length) return fail(errs[0], errs);
        const clean: DriverProfilePatch = { ...patch };
        (['name', 'phone', 'email', 'address', 'licenseNumber', 'endorsements', 'emergencyContactName', 'emergencyContactPhone'] as const).forEach((k) => { if (typeof clean[k] === 'string') clean[k] = (clean[k] as string).trim() as never; });
        dispatch({ type: 'UPDATE_DRIVER', id, patch: clean });
        return { ok: true };
      },

      setDriverEmployment: (id, employment, reason) => {
        const st = s();
        const d = st.drivers.find((x) => x.id === id);
        if (!d) return fail('Driver not found.');
        if (employment !== 'Active') {
          if (!reason.trim()) return fail('Enter a reason before setting a driver on leave or inactive.');
          if (d.activeRouteId || st.dispatches.some((x) => x.driverId === id && ['In Progress', 'Paused', 'Delayed'].includes(x.status))) return fail(`${d.name} is on an active trip. Complete the trip first.`);
          if (st.dispatches.some((x) => x.driverId === id && ['Pending', 'Approved'].includes(x.status))) return fail(`${d.name} has scheduled dispatches. Cancel or reassign them first.`);
        }
        dispatch({ type: 'SET_DRIVER_EMPLOYMENT', id, employment, reason: reason.trim(), at: nowIso() });
        return { ok: true };
      },

      reportIncident: (i) => {
        const st = s();
        const errs: string[] = [];
        let vehicleId = i.vehicleId || undefined;
        let driverId = i.driverId || undefined;
        if (!vehicleId && !driverId) errs.push('Link the incident to a vehicle or a driver.');
        if (vehicleId && !st.vehicles.some((v) => v.id === vehicleId)) errs.push('Selected vehicle was not found.');
        if (driverId && !st.drivers.some((d) => d.id === driverId)) errs.push('Selected driver was not found.');
        if (!i.occurredAt) errs.push('Enter when the incident happened.');
        else if (new Date(i.occurredAt).getTime() > Date.now() + 60_000) errs.push('The incident time cannot be in the future.');
        if (!i.location.trim()) errs.push('Enter the location.');
        if (i.description.trim().length < 10) errs.push('Describe what happened (at least 10 characters).');
        if (i.estimatedCostUsd !== undefined && (Number.isNaN(i.estimatedCostUsd) || i.estimatedCostUsd < 0)) errs.push('Cost must be zero or more.');
        if (i.linkedWorkOrderId && !st.maintenanceOrders.some((m) => m.id === i.linkedWorkOrderId)) errs.push('Selected work order was not found.');
        for (const f of i.evidence ?? []) if (!ACCEPTED_MIME.includes(f.mime) || f.sizeKb > MAX_FILE_KB) errs.push(`Evidence ${f.name} is not an accepted file.`);
        if (errs.length) return fail(errs[0], errs);
        if (vehicleId && !driverId) driverId = st.vehicles.find((v) => v.id === vehicleId)?.driverId ?? undefined;
        if (driverId && !vehicleId) vehicleId = st.drivers.find((d) => d.id === driverId)?.assignedVehicleId ?? undefined;
        const at = nowIso();
        const by = i.reportedBy?.trim() || st.userProfile.fullName;
        const incident: Incident = {
          id: nextId('INC-', st.incidents.map((x) => x.id), 1000),
          category: i.category, severity: i.severity, status: 'Reported', occurredAt: new Date(i.occurredAt).toISOString(), location: i.location.trim(),
          vehicleId, driverId, routeId: i.routeId || undefined, deliveryId: i.deliveryId || undefined, description: i.description.trim(), reportedBy: by,
          source: i.source ?? 'Safety & Incidents', notes: [{ id: `n-${Date.now()}`, at, by, kind: 'System', text: 'Incident reported.' }], actions: [],
          estimatedCostUsd: i.linkedWorkOrderId ? undefined : i.estimatedCostUsd, linkedWorkOrderId: i.linkedWorkOrderId || undefined,
          evidence: i.evidence ?? [], createdAt: at, isDemo: false,
        };
        dispatch({ type: 'ADD_INCIDENT', incident, at });
        return { ok: true, data: incident };
      },

      advanceIncident: (id, to, note) => {
        const st = s();
        const inc = st.incidents.find((x) => x.id === id);
        if (!inc) return fail('Incident not found.');
        if (!NEXT_STATUS[inc.status].includes(to)) return fail(`An incident cannot move from ${inc.status} to ${to}.`);
        const errs: string[] = [];
        if (to === 'Investigation' && !inc.investigator) errs.push('Assign an investigator before starting the investigation.');
        if (to === 'Action Required' && !inc.findings?.trim()) errs.push('Record the findings first.');
        if (to === 'Action Required' && inc.actions.length === 0) errs.push('Add at least one corrective action.');
        if (to === 'Resolved' || to === 'Closed') {
          if (!inc.resolution?.trim()) errs.push('Record the resolution details first.');
          if (inc.actions.some((a) => !a.done)) errs.push('Complete or remove the open corrective actions first.');
        }
        if ((inc.status === 'Resolved' || inc.status === 'Closed') && to === 'Investigation' && !note?.trim()) errs.push('Enter a reason for reopening the incident.');
        if (errs.length) return fail(errs[0], errs);
        const at = nowIso();
        const by = st.userProfile.fullName;
        const reopened = to === 'Investigation' && (inc.status === 'Resolved' || inc.status === 'Closed');
        dispatch({
          type: 'UPDATE_INCIDENT', at, activity: reopened ? 'reopened' : `moved to ${to}`,
          incident: { ...inc, status: to, closedAt: to === 'Closed' ? at : reopened ? undefined : inc.closedAt, notes: [...inc.notes, { id: `n-${Date.now()}`, at, by, kind: 'System', text: reopened ? `Reopened: ${note!.trim()}` : `Status changed from ${inc.status} to ${to}.${note?.trim() ? ` ${note.trim()}` : ''}` }] },
        });
        return { ok: true };
      },

      updateIncident: (id, patch) => {
        const st = s();
        const inc = st.incidents.find((x) => x.id === id);
        if (!inc) return fail('Incident not found.');
        if (patch.estimatedCostUsd !== undefined && (Number.isNaN(patch.estimatedCostUsd) || patch.estimatedCostUsd < 0)) return fail('Cost must be zero or more.');
        if (patch.linkedWorkOrderId && !st.maintenanceOrders.some((m) => m.id === patch.linkedWorkOrderId)) return fail('Selected work order was not found.');
        const at = nowIso();
        const by = st.userProfile.fullName;
        const notes = [...inc.notes];
        let activity = 'updated';
        if (patch.investigator !== undefined && patch.investigator !== inc.investigator) { notes.push({ id: `n-${Date.now()}a`, at, by, kind: 'System', text: patch.investigator ? `Investigator assigned: ${patch.investigator}.` : 'Investigator removed.' }); activity = 'investigator assigned'; }
        if (patch.findings !== undefined && patch.findings.trim() && patch.findings !== inc.findings) { notes.push({ id: `n-${Date.now()}b`, at, by, kind: 'Finding', text: patch.findings.trim() }); activity = 'findings recorded'; }
        if (patch.resolution !== undefined && patch.resolution.trim() && patch.resolution !== inc.resolution) { notes.push({ id: `n-${Date.now()}c`, at, by, kind: 'System', text: `Resolution recorded: ${patch.resolution.trim()}` }); activity = 'resolution recorded'; }
        const next: Incident = { ...inc, ...patch, notes };
        if (next.linkedWorkOrderId) next.estimatedCostUsd = undefined;
        dispatch({ type: 'UPDATE_INCIDENT', incident: next, at, activity });
        return { ok: true };
      },

      addIncidentNote: (id, text) => {
        const st = s();
        const inc = st.incidents.find((x) => x.id === id);
        if (!inc) return fail('Incident not found.');
        if (!text.trim()) return fail('Write a note first.');
        const at = nowIso();
        dispatch({ type: 'UPDATE_INCIDENT', at, activity: 'note added', incident: { ...inc, notes: [...inc.notes, { id: `n-${Date.now()}`, at, by: st.userProfile.fullName, kind: 'Note', text: text.trim() }] } });
        return { ok: true };
      },

      addCorrectiveAction: (id, a) => {
        const st = s();
        const inc = st.incidents.find((x) => x.id === id);
        if (!inc) return fail('Incident not found.');
        const errs: string[] = [];
        if (!a.description.trim()) errs.push('Describe the corrective action.');
        if (!a.owner.trim()) errs.push('Enter who owns the action.');
        if (!a.dueDate) errs.push('Choose a due date.');
        if (errs.length) return fail(errs[0], errs);
        const action: CorrectiveAction = { id: `a-${Date.now()}`, description: a.description.trim(), owner: a.owner.trim(), dueDate: a.dueDate, done: false };
        dispatch({ type: 'UPDATE_INCIDENT', at: nowIso(), activity: 'corrective action added', incident: { ...inc, actions: [...inc.actions, action] } });
        return { ok: true };
      },

      toggleCorrectiveAction: (id, actionId) => {
        const inc = s().incidents.find((x) => x.id === id);
        if (!inc) return fail('Incident not found.');
        const at = nowIso();
        dispatch({ type: 'UPDATE_INCIDENT', at, activity: 'corrective action updated', incident: { ...inc, actions: inc.actions.map((x) => (x.id === actionId ? { ...x, done: !x.done, doneAt: !x.done ? at : undefined } : x)) } });
        return { ok: true };
      },

      addIncidentEvidence: (id, file) => {
        const inc = s().incidents.find((x) => x.id === id);
        if (!inc) return fail('Incident not found.');
        if (!ACCEPTED_MIME.includes(file.mime) || file.sizeKb > MAX_FILE_KB) return fail('That file is not accepted.');
        dispatch({ type: 'UPDATE_INCIDENT', at: nowIso(), activity: 'evidence attached', incident: { ...inc, evidence: [...inc.evidence, file] } });
        return { ok: true };
      },

      addTraining: (i) => {
        const st = s();
        const errs: string[] = [];
        if (!st.drivers.some((d) => d.id === i.driverId)) errs.push('Select a driver.');
        if (!i.title.trim()) errs.push('Enter the training title.');
        if (!i.provider.trim()) errs.push('Enter the training provider.');
        if (!i.completedAt) errs.push('Enter the completion date.');
        else if (i.completedAt > nowIso().slice(0, 10)) errs.push('Completion date cannot be in the future.');
        if (i.expiresAt && i.completedAt && i.expiresAt < i.completedAt) errs.push('Expiry cannot be before completion.');
        if (errs.length) return fail(errs[0], errs);
        const record: TrainingRecord = { id: nextId('TRN-', st.training.map((t) => t.id), 5000), driverId: i.driverId, title: i.title.trim(), category: i.category, provider: i.provider.trim(), completedAt: i.completedAt, expiresAt: i.expiresAt || undefined, notes: i.notes?.trim() || undefined, isDemo: false };
        dispatch({ type: 'ADD_TRAINING', record, at: nowIso() });
        return { ok: true, data: record };
      },
      deleteTraining: (id) => {
        if (!s().training.some((t) => t.id === id)) return fail('Training record not found.');
        dispatch({ type: 'DELETE_TRAINING', id });
        return { ok: true };
      },

      scheduleLeave: (i) => {
        const st = s();
        const errs: string[] = [];
        const d = st.drivers.find((x) => x.id === i.driverId);
        if (!d) errs.push('Select a driver.');
        if (!i.start || !i.end) errs.push('Choose a start and end date.');
        else if (i.end < i.start) errs.push('The end date cannot be before the start date.');
        else if (i.end < nowIso().slice(0, 10)) errs.push('That period is already over.');
        if (i.start && i.end && i.end >= i.start) {
          if (st.leaves.some((l) => !l.cancelled && l.driverId === i.driverId && l.start <= i.end && i.start <= l.end)) errs.push('This overlaps another leave record for the driver.');
          const clash = st.dispatches.find((x) => x.driverId === i.driverId && ['Pending', 'Approved', 'In Progress', 'Paused', 'Delayed'].includes(x.status) && x.scheduledDeparture.slice(0, 10) <= i.end && i.start <= x.expectedArrival.slice(0, 10));
          if (clash) errs.push(`${d?.name ?? 'The driver'} is assigned to ${clash.reference} in that period. Reassign it first.`);
        }
        if (errs.length) return fail(errs[0], errs);
        const record: LeaveRecord = { id: nextId('LV-', st.leaves.map((l) => l.id), 0), driverId: i.driverId, type: i.type, start: i.start, end: i.end, note: i.note?.trim() || undefined, createdAt: nowIso() };
        dispatch({ type: 'ADD_LEAVE', record, at: nowIso() });
        return { ok: true, data: record };
      },
      cancelLeave: (id) => {
        if (!s().leaves.some((l) => l.id === id)) return fail('Leave record not found.');
        dispatch({ type: 'CANCEL_LEAVE', id, at: nowIso() });
        return { ok: true };
      },

      registerHub: (i) => {
        const st = s();
        const errs: string[] = [];
        if (!i.name.trim()) errs.push('Hub name is required.');
        if (!i.city.trim()) errs.push('City is required.');
        if (!(i.parkingCapacity > 0)) errs.push('Capacity must be greater than zero.');
        if (i.lat < 3 || i.lat > 15 || i.lng < 32 || i.lng > 48) errs.push('Coordinates must fall within Ethiopia (lat 3–15, lng 32–48).');
        if (errs.length) return fail(errs[0], errs);
        const n = st.hubs.length + 1;
        const code = `${i.city.slice(0, 3).toUpperCase()}-${String(n).padStart(2, '0')}`;
        const { x, y } = projectToMap(i.lat, i.lng);
        const hub: HubNode = {
          id: `hub-${code.toLowerCase()}`,
          code,
          name: i.name.trim(),
          city: i.city.trim(),
          state: i.state.trim() || i.city.trim(),
          category: i.category,
          region: i.lng > 40.5 ? 'East' : i.lat > 10.8 ? 'North' : i.lat < 7.8 && i.lng < 37.5 ? 'West' : i.lat < 7.8 ? 'South' : 'Central',
          x,
          y,
          lat: i.lat,
          lng: i.lng,
          dockDoors: Math.max(2, Math.round(i.parkingCapacity / 3)),
          activeDocks: 0,
          throughputTons: 0,
          turnaroundMinutes: 40,
          utilizationPct: 0,
          manager: i.manager.trim() || 'Unassigned',
          parkingCapacity: i.parkingCapacity,
          contactPhone: i.phone,
          operatingHours: i.hours,
          services: [],
          chargingPorts: 0,
        };
        dispatch({ type: 'REGISTER_HUB', hub, at: nowIso() });
        return { ok: true, data: hub };
      },

      resetDemo: () => dispatch({ type: 'REPLACE_STATE', state: createInitialState() }),
    };
  }, []);

  const fmt = useMemo(() => makeFormatter(state.generalSettings), [state.generalSettings]);
  const value = useMemo(() => ({ state, dispatch, actions, fmt }), [state, actions, fmt]);
  return <FleetContext.Provider value={value}>{children}</FleetContext.Provider>;
};

export function useFleet(): FleetContextValue {
  const ctx = useContext(FleetContext);
  if (!ctx) throw new Error('useFleet must be used inside <FleetProvider>');
  return ctx;
}

export const useFormatter = () => useFleet().fmt;
export { ETB_PER_USD };
export const useStableCallback = <T extends (...a: never[]) => unknown>(fn: T): T => {
  const r = useRef(fn);
  r.current = fn;
  return useCallback(((...a: never[]) => r.current(...a)) as T, []);
};
