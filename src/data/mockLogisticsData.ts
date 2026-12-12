/**
 * Central demo data entry point.
 *
 * The heavy lifting lives in ./seed (deterministic, Ethiopian-context generators).
 * This module keeps the original export names so existing modules keep working,
 * and holds the static reference data that is not generated.
 */
import {
  CostCategoryBudget,
  DailyPerformancePoint,
  GeneralSettingsState,
  OrganizationSettingsState,
  TimeframeOption,
  UserProfileState,
} from '../types/routeiq';
import { buildSeed } from './seed';

const SEED = buildSeed(new Date());

export const HUB_NODES = SEED.hubs;
export const INITIAL_ROUTES = SEED.routes;
export const CORRIDOR_METRICS = SEED.corridorMetrics;
export const INITIAL_VEHICLES = SEED.vehicles;
export const INITIAL_DRIVERS = SEED.drivers;
export const INITIAL_DELIVERIES = SEED.deliveries;
export const INITIAL_DISPATCHES = SEED.dispatches;
export const INITIAL_MAINTENANCE = SEED.maintenanceOrders;
export const INITIAL_REPAIR_TICKETS = SEED.repairTickets;
export const INITIAL_FUEL_TRANSACTIONS = SEED.fuelTransactions;
export const INITIAL_EV_STATIONS = SEED.evStations;
export const INITIAL_EV_SESSIONS = SEED.evSessions;
export const INITIAL_EV_BATTERIES = SEED.evBatteries;
export const INITIAL_HYBRID_ENERGY = SEED.hybridEnergy;
export const INITIAL_ENERGY_ALERTS = SEED.energyAlerts;
export const INITIAL_NOTIFICATIONS = SEED.notifications;
export const RECENT_ACTIVITIES = SEED.activities;

/* Reference data below is static and will be derived from live state in later updates. */

export const PERFORMANCE_SERIES: Record<TimeframeOption, DailyPerformancePoint[]> = {
  Today: [
    { label: '02:00', onTimeRate: 97.2, fuelCostPerMile: 0.88, baselineCostPerMile: 1.04, completedShipments: 18, fleetUtilizationPct: 76 },
    { label: '05:00', onTimeRate: 96.8, fuelCostPerMile: 0.85, baselineCostPerMile: 1.04, completedShipments: 32, fleetUtilizationPct: 84 },
    { label: '08:00', onTimeRate: 94.5, fuelCostPerMile: 0.91, baselineCostPerMile: 1.05, completedShipments: 54, fleetUtilizationPct: 92 },
    { label: '11:00', onTimeRate: 95.1, fuelCostPerMile: 0.89, baselineCostPerMile: 1.05, completedShipments: 71, fleetUtilizationPct: 94 },
    { label: '14:00', onTimeRate: 95.8, fuelCostPerMile: 0.83, baselineCostPerMile: 1.03, completedShipments: 92, fleetUtilizationPct: 91 },
    { label: '17:00', onTimeRate: 94.9, fuelCostPerMile: 0.86, baselineCostPerMile: 1.04, completedShipments: 118, fleetUtilizationPct: 89 },
    { label: '20:00', onTimeRate: 96.2, fuelCostPerMile: 0.81, baselineCostPerMile: 1.02, completedShipments: 136, fleetUtilizationPct: 82 },
  ],
  '7 Days': [
    { label: 'Mon', onTimeRate: 94.8, fuelCostPerMile: 0.92, baselineCostPerMile: 1.08, completedShipments: 214, fleetUtilizationPct: 86 },
    { label: 'Tue', onTimeRate: 95.6, fuelCostPerMile: 0.88, baselineCostPerMile: 1.07, completedShipments: 238, fleetUtilizationPct: 89 },
    { label: 'Wed', onTimeRate: 96.1, fuelCostPerMile: 0.84, baselineCostPerMile: 1.06, completedShipments: 251, fleetUtilizationPct: 91 },
    { label: 'Thu', onTimeRate: 94.9, fuelCostPerMile: 0.87, baselineCostPerMile: 1.06, completedShipments: 244, fleetUtilizationPct: 90 },
    { label: 'Fri', onTimeRate: 95.4, fuelCostPerMile: 0.85, baselineCostPerMile: 1.05, completedShipments: 268, fleetUtilizationPct: 93 },
    { label: 'Sat', onTimeRate: 97.3, fuelCostPerMile: 0.79, baselineCostPerMile: 1.02, completedShipments: 189, fleetUtilizationPct: 79 },
    { label: 'Sun', onTimeRate: 97.8, fuelCostPerMile: 0.76, baselineCostPerMile: 1.01, completedShipments: 162, fleetUtilizationPct: 74 },
  ],
  '30 Days': [
    { label: 'Wk 1', onTimeRate: 93.4, fuelCostPerMile: 0.98, baselineCostPerMile: 1.11, completedShipments: 1410, fleetUtilizationPct: 84 },
    { label: 'Wk 2', onTimeRate: 94.2, fuelCostPerMile: 0.94, baselineCostPerMile: 1.09, completedShipments: 1485, fleetUtilizationPct: 87 },
    { label: 'Wk 3', onTimeRate: 95.1, fuelCostPerMile: 0.89, baselineCostPerMile: 1.08, completedShipments: 1540, fleetUtilizationPct: 89 },
    { label: 'Wk 4', onTimeRate: 96.0, fuelCostPerMile: 0.84, baselineCostPerMile: 1.06, completedShipments: 1612, fleetUtilizationPct: 91 },
    { label: 'Wk 5', onTimeRate: 96.4, fuelCostPerMile: 0.81, baselineCostPerMile: 1.05, completedShipments: 1648, fleetUtilizationPct: 92 },
  ],
};

export const COST_BUDGETS: CostCategoryBudget[] = [
  { category: 'Diesel & EV Energy', monthlyBudgetUsd: 68000, actualSpendUsd: 63400, costPerMileUsd: 0.31, variancePct: -6.8 },
  { category: 'Driver Wages & Per Diem', monthlyBudgetUsd: 41000, actualSpendUsd: 40100, costPerMileUsd: 0.2, variancePct: -2.2 },
  { category: 'Preventive Maintenance & Tires', monthlyBudgetUsd: 19000, actualSpendUsd: 20400, costPerMileUsd: 0.1, variancePct: 7.4 },
  { category: 'Road Tolls & Permits', monthlyBudgetUsd: 4800, actualSpendUsd: 4300, costPerMileUsd: 0.02, variancePct: -10.4 },
  { category: 'Hub Cross-Docking & Storage', monthlyBudgetUsd: 15500, actualSpendUsd: 14900, costPerMileUsd: 0.07, variancePct: -3.9 },
];

export const DEFAULT_ORG_SETTINGS: OrganizationSettingsState = {
  companyName: 'RouteIQ Logistics PLC',
  dotNumber: 'TIN 0043821907',
  mcNumber: 'TL/AA/01/0482913',
  hqLocation: 'Addis Ababa, Ethiopia',
  onTimeTargetPct: 95.0,
  maxDockTurnaroundMins: 45,
  fuelPriceThresholdUsd: 0.78,
  autoRerouteEnabled: true,
};

export const DEFAULT_USER_PROFILE: UserProfileState = {
  fullName: 'Hanna Tesfaye',
  roleTitle: 'Fleet Operations Director',
  email: 'hanna.tesfaye@routeiq-demo.et',
  phone: '+251 911 000 101',
  shiftWindow: 'Central Command · 06:00 – 18:00 EAT',
  primaryRegion: 'All Ethiopia',
  emailDigestEnabled: true,
  desktopAlertsEnabled: true,
};

export const DEFAULT_GENERAL_SETTINGS: GeneralSettingsState = {
  distanceUnit: 'miles',
  currency: 'USD',
  defaultTimeframe: '7 Days',
  mapShowWeatherByDefault: true,
  mapShowCorridorsByDefault: true,
  compactTables: false,
};
