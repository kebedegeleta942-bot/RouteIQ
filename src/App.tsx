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
import { COST_BUDGETS, PERFORMANCE_SERIES } from './data/mockLogisticsData';
import { FleetProvider, useFleet } from './store/fleetStore';
import { ToastProvider } from './components/ui/Toast';
import {
  AppNotification,
  CustomerDelivery,
  DeliveryStatus,
  DriverDutyStatus,
  FleetRegion,
  FleetVehicle,
  FreightRoute,
  FuelTransaction,
  MaintenanceOrder,
  NavSection,
  RepairTicket,
  RouteStatus,
  ThemeMode,
  TimeframeOption,
  VehicleCategory,
  VehicleOperationalStatus,
} from './types/routeiq';

const STORAGE_THEME_KEY = 'routeiq_theme_v2';

export default function App() {
  return (
    <FleetProvider>
      <ToastProvider>
        <AppShell />
      </ToastProvider>
    </FleetProvider>
  );
}

function AppShell() {
  const { state, dispatch, actions } = useFleet();
  const {
    routes, vehicles, drivers, deliveries, maintenanceOrders, repairTickets,
    fuelTransactions, notifications, orgSettings, userProfile, generalSettings, hubs: HUB_NODES,
    corridorMetrics: CORRIDOR_METRICS,
  } = state;
  const nowIso = () => new Date().toISOString();

  const [activeSection, setActiveSection] = useState<NavSection>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [timeframe, setTimeframe] = useState<TimeframeOption>(generalSettings.defaultTimeframe ?? '7 Days');
  const [selectedRegion, setSelectedRegion] = useState<'All' | FleetRegion>('All');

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

  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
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
  }, [HUB_NODES, selectedRegion]);

  const filteredCorridors = useMemo(() => {
    if (selectedRegion === 'All') return CORRIDOR_METRICS;
    return CORRIDOR_METRICS.filter((c) => c.region === selectedRegion);
  }, [CORRIDOR_METRICS, selectedRegion]);

  const selectedRoute = useMemo(() => {
    const match = filteredRoutes.find((r) => r.id === selectedRouteId);
    return match || filteredRoutes.find((r) => r.status !== 'Completed') || filteredRoutes[0] || null;
  }, [filteredRoutes, selectedRouteId]);

  /* ---- Handlers for modules that have not been upgraded yet: all delegate to the shared store ---- */
  const handleUpdateRouteStatus = (routeId: string, status: RouteStatus) =>
    dispatch({ type: 'UPDATE_ROUTE_STATUS', routeId, status, at: nowIso() });

  const handleCreateRoute = (newRoute: FreightRoute) => {
    dispatch({ type: 'CREATE_ROUTE', route: newRoute, at: nowIso() });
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

  const handleUpdateVehicleStatus = (id: string, status: VehicleOperationalStatus) =>
    dispatch({ type: 'UPDATE_VEHICLE_STATUS', id, status });
  const handleAddVehicle = (vehicle: FleetVehicle) =>
    dispatch({ type: 'REGISTER_VEHICLE', vehicle, at: nowIso() });
  const handleUpdateVehicle = (vehicle: FleetVehicle) => dispatch({ type: 'UPDATE_VEHICLE', vehicle });
  const handleUpdateDriverStatus = (id: string, status: DriverDutyStatus) =>
    dispatch({ type: 'UPDATE_DRIVER_STATUS', id, status });
  const handleUpdateDeliveryStatus = (id: string, status: DeliveryStatus) =>
    dispatch({ type: 'UPDATE_DELIVERY_STATUS', id, status, at: nowIso() });

  const handleCompleteMaintenance = (
    id: string,
    payload: Parameters<typeof actions.completeMaintenance>[1]
  ) => {
    actions.completeMaintenance(id, payload);
  };
  const handleAddMaintenance = (order: MaintenanceOrder) =>
    dispatch({ type: 'CREATE_MAINTENANCE', order, takeOutOfService: order.priority === 'Critical', at: nowIso() });
  const handleCreateRepairTicket = (ticket: RepairTicket) => dispatch({ type: 'ADD_REPAIR_TICKET', ticket });
  const handleUpdateRepairTicket = (ticket: RepairTicket, markSystemHealthy?: boolean) =>
    dispatch({ type: 'UPDATE_REPAIR_TICKET', ticket, markSystemHealthy });

  const handleAddFuelTx = (tx: FuelTransaction) => dispatch({ type: 'RECORD_FUEL', tx, at: nowIso() });
  const handleUpdateFuelTx = (tx: FuelTransaction) => dispatch({ type: 'UPDATE_FUEL', tx });
  const handleDeleteFuelTx = (id: string) => dispatch({ type: 'DELETE_FUEL', id });

  const handlePushNotification = (notification: AppNotification) =>
    dispatch({ type: 'PUSH_NOTIFICATION', notification });
  const handleMarkNotificationRead = (id: string) => dispatch({ type: 'MARK_NOTIFICATION_READ', id });
  const handleMarkAllNotificationsRead = () => dispatch({ type: 'MARK_ALL_NOTIFICATIONS_READ' });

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
          onSave={(value) => dispatch({ type: 'SET_ORG_SETTINGS', value })}
        />
      )}

      {/* 17. USER PROFILE */}
      {activeSection === 'user-profile' && (
        <UserProfileView profile={userProfile} onSave={(value) => dispatch({ type: 'SET_USER_PROFILE', value })} />
      )}

      {/* 18. GENERAL SETTINGS */}
      {activeSection === 'general-settings' && (
        <GeneralSettingsView
          settings={generalSettings}
          theme={theme}
          onSetTheme={setTheme}
          onSave={(next) => {
            dispatch({ type: 'SET_GENERAL_SETTINGS', value: next });
            setTimeframe(next.defaultTimeframe);
          }}
        />
      )}
    </DesktopShell>
  );
}
