import React, { useEffect, useMemo, useState } from 'react';
import { Clock, Fuel, Route, Truck } from 'lucide-react';
import {
  CostAndEfficiencyChart,
  CorridorComparisonPanel,
  FleetCompositionPanel,
} from './components/AnalyticsCharts';
import { DesktopShell } from './components/DesktopShell';
import { DispatchTable } from './components/DispatchTable';
import { HubsDirectoryView } from './components/HubsDirectoryView';
import { RouteInspectorPanel } from './components/RouteInspectorPanel';
import { RouteMapCanvas } from './components/RouteMapCanvas';
import { RoutePlannerView } from './components/RoutePlannerView';
import { CommandOverviewView } from './components/modules/CommandOverviewView';
import { HomeView } from './components/modules/HomeView';
import { VehiclePerformanceView } from './components/modules/FleetModules';
import { FuelEnergyView } from './components/modules/FuelEnergyView';
import { MaintenanceCenterView } from './components/modules/MaintenanceCenterView';
import {
  AiIntelligenceView,
  CostManagementView,
} from './components/modules/IntelligenceModules';
import {
  DeliveryManagementView,
  DriverManagementView,
} from './components/modules/OperationsModules';
import { VehicleCatalogView } from './components/modules/VehicleCatalogView';
import {
  GeneralSettingsView,
  NotificationsView,
  OrganizationSettingsView,
  UserProfileView,
} from './components/modules/SystemModules';
import {
  CORRIDOR_METRICS,
  COST_BUDGETS,
  DEFAULT_GENERAL_SETTINGS,
  DEFAULT_ORG_SETTINGS,
  DEFAULT_USER_PROFILE,
  HUB_NODES,
  INITIAL_DELIVERIES,
  INITIAL_DRIVERS,
  INITIAL_FUEL_TRANSACTIONS,
  INITIAL_MAINTENANCE,
  INITIAL_NOTIFICATIONS,
  INITIAL_REPAIR_TICKETS,
  INITIAL_ROUTES,
  INITIAL_VEHICLES,
  PERFORMANCE_SERIES,
  RECENT_ACTIVITIES,
} from './data/mockLogisticsData';
import {
  AppNotification,
  CustomerDelivery,
  DeliveryStatus,
  DriverDutyStatus,
  FleetDriver,
  FleetVehicle,
  FreightRoute,
  FuelTransaction,
  GeneralSettingsState,
  MaintenanceCategory,
  MaintenanceOrder,
  NavSection,
  OrganizationSettingsState,
  RepairTicket,
  RouteStatus,
  ThemeMode,
  TimeframeOption,
  UserProfileState,
  VehicleCategory,
  VehicleConditionMap,
  VehicleOperationalStatus,
} from './types/routeiq';

const STORAGE_ROUTES_KEY = 'routeiq_routes_v2';
const STORAGE_THEME_KEY = 'routeiq_theme_v2';

const MAINT_TO_CONDITION: Record<MaintenanceCategory, keyof VehicleConditionMap> = {
  'Engine Maintenance': 'engine',
  'Tire Maintenance': 'tires',
  'Brake System': 'brakes',
  'Transmission & Gearbox': 'transmission',
  'Electrical System': 'battery',
  'Cooling System': 'cooling',
  'Suspension & Steering': 'suspension',
};

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [timeframe, setTimeframe] = useState<TimeframeOption>('7 Days');
  const [selectedRegion, setSelectedRegion] = useState<
    'All' | 'West' | 'Midwest' | 'South' | 'Northeast'
  >('All');

  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_THEME_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // Ignore storage errors
    }
    return 'dark';
  });

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [activeSection]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(STORAGE_THEME_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const [routes, setRoutes] = useState<FreightRoute[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_ROUTES_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Fallback
    }
    return INITIAL_ROUTES;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ROUTES_KEY, JSON.stringify(routes));
    } catch {
      // Ignore storage errors
    }
  }, [routes]);

  const [vehicles, setVehicles] = useState<FleetVehicle[]>(INITIAL_VEHICLES);
  const [drivers, setDrivers] = useState<FleetDriver[]>(INITIAL_DRIVERS);
  const [deliveries, setDeliveries] = useState<CustomerDelivery[]>(INITIAL_DELIVERIES);
  const [maintenanceOrders, setMaintenanceOrders] =
    useState<MaintenanceOrder[]>(INITIAL_MAINTENANCE);
  const [repairTickets, setRepairTickets] = useState<RepairTicket[]>(
    INITIAL_REPAIR_TICKETS
  );
  const [fuelTransactions, setFuelTransactions] = useState<FuelTransaction[]>(
    INITIAL_FUEL_TRANSACTIONS
  );
  const [notifications, setNotifications] =
    useState<AppNotification[]>(INITIAL_NOTIFICATIONS);
  const [orgSettings, setOrgSettings] =
    useState<OrganizationSettingsState>(DEFAULT_ORG_SETTINGS);
  const [userProfile, setUserProfile] =
    useState<UserProfileState>(DEFAULT_USER_PROFILE);
  const [generalSettings, setGeneralSettings] = useState<GeneralSettingsState>(
    DEFAULT_GENERAL_SETTINGS
  );

  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(
    INITIAL_ROUTES[0]?.id ?? null
  );
  const [selectedHubId, setSelectedHubId] = useState<string | null>(null);
  const [homeTargetVehicleId, setHomeTargetVehicleId] = useState<string | null>(null);
  const [homeTargetCategory, setHomeTargetCategory] = useState<'All' | VehicleCategory | undefined>(
    undefined
  );

  const filteredRoutes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return routes.filter((r) => {
      if (selectedRegion !== 'All' && r.region !== selectedRegion) return false;
      if (!q) return true;
      return (
        r.id.toLowerCase().includes(q) ||
        r.corridor.toLowerCase().includes(q) ||
        r.vehicleId.toLowerCase().includes(q) ||
        r.driverName.toLowerCase().includes(q) ||
        r.cargoCategory.toLowerCase().includes(q) ||
        r.stops.some(
          (s) =>
            s.city.toLowerCase().includes(q) || s.hubCode.toLowerCase().includes(q)
        )
      );
    });
  }, [routes, selectedRegion, searchQuery]);

  const filteredHubs = useMemo(() => {
    if (selectedRegion === 'All') return HUB_NODES;
    return HUB_NODES.filter((h) => h.region === selectedRegion);
  }, [selectedRegion]);

  const filteredCorridors = useMemo(() => {
    if (selectedRegion === 'All') return CORRIDOR_METRICS;
    return CORRIDOR_METRICS.filter((c) => c.region === selectedRegion);
  }, [selectedRegion]);

  const selectedRoute = useMemo(() => {
    const match = filteredRoutes.find((r) => r.id === selectedRouteId);
    return match || filteredRoutes[0] || null;
  }, [filteredRoutes, selectedRouteId]);

  const handleUpdateRouteStatus = (routeId: string, newStatus: RouteStatus) => {
    setRoutes((prev) =>
      prev.map((r) => {
        if (r.id !== routeId) return r;
        const nextProgress =
          newStatus === 'Completed'
            ? 100
            : newStatus === 'En Route' && r.progressPct === 0
              ? 14
              : r.progressPct;
        return {
          ...r,
          status: newStatus,
          progressPct: nextProgress,
          delayReason: newStatus === 'On Schedule' ? undefined : r.delayReason,
        };
      })
    );
  };

  const handleCreateRoute = (newRoute: FreightRoute) => {
    setRoutes((prev) => [newRoute, ...prev]);
    setSelectedRouteId(newRoute.id);
  };

  const handleSelectHubFromDirectory = (hubId: string) => {
    setSelectedHubId(hubId);
    setActiveSection('live-tracking');
  };

  const handleJumpToRoute = (routeId: string) => {
    setSelectedRouteId(routeId);
    setActiveSection('live-tracking');
  };

  const handleExploreVehicleFromHome = (vehicleId: string, category?: VehicleCategory) => {
    setHomeTargetVehicleId(vehicleId);
    setHomeTargetCategory(category);
    setActiveSection('vehicles');
  };

  const handleUpdateVehicleStatus = (id: string, status: VehicleOperationalStatus) => {
    setVehicles((prev) => prev.map((v) => (v.id === id ? { ...v, status } : v)));
  };

  const handleAddVehicle = (vehicle: FleetVehicle) => {
    setVehicles((prev) => [vehicle, ...prev]);
  };

  const handleUpdateVehicle = (updated: FleetVehicle) => {
    setVehicles((prev) => prev.map((v) => (v.id === updated.id ? updated : v)));
  };

  const handleUpdateDriverStatus = (id: string, status: DriverDutyStatus) => {
    setDrivers((prev) => prev.map((d) => (d.id === id ? { ...d, status } : d)));
  };

  const handleUpdateDeliveryStatus = (id: string, status: DeliveryStatus) => {
    setDeliveries((prev) => prev.map((d) => (d.id === id ? { ...d, status } : d)));
  };

  const handleCompleteMaintenance = (
    id: string,
    payload: {
      finalCostUsd: number;
      completedDate: string;
      beforeImageUrl?: string;
      afterImageUrl?: string;
      markSystemHealthy: boolean;
    }
  ) => {
    const targetOrder = maintenanceOrders.find((m) => m.id === id);
    setMaintenanceOrders((prev) =>
      prev.map((m) =>
        m.id === id
          ? {
              ...m,
              priority: 'Completed',
              finalCostUsd: payload.finalCostUsd,
              completedDate: payload.completedDate,
              beforeImageUrl: payload.beforeImageUrl ?? m.beforeImageUrl,
              afterImageUrl: payload.afterImageUrl ?? m.afterImageUrl,
            }
          : m
      )
    );
    if (targetOrder && payload.markSystemHealthy) {
      const condKey = MAINT_TO_CONDITION[targetOrder.category];
      setVehicles((prev) =>
        prev.map((v) =>
          v.id === targetOrder.vehicleId
            ? {
                ...v,
                lastMaintenanceDate: payload.completedDate,
                conditions: { ...v.conditions, [condKey]: 'Healthy' },
              }
            : v
        )
      );
    }
  };

  const handleAddMaintenance = (order: MaintenanceOrder) => {
    setMaintenanceOrders((prev) => [order, ...prev]);
  };

  const handleCreateRepairTicket = (ticket: RepairTicket) => {
    setRepairTickets((prev) => [ticket, ...prev]);
  };

  const handleUpdateRepairTicket = (
    updatedTicket: RepairTicket,
    markSystemHealthy?: boolean
  ) => {
    setRepairTickets((prev) =>
      prev.map((t) => (t.id === updatedTicket.id ? updatedTicket : t))
    );
    if (markSystemHealthy) {
      const condKey = MAINT_TO_CONDITION[updatedTicket.component];
      setVehicles((prev) =>
        prev.map((v) =>
          v.id === updatedTicket.vehicleId
            ? {
                ...v,
                conditions: { ...v.conditions, [condKey]: 'Healthy' },
              }
            : v
        )
      );
    }
  };

  const handleAddFuelTx = (tx: FuelTransaction) => {
    setFuelTransactions((prev) => [tx, ...prev]);
  };

  const handleUpdateFuelTx = (updated: FuelTransaction) => {
    setFuelTransactions((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
  };

  const handleDeleteFuelTx = (id: string) => {
    setFuelTransactions((prev) => prev.filter((t) => t.id !== id));
  };

  const handlePushNotification = (notif: AppNotification) => {
    setNotifications((prev) => [notif, ...prev]);
  };

  const handleMarkNotificationRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const handleMarkAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const performanceData = PERFORMANCE_SERIES[timeframe];
  const unreadNotificationCount = notifications.filter((n) => !n.read).length;

  return (
    <DesktopShell
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      timeframe={timeframe}
      onTimeframeChange={setTimeframe}
      selectedRegion={selectedRegion}
      onSelectRegion={setSelectedRegion}
      theme={theme}
      onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
      unreadNotificationCount={unreadNotificationCount}
      userName={userProfile.fullName}
      userRole={userProfile.roleTitle}
    >
      {/* 0. HOME */}
      {activeSection === 'home' && (
        <HomeView
          vehicles={vehicles}
          routes={routes}
          deliveries={deliveries}
          maintenanceOrders={maintenanceOrders}
          performanceData={performanceData}
          onNavigate={(section) => {
            if (section === 'vehicles') {
              setHomeTargetVehicleId(null);
              setHomeTargetCategory('All');
            }
            setActiveSection(section);
          }}
          onExploreVehicle={handleExploreVehicleFromHome}
        />
      )}

      {/* 1. COMMAND OVERVIEW */}
      {activeSection === 'overview' && (
        <CommandOverviewView
          routes={filteredRoutes}
          hubs={HUB_NODES}
          vehicles={vehicles}
          drivers={drivers}
          deliveries={deliveries}
          maintenanceOrders={maintenanceOrders}
          activities={RECENT_ACTIVITIES}
          performanceData={performanceData}
          timeframe={timeframe}
          selectedRoute={selectedRoute}
          selectedHubId={selectedHubId}
          onSelectRoute={setSelectedRouteId}
          onSelectHub={setSelectedHubId}
          onUpdateRouteStatus={handleUpdateRouteStatus}
          onNavigate={setActiveSection}
        />
      )}

      {/* 2. LIVE TRACKING */}
      {activeSection === 'live-tracking' && (
        <div className="space-y-6">
          <div className="grid grid-cols-12 gap-6 items-stretch">
            <div className="col-span-9">
              <RouteMapCanvas
                hubs={HUB_NODES}
                routes={filteredRoutes}
                selectedRouteId={selectedRoute?.id ?? null}
                onSelectRoute={setSelectedRouteId}
                selectedHubId={selectedHubId}
                onSelectHub={setSelectedHubId}
                heightClass="h-[600px]"
              />
            </div>
            <div className="col-span-3">
              <RouteInspectorPanel
                route={selectedRoute}
                onUpdateStatus={handleUpdateRouteStatus}
              />
            </div>
          </div>

          <div className="grid grid-cols-12 gap-6">
            <div className="col-span-5 rq-card rounded-xl p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Live Corridor Queue
                </h3>
                <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                  {filteredRoutes.length} routes
                </span>
              </div>
              <div className="divide-y divide-slate-200/70 dark:divide-slate-700/60 max-h-[320px] overflow-y-auto pr-1">
                {filteredRoutes.map((r) => {
                  const active = r.id === selectedRoute?.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setSelectedRouteId(r.id)}
                      className={`w-full py-2.5 px-3 text-left flex items-center justify-between rounded-lg transition-colors ${
                        active
                          ? 'bg-blue-500/15 border border-blue-500/30'
                          : 'hover:bg-slate-100/70 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div>
                        <p className="text-xs font-semibold text-slate-900 dark:text-white">
                          <span className="font-mono">{r.id}</span> · {r.corridor}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {r.stops[0]?.hubCode} → {r.stops[r.stops.length - 1]?.hubCode} ·{' '}
                          {r.vehicleId}
                        </p>
                      </div>
                      <div className="text-right">
                        <span
                          className={`text-xs font-semibold block ${
                            r.status === 'Delayed'
                              ? 'text-rose-600 dark:text-rose-400'
                              : r.status === 'On Schedule'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-blue-600 dark:text-blue-400'
                          }`}
                        >
                          {r.status}
                        </span>
                        <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                          {r.progressPct}%
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="col-span-7">
              <CorridorComparisonPanel corridors={filteredCorridors} />
            </div>
          </div>
        </div>
      )}

      {/* 3. VEHICLE MANAGEMENT */}
      {activeSection === 'vehicles' && (
        <VehicleCatalogView
          vehicles={vehicles}
          drivers={drivers}
          maintenanceOrders={maintenanceOrders}
          fuelTransactions={fuelTransactions}
          repairTickets={repairTickets}
          searchQuery={searchQuery}
          initialVehicleId={homeTargetVehicleId}
          initialCategoryFilter={homeTargetCategory}
          onConsumeInitialSelection={() => {
            setHomeTargetVehicleId(null);
            setHomeTargetCategory(undefined);
          }}
          onUpdateVehicleStatus={handleUpdateVehicleStatus}
          onAddVehicle={handleAddVehicle}
          onUpdateVehicle={handleUpdateVehicle}
          onScheduleMaintenance={handleAddMaintenance}
          onAddFuelTx={handleAddFuelTx}
        />
      )}

      {/* 4. DRIVER MANAGEMENT */}
      {activeSection === 'drivers' && (
        <DriverManagementView
          drivers={drivers}
          searchQuery={searchQuery}
          onUpdateDriverStatus={handleUpdateDriverStatus}
        />
      )}

      {/* 5. DELIVERY MANAGEMENT */}
      {activeSection === 'deliveries' && (
        <DeliveryManagementView
          deliveries={deliveries}
          searchQuery={searchQuery}
          onUpdateDeliveryStatus={handleUpdateDeliveryStatus}
          onJumpToRoute={handleJumpToRoute}
        />
      )}

      {/* 6. DISPATCH MANAGEMENT */}
      {activeSection === 'dispatch' && (
        <div className="grid grid-cols-12 gap-6 items-start">
          <div className="col-span-8">
            <DispatchTable
              routes={filteredRoutes}
              selectedRouteId={selectedRoute?.id ?? null}
              onSelectRoute={setSelectedRouteId}
              onUpdateStatus={handleUpdateRouteStatus}
            />
          </div>
          <div className="col-span-4">
            <RouteInspectorPanel
              route={selectedRoute}
              onUpdateStatus={handleUpdateRouteStatus}
              onFocusNetworkView={() => setActiveSection('live-tracking')}
            />
          </div>
        </div>
      )}

      {/* 7. ROUTE PLANNING */}
      {activeSection === 'route-planning' && (
        <RoutePlannerView
          hubs={HUB_NODES}
          existingRoutes={routes}
          onCreateRoute={handleCreateRoute}
        />
      )}

      {/* 8. MAINTENANCE MANAGEMENT */}
      {activeSection === 'maintenance' && (
        <MaintenanceCenterView
          orders={maintenanceOrders}
          vehicles={vehicles}
          repairTickets={repairTickets}
          onCompleteOrder={handleCompleteMaintenance}
          onAddOrder={handleAddMaintenance}
          onCreateRepairTicket={handleCreateRepairTicket}
          onUpdateRepairTicket={handleUpdateRepairTicket}
        />
      )}

      {/* 9. FUEL & ENERGY MANAGEMENT */}
      {activeSection === 'fuel' && (
        <FuelEnergyView
          transactions={fuelTransactions}
          vehicles={vehicles}
          onAddTransaction={handleAddFuelTx}
          onUpdateTransaction={handleUpdateFuelTx}
          onDeleteTransaction={handleDeleteFuelTx}
          onPushNotification={handlePushNotification}
        />
      )}

      {/* 10. VEHICLE PERFORMANCE */}
      {activeSection === 'vehicle-performance' && (
        <VehiclePerformanceView vehicles={vehicles} />
      )}

      {/* 11. HUBS & DEPOTS */}
      {activeSection === 'hubs' && (
        <HubsDirectoryView
          hubs={filteredHubs}
          routes={routes}
          onSelectHubOnMap={handleSelectHubFromDirectory}
        />
      )}

      {/* 12. ANALYTICS & REPORTS */}
      {activeSection === 'analytics' && (
        <div className="space-y-6">
          <div className="grid grid-cols-4 gap-5">
            <div className="rq-kpi-blue rounded-xl p-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Total Corridor Mileage
                </span>
                <div className="p-2 rounded-lg bg-blue-500/15">
                  <Route className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                </div>
              </div>
              <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
                {filteredRoutes
                  .reduce((acc, r) => acc + r.distanceMiles, 0)
                  .toLocaleString()}{' '}
                mi
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Across {filteredCorridors.length} monitored highway lanes
              </p>
            </div>

            <div className="rq-kpi-amber rounded-xl p-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Fuel &amp; Toll Spend
                </span>
                <div className="p-2 rounded-lg bg-amber-500/15">
                  <Fuel className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                </div>
              </div>
              <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
                $
                {filteredRoutes
                  .reduce((s, r) => s + r.fuelCostUsd + r.tollCostUsd, 0)
                  .toLocaleString()}
              </p>
              <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">
                8.4% below static routing benchmark
              </p>
            </div>

            <div className="rq-kpi-purple rounded-xl p-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Avg. Transit Duration
                </span>
                <div className="p-2 rounded-lg bg-purple-500/15">
                  <Clock className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                </div>
              </div>
              <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
                {(
                  filteredRoutes.reduce((s, r) => s + r.estimatedHours, 0) /
                  Math.max(1, filteredRoutes.length)
                ).toFixed(1)}{' '}
                hrs
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Mean door-to-door corridor leg
              </p>
            </div>

            <div className="rq-kpi-emerald rounded-xl p-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Active Fleet Units
                </span>
                <div className="p-2 rounded-lg bg-emerald-500/15">
                  <Truck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                </div>
              </div>
              <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
                {filteredRoutes.length} units
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {filteredHubs.length} regional terminals connected
              </p>
            </div>
          </div>

          <CostAndEfficiencyChart data={performanceData} timeframe={timeframe} />

          <div className="grid grid-cols-12 gap-6 items-stretch">
            <div className="col-span-7">
              <CorridorComparisonPanel corridors={filteredCorridors} />
            </div>
            <div className="col-span-5">
              <FleetCompositionPanel routes={filteredRoutes} />
            </div>
          </div>
        </div>
      )}

      {/* 13. COST MANAGEMENT */}
      {activeSection === 'cost-management' && (
        <CostManagementView budgets={COST_BUDGETS} routes={filteredRoutes} />
      )}

      {/* 14. AI INTELLIGENCE ASSISTANT */}
      {activeSection === 'ai-intelligence' && (
        <AiIntelligenceView
          routes={routes}
          vehicles={vehicles}
          hubs={HUB_NODES}
          maintenanceOrders={maintenanceOrders}
        />
      )}

      {/* 15. NOTIFICATIONS */}
      {activeSection === 'notifications' && (
        <NotificationsView
          notifications={notifications}
          onMarkRead={handleMarkNotificationRead}
          onMarkAllRead={handleMarkAllNotificationsRead}
          onNavigate={setActiveSection}
        />
      )}

      {/* 16. ORGANIZATION SETTINGS */}
      {activeSection === 'organization-settings' && (
        <OrganizationSettingsView
          settings={orgSettings}
          onSave={setOrgSettings}
        />
      )}

      {/* 17. USER PROFILE */}
      {activeSection === 'user-profile' && (
        <UserProfileView profile={userProfile} onSave={setUserProfile} />
      )}

      {/* 18. GENERAL SETTINGS */}
      {activeSection === 'general-settings' && (
        <GeneralSettingsView
          settings={generalSettings}
          theme={theme}
          onSetTheme={setTheme}
          onSave={(next) => {
            setGeneralSettings(next);
            setTimeframe(next.defaultTimeframe);
          }}
        />
      )}
    </DesktopShell>
  );
}
