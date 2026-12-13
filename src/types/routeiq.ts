export type NavSection =
  | 'home'
  | 'overview'
  | 'live-tracking'
  | 'vehicles'
  | 'drivers'
  | 'deliveries'
  | 'dispatch'
  | 'route-planning'
  | 'maintenance'
  | 'fuel'
  | 'vehicle-performance'
  | 'hubs'
  | 'analytics'
  | 'cost-management'
  | 'ai-intelligence'
  | 'notifications'
  | 'organization-settings'
  | 'user-profile'
  | 'general-settings';

/** Ethiopian operating regions used for regional filtering. */
export type FleetRegion = 'Central' | 'East' | 'South' | 'West' | 'North';

export type ThemeMode = 'light' | 'dark';

export type TimeframeOption = 'Today' | '7 Days' | '30 Days';

export type RouteStatus = 'En Route' | 'On Schedule' | 'Delayed' | 'Completed' | 'Scheduled';

export type VehicleType = 'Class 8 Tractor' | 'Refrigerated Van' | 'Electric Box' | 'Flatbed Carrier';

export type VehicleCategory =
  | 'Heavy-duty trucks'
  | 'Cargo trucks'
  | 'Refrigerated trucks'
  | 'Delivery vans'
  | 'Pickup trucks'
  | 'SUVs'
  | 'Sedans'
  | 'Buses'
  | 'Tanker trucks';

export type ConditionHealth = 'Healthy' | 'Needs attention' | 'Critical';

export interface VehicleConditionMap {
  engine: ConditionHealth;
  tires: ConditionHealth;
  brakes: ConditionHealth;
  battery: ConditionHealth;
  transmission: ConditionHealth;
  cooling: ConditionHealth;
  suspension: ConditionHealth;
  /** Optional so older saved vehicles keep working; treated as Healthy when absent. */
  lights?: ConditionHealth;
}

export type HubCategory =
  | 'Main Depot'
  | 'Regional Depot'
  | 'Distribution Center'
  | 'Vehicle Parking Facility'
  | 'Charging Station Facility'
  | 'Service & Maintenance Center';

export interface HubNode {
  id: string;
  code: string;
  name: string;
  city: string;
  state: string;
  category: HubCategory;
  region: FleetRegion;
  x: number;
  y: number;
  dockDoors: number;
  activeDocks: number;
  throughputTons: number;
  turnaroundMinutes: number;
  utilizationPct: number;
  manager: string;
  /** WGS-84 coordinates (simulated demo positions near the real city). */
  lat?: number;
  lng?: number;
  parkingCapacity?: number;
  contactPhone?: string;
  operatingHours?: string;
  services?: string[];
  chargingPorts?: number;
}

export interface RouteStop {
  hubId: string;
  hubCode: string;
  city: string;
  eta: string;
  status: 'Departed' | 'In Transit' | 'Pending';
}

export interface FreightRoute {
  id: string;
  corridor: string;
  region: FleetRegion;
  originId: string;
  destinationId: string;
  waypointIds: string[];
  stops: RouteStop[];
  status: RouteStatus;
  progressPct: number;
  vehicleId: string;
  vehicleType: VehicleType;
  driverName: string;
  cargoCategory: string;
  distanceMiles: number;
  estimatedHours: number;
  etaTime: string;
  fuelCostUsd: number;
  tollCostUsd: number;
  loadFactorPct: number;
  mpg: number;
  onTimeProbability: number;
  delayReason?: string;
  dispatchId?: string;
  driverId?: string;
  /** Simulated route deviation against the assigned path (km). */
  deviationKm?: number;
  deviationNote?: string;
  departureAt?: string;
  completedAt?: string;
  /** Actual simulated distance once a trip completes (miles, canonical unit). */
  actualDistanceMiles?: number;
}

export interface CorridorMetric {
  corridor: string;
  region: FleetRegion;
  activeRoutes: number;
  onTimePct: number;
  avgSpeedMph: number;
  costPerMile: number;
  fuelEfficiencyMpg: number;
  congestionLevel: 'Low' | 'Moderate' | 'Elevated';
}

export interface DailyPerformancePoint {
  label: string;
  onTimeRate: number;
  fuelCostPerMile: number;
  baselineCostPerMile: number;
  completedShipments: number;
  fleetUtilizationPct: number;
}

export type VehicleOperationalStatus = 'In Transit' | 'Available' | 'Maintenance' | 'Charging';

export interface FleetVehicle {
  id: string;
  registrationNumber: string;
  vin: string;
  manufacturer: string;
  makeModel: string;
  year: number;
  category: VehicleCategory;
  vehicleType: VehicleType;
  fuelType: 'Diesel' | 'Electric' | 'Gasoline' | 'Petrol' | 'Hybrid' | 'LPG' | 'CNG';
  transmission: string;
  status: VehicleOperationalStatus;
  homeHubCode: string;
  currentRouteId: string | null;
  driverName: string | null;
  odometerMiles: number;
  lastMaintenanceDate: string;
  fuelOrBatteryPct: number;
  avgMpgOrMpge: number;
  idleTimePct: number;
  utilizationPct: number;
  harshEvents30d: number;
  nextServiceMiles: number;
  customImageUrl?: string;
  conditions: VehicleConditionMap;
  assignedDriversHistory: string[];
  driverId?: string | null;
  insuranceExpiry?: string;
  registrationExpiry?: string;
  lastFuelDate?: string;
  /** Payload capacity in kilograms (derived from category when absent). */
  capacityKg?: number;
  engineNumber?: string;
  purchaseDate?: string;
  purchasePriceUsd?: number;
  /** Administrative lifecycle; Inactive and Retired vehicles cannot be dispatched. */
  lifecycle?: VehicleLifecycle;
  lifecycleReason?: string;
  lifecycleAt?: string;
  inspections?: InspectionRecord[];
  deliveryHistory: Array<{ id: string; date: string; lane: string; status: string }>;
}

export type DriverDutyStatus = 'On Duty - Driving' | 'Available' | 'Off Duty' | 'Sleeper Berth';

export interface FleetDriver {
  id: string;
  name: string;
  licenseClass: string;
  homeHubCode: string;
  status: DriverDutyStatus;
  assignedVehicleId: string | null;
  activeRouteId: string | null;
  hosRemainingHours: number;
  safetyScore: number;
  onTimePct: number;
  milesDriven30d: number;
  phone: string;
  endorsements: string;
  licenseNumber?: string;
  licenseExpiry?: string;
  hireDate?: string;
  completedTrips?: number;
  completedDeliveries?: number;
}

export type DeliveryStatus =
  | 'Pending'
  | 'Assigned'
  | 'Picked Up'
  | 'In Transit'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Delayed'
  | 'At Risk'
  | 'Failed'
  | 'Returned'
  | 'Cancelled';

export interface CustomerDelivery {
  id: string;
  trackingNumber: string;
  customerName: string;
  routeId: string;
  originCity: string;
  destinationCity: string;
  cargoSummary: string;
  weightLbs: number;
  tempRequirement: string;
  slaWindow: string;
  status: DeliveryStatus;
  priority: 'Standard' | 'Priority' | 'Cold-Chain Critical';
  /** Empty string while the delivery is not yet part of a route. */
  dispatchId?: string;
  vehicleId?: string;
  driverId?: string;
  createdAt?: string;
  deliveredAt?: string;
  onTime?: boolean;
  distanceKm?: number;
  quantity?: number;
  failureReason?: string;
  contactPhone?: string;
  originHubId?: string;
  destinationHubId?: string;
}

export type MaintenanceCategory =
  | 'Engine Maintenance'
  | 'Tire Maintenance'
  | 'Brake System'
  | 'Transmission & Gearbox'
  | 'Electrical System'
  | 'Cooling System'
  | 'Suspension & Steering';

export type MaintenancePriority = 'Critical' | 'Scheduled' | 'Overdue' | 'Completed';

export interface MaintenanceOrder {
  id: string;
  vehicleId: string;
  vehicleModel: string;
  registrationNumber: string;
  category: MaintenanceCategory;
  serviceType: string;
  description: string;
  identifiedProblem: string;
  recommendedRepair: string;
  requiredParts: string[];
  hubCode: string;
  scheduledDate: string;
  nextServiceDate: string;
  completedDate?: string;
  odometerAtService: number;
  estimatedCostUsd: number;
  finalCostUsd?: number;
  priority: MaintenancePriority;
  technician: string;
  beforeImageUrl?: string;
  afterImageUrl?: string;
}

export type RepairStatus =
  | 'Reported'
  | 'Inspection'
  | 'Awaiting Parts'
  | 'Approved'
  | 'In Progress'
  | 'Completed'
  | 'Cancelled';

export interface RepairTicket {
  id: string;
  vehicleId: string;
  vehicleModel: string;
  component: MaintenanceCategory;
  problemDescription: string;
  priority: 'Critical' | 'High' | 'Medium' | 'Low';
  status: RepairStatus;
  technician: string;
  requiredParts: string[];
  estimatedCostUsd: number;
  finalCostUsd?: number;
  reportedDate: string;
  completedDate?: string;
  damagedImageUrl?: string;
  repairedImageUrl?: string;
}

export type EnergyFuelGrade =
  | 'Petrol'
  | 'Premium Petrol'
  | 'Diesel'
  | 'Ultra-Low Sulfur Diesel'
  | 'LPG'
  | 'CNG'
  | 'DC Fast Charge (kWh)'
  | 'Level 2 AC (kWh)';

export interface FuelTransaction {
  id: string;
  vehicleId: string;
  driverName: string;
  stationCity: string;
  fuelType: EnergyFuelGrade;
  volumeUnits: number;
  unitLabel: 'gal' | 'L' | 'kWh';
  litersQuantity?: number;
  unitPriceUsd?: number;
  totalCostUsd: number;
  efficiencyMpg: number;
  odometerMiles?: number;
  date?: string;
  paymentMethod?: 'Fleet Card' | 'Corporate Account' | 'Depot Account' | 'Mobile RFID';
  receiptImageUrl?: string;
  energyCategory?: 'Fuel' | 'Electricity' | 'Hybrid Fuel' | 'Hybrid Electric';
  timestamp: string;
  flaggedAnomaly?: boolean;
}

export type EvConnectorType = 'Type 1' | 'Type 2' | 'CCS' | 'CHAdeMO' | 'GB/T';

export type ChargerSpeedCategory =
  | 'Level 1 AC'
  | 'Level 2 AC'
  | 'DC Fast Charging'
  | 'High-Power DC Charging';

export type ChargingSessionStatus =
  | 'Available'
  | 'Connected'
  | 'Charging'
  | 'Completed'
  | 'Interrupted'
  | 'Fault Detected';

export interface EvChargingSession {
  id: string;
  vehicleId: string;
  registrationNumber: string;
  vehicleModel: string;
  driverName: string;
  stationId: string;
  stationName: string;
  connectorType: EvConnectorType;
  batteryBeforePct: number;
  currentBatteryPct: number;
  targetBatteryPct: number;
  energyDeliveredKwh: number;
  maxRateKw: number;
  startTime: string;
  estimatedCompletionTime: string;
  chargingCostUsd: number;
  status: ChargingSessionStatus;
  isSimulated: true;
}

export interface EvChargingStation {
  id: string;
  name: string;
  location: string;
  hubCode: string;
  totalPorts: number;
  availablePorts: number;
  occupiedPorts: number;
  chargingSpeedKw: number;
  speedCategory: ChargerSpeedCategory;
  connectorTypes: EvConnectorType[];
  operationalStatus: 'Operational' | 'High Demand' | 'Maintenance' | 'Offline';
  imageUrl: string;
  recentSessionCount: number;
}

export interface EvBatteryMonitorRecord {
  vehicleId: string;
  capacityKwh: number;
  currentPct: number;
  estimatedRangeMiles: number;
  batteryHealthPct: number;
  healthLabel: 'Optimal' | 'Good' | 'Monitor';
  chargingStatus: ChargingSessionStatus;
  lastChargingSession: string;
  avgConsumptionKwhPer100Mi: number;
  history: Array<{ label: string; kwhAdded: number; kwhConsumed: number }>;
  isSimulated: true;
}

export interface HybridVehicleEnergyRecord {
  vehicleId: string;
  fuelConsumptionLiters: number;
  electricityConsumptionKwh: number;
  batteryPct: number;
  electricDrivingRangeMiles: number;
  fuelEfficiencyMpg: number;
  fuelExpenseUsd: number;
  electricExpenseUsd: number;
}

export type EnergyAlertCategory =
  | 'Low Fuel'
  | 'Unusual Consumption'
  | 'Efficiency Decline'
  | 'Low EV Battery'
  | 'Session Interrupted'
  | 'Station Fault'
  | 'High Charging Cost';

export interface EnergyManagementAlert {
  id: string;
  severity: 'Critical' | 'Warning' | 'Info';
  category: EnergyAlertCategory;
  assetId: string;
  title: string;
  description: string;
  timestamp: string;
  acknowledged: boolean;
}

export interface CostCategoryBudget {
  category: string;
  monthlyBudgetUsd: number;
  actualSpendUsd: number;
  costPerMileUsd: number;
  variancePct: number;
}

export interface FleetActivityItem {
  id: string;
  timestamp: string;
  category: 'Dispatch' | 'Maintenance' | 'Alert' | 'Delivery' | 'Fuel' | 'Fleet' | 'Hub' | 'Route';
  title: string;
  detail: string;
}

export interface AppNotification {
  id: string;
  category:
    | 'Delay Alerts'
    | 'Maintenance'
    | 'Hub Capacity'
    | 'Fuel & Billing'
    | 'Dispatch'
    | 'Fleet';
  severity: 'High' | 'Medium' | 'Info';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  targetSection: NavSection;
  /** ISO timestamp used for ordering newly generated notifications. */
  at?: string;
}

export interface OrganizationSettingsState {
  companyName: string;
  dotNumber: string;
  mcNumber: string;
  hqLocation: string;
  onTimeTargetPct: number;
  maxDockTurnaroundMins: number;
  fuelPriceThresholdUsd: number;
  autoRerouteEnabled: boolean;
}

export interface UserProfileState {
  fullName: string;
  roleTitle: string;
  email: string;
  phone: string;
  shiftWindow: string;
  primaryRegion: string;
  emailDigestEnabled: boolean;
  desktopAlertsEnabled: boolean;
}

export interface GeneralSettingsState {
  distanceUnit: 'miles' | 'kilometers';
  currency: 'USD' | 'ETB' | 'EUR';
  defaultTimeframe: TimeframeOption;
  mapShowWeatherByDefault: boolean;
  mapShowCorridorsByDefault: boolean;
  compactTables: boolean;
}

/* ------------------------------------------------------------------ */
/* Dispatch, hub operations and store-level shared types               */
/* ------------------------------------------------------------------ */

export type DispatchStatus =
  | 'Pending'
  | 'Approved'
  | 'In Progress'
  | 'Paused'
  | 'Delayed'
  | 'Completed'
  | 'Cancelled';

export type DispatchPriority = 'Standard' | 'High' | 'Urgent';

export interface Dispatch {
  id: string;
  reference: string;
  routeId: string;
  deliveryIds: string[];
  vehicleId: string;
  driverId: string;
  originHubId: string;
  destinationHubId: string;
  priority: DispatchPriority;
  status: DispatchStatus;
  scheduledDeparture: string; // ISO
  expectedArrival: string; // ISO
  startedAt?: string;
  completedAt?: string;
  plannedDistanceKm: number;
  actualDistanceKm?: number;
  actualDurationHours?: number;
  instructions?: string;
  notes?: string;
  delayReason?: string;
  createdAt: string;
}

export interface HubVisit {
  id: string;
  hubId: string;
  vehicleId: string;
  driverId?: string | null;
  arrival: string; // ISO
  departure?: string; // ISO
  parkingSlot: string;
  reason: string;
  notes?: string;
}

/** Daily fleet snapshot used for previous-period comparisons (simulated history). */
export interface FleetSnapshot {
  date: string;
  activeVehicles: number;
  availableVehicles: number;
  maintenanceVehicles: number;
  activeDrivers: number;
  availableDrivers: number;
  utilizationPct: number;
}

export interface ActivityRecord extends FleetActivityItem {
  at: string; // ISO
  entityId?: string;
}

/* ---------- Live tracking (Update 2) ---------- */
export type GeofenceCategory = 'Depot' | 'Customer area' | 'Service zone' | 'Restricted zone' | 'High-risk area';

/** Circular operational zone. Boundaries are circles only in this demo. */
export interface Geofence {
  id: string;
  name: string;
  category: GeofenceCategory;
  lat: number;
  lng: number;
  radiusKm: number;
  active: boolean;
  alertOnEntry: boolean;
  alertOnExit: boolean;
  hubId?: string;
  notes?: string;
  createdAt: string;
}

/** Demonstration SOS state; no real emergency service is contacted. */
export interface SosDemo {
  id: string;
  vehicleId: string;
  driverId?: string | null;
  at: string;
  status: 'Active' | 'Resolved';
  resolvedAt?: string;
}

/* ---------- Vehicle lifecycle & inspections (Update 3) ---------- */
export type VehicleLifecycle = 'Active' | 'Inactive' | 'Retired';

export interface InspectionRecord {
  id: string;
  date: string;
  inspector: string;
  result: 'Passed' | 'Passed with notes' | 'Failed';
  odometerKm: number;
  notes?: string;
}

/* ---------- Documents & compliance (Update 3) ---------- */
export type DocumentCategory =
  | 'Vehicle registration'
  | 'Insurance'
  | 'Inspection certificate'
  | 'Maintenance certificate'
  | 'Driving license'
  | 'Medical fitness'
  | 'Training certificate'
  | 'Operational permit'
  | 'Service agreement'
  | 'Purchase document'
  | 'Other';

export type DocumentStatus = 'Valid' | 'Expiring Soon' | 'Expired' | 'Pending Verification';

export interface DocumentHistoryEntry {
  at: string;
  action: 'Created' | 'Uploaded' | 'Replaced' | 'Verified' | 'Verification removed' | 'Expiry changed' | 'Details edited' | 'Reminder sent';
  by: string;
  note?: string;
}

export interface DocumentFile {
  name: string;
  mime: string;
  sizeKb: number;
  /** Data URL kept in memory; may be dropped from persisted state if storage is full. */
  dataUrl?: string;
}

export interface ComplianceDocument {
  id: string;
  name: string;
  category: DocumentCategory;
  vehicleId?: string;
  driverId?: string;
  /** Branch / hub the document belongs to when it is organisational. */
  hubId?: string;
  issueDate: string;
  expiryDate?: string;
  issuingAuthority: string;
  notes?: string;
  /** Manual flag set by a user in this demo; not an authority check. */
  verified: boolean;
  verifiedBy?: string;
  verifiedAt?: string;
  /** Seeded illustrative record rather than a file uploaded by a user. */
  isDemo: boolean;
  file?: DocumentFile;
  history: DocumentHistoryEntry[];
  createdAt: string;
}

export interface DocumentSettings {
  /** Documents expiring within this many days show as "Expiring Soon". */
  reminderDays: number;
  includeInAlerts: boolean;
}
