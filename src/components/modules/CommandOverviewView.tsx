import React from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  DollarSign,
  Fuel,
  Package,
  Truck,
  Users,
  Wrench,
} from 'lucide-react';
import {
  CustomerDelivery,
  DailyPerformancePoint,
  FleetActivityItem,
  FleetDriver,
  FleetVehicle,
  FreightRoute,
  HubNode,
  MaintenanceOrder,
  NavSection,
  RouteStatus,
  TimeframeOption,
} from '../../types/routeiq';
import { CostAndEfficiencyChart, FleetCompositionPanel } from '../AnalyticsCharts';
import { DispatchTable } from '../DispatchTable';
import { RouteInspectorPanel } from '../RouteInspectorPanel';
import { RouteMapCanvas } from '../RouteMapCanvas';

interface CommandOverviewViewProps {
  routes: FreightRoute[];
  hubs: HubNode[];
  vehicles: FleetVehicle[];
  drivers: FleetDriver[];
  deliveries: CustomerDelivery[];
  maintenanceOrders: MaintenanceOrder[];
  activities: FleetActivityItem[];
  performanceData: DailyPerformancePoint[];
  timeframe: TimeframeOption;
  selectedRoute: FreightRoute | null;
  selectedHubId: string | null;
  onSelectRoute: (id: string) => void;
  onSelectHub: (id: string) => void;
  onUpdateRouteStatus: (id: string, status: RouteStatus) => void;
  onNavigate: (section: NavSection) => void;
}

export const CommandOverviewView: React.FC<CommandOverviewViewProps> = ({
  routes,
  hubs,
  vehicles,
  drivers,
  deliveries,
  maintenanceOrders,
  activities,
  performanceData,
  timeframe,
  selectedRoute,
  selectedHubId,
  onSelectRoute,
  onSelectHub,
  onUpdateRouteStatus,
  onNavigate,
}) => {
  const activeDeliveries = deliveries.filter((d) => d.status !== 'Delivered').length;
  const atRiskDeliveries = deliveries.filter((d) => d.status === 'At Risk').length;
  const availableVehicles = vehicles.filter(
    (v) => v.status === 'Available' || v.status === 'Charging'
  ).length;
  const inTransitVehicles = vehicles.filter((v) => v.status === 'In Transit').length;
  const maintVehicles = vehicles.filter((v) => v.status === 'Maintenance').length;
  const availableDrivers = drivers.filter((d) => d.status === 'Available').length;
  const drivingDrivers = drivers.filter((d) => d.status === 'On Duty - Driving').length;

  const totalMiles = routes.reduce((acc, r) => acc + r.distanceMiles, 0);
  const totalCost = routes.reduce((acc, r) => acc + r.fuelCostUsd + r.tollCostUsd, 0);
  const avgCostPerMile = totalMiles > 0 ? totalCost / totalMiles : 1.84;
  const latestOnTime =
    performanceData[performanceData.length - 1]?.onTimeRate ?? 95.8;

  const upcomingMaint = maintenanceOrders.filter((m) => m.priority !== 'Completed');

  return (
    <div className="space-y-6">
      {/* Row 1: 4-Column Fleet KPI Cards */}
      <div className="grid grid-cols-4 gap-5">
        <button
          type="button"
          onClick={() => onNavigate('deliveries')}
          className="text-left rq-kpi-cyan hover:border-cyan-400/70 rounded-xl p-5 transition-all"
        >
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Active Deliveries
            </span>
            <div className="p-2 rounded-lg bg-cyan-500/15">
              <Package className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
              {activeDeliveries}
            </span>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {atRiskDeliveries} at risk · {deliveries.length} total
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('vehicles')}
          className="text-left rq-kpi-blue hover:border-blue-400/70 rounded-xl p-5 transition-all"
        >
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Vehicle Availability
            </span>
            <div className="p-2 rounded-lg bg-blue-500/15">
              <Truck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
              {availableVehicles} / {vehicles.length}
            </span>
            <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              {inTransitVehicles} active · {maintVehicles} in shop
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('drivers')}
          className="text-left rq-kpi-purple hover:border-violet-400/70 rounded-xl p-5 transition-all"
        >
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Driver Availability
            </span>
            <div className="p-2 rounded-lg bg-violet-500/15">
              <Users className="w-4 h-4 text-violet-600 dark:text-violet-400" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
              {availableDrivers} Ready
            </span>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {drivingDrivers} driving · {drivers.length} roster
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('analytics')}
          className="text-left rq-kpi-emerald hover:border-emerald-400/70 rounded-xl p-5 transition-all"
        >
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              On-Time &amp; Cost / Mile
            </span>
            <div className="p-2 rounded-lg bg-emerald-500/15">
              <DollarSign className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
              {latestOnTime.toFixed(1)}%
            </span>
            <span className="font-mono tabular-nums text-xs font-semibold text-blue-600 dark:text-cyan-400">
              ${avgCostPerMile.toFixed(2)}/mi avg
            </span>
          </div>
        </button>
      </div>

      {/* Row 2: Network Map Preview + Route Inspector */}
      <div className="grid grid-cols-12 gap-6 items-stretch">
        <div className="col-span-8">
          <RouteMapCanvas
            hubs={hubs}
            routes={routes}
            selectedRouteId={selectedRoute?.id ?? null}
            onSelectRoute={onSelectRoute}
            selectedHubId={selectedHubId}
            onSelectHub={onSelectHub}
            heightClass="h-[460px]"
          />
        </div>
        <div className="col-span-4">
          <RouteInspectorPanel
            route={selectedRoute}
            onUpdateStatus={onUpdateRouteStatus}
            onFocusNetworkView={() => onNavigate('live-tracking')}
          />
        </div>
      </div>

      {/* Row 3: Delivery Performance & Operational Cost Trends + Fleet Status Distribution */}
      <div className="grid grid-cols-12 gap-6 items-stretch">
        <div className="col-span-8">
          <CostAndEfficiencyChart data={performanceData} timeframe={timeframe} />
        </div>
        <div className="col-span-4">
          <FleetCompositionPanel routes={routes} />
        </div>
      </div>

      {/* Row 4: Fleet Status Distribution + Recent Fleet Activities + Upcoming Maintenance */}
      <div className="grid grid-cols-12 gap-6 items-stretch">
        {/* Fleet Status Distribution (4 cols) */}
        <div className="col-span-4 rq-card rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Activity className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Fleet Status Distribution
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Live operational state across {vehicles.length} registered units
            </p>

            <div className="space-y-3.5">
              {(
                [
                  {
                    label: 'In Transit',
                    count: vehicles.filter((v) => v.status === 'In Transit').length,
                    color: 'bg-blue-500',
                    text: 'text-blue-600 dark:text-blue-400',
                  },
                  {
                    label: 'Available at Hub',
                    count: vehicles.filter((v) => v.status === 'Available').length,
                    color: 'bg-emerald-500',
                    text: 'text-emerald-600 dark:text-emerald-400',
                  },
                  {
                    label: 'EV Charging',
                    count: vehicles.filter((v) => v.status === 'Charging').length,
                    color: 'bg-cyan-500',
                    text: 'text-cyan-600 dark:text-cyan-400',
                  },
                  {
                    label: 'Maintenance Bay',
                    count: vehicles.filter((v) => v.status === 'Maintenance').length,
                    color: 'bg-rose-500',
                    text: 'text-rose-600 dark:text-rose-400',
                  },
                ] as const
              ).map((item) => {
                const pct = Math.round(
                  (item.count / Math.max(1, vehicles.length)) * 100
                );
                return (
                  <div key={item.label}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {item.label}
                      </span>
                      <span className={`font-mono tabular-nums font-semibold ${item.text}`}>
                        {item.count} units ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${item.color}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('vehicle-performance')}
            className="mt-5 pt-3 border-t border-slate-200 dark:border-slate-700/80 text-xs font-medium text-blue-600 dark:text-cyan-400 hover:underline text-left"
          >
            Open Vehicle Performance Telemetry →
          </button>
        </div>

        {/* Recent Fleet Activities (4 cols) */}
        <div className="col-span-4 rq-card rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Recent Fleet Activities
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('notifications')}
                className="text-xs font-medium text-blue-600 dark:text-cyan-400 hover:underline"
              >
                Alert Feed
              </button>
            </div>

            <div className="space-y-3">
              {activities.map((act) => (
                <div
                  key={act.id}
                  className="flex items-start gap-3 pb-3 border-b border-slate-200 dark:border-slate-800 last:border-none last:pb-0"
                >
                  <div className="mt-0.5 shrink-0">
                    {act.category === 'Alert' ? (
                      <AlertTriangle className="w-4 h-4 text-rose-500" />
                    ) : act.category === 'Fuel' ? (
                      <Fuel className="w-4 h-4 text-lime-500" />
                    ) : act.category === 'Maintenance' ? (
                      <Wrench className="w-4 h-4 text-amber-500" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {act.title}
                      </p>
                      <span className="font-mono text-[10.5px] text-slate-400 shrink-0">
                        {act.timestamp}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {act.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Upcoming Maintenance (4 cols) */}
        <div className="col-span-4 rq-card rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Wrench className="w-4 h-4 text-amber-500" />
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Upcoming Maintenance
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('maintenance')}
                className="text-xs font-medium text-blue-600 dark:text-cyan-400 hover:underline"
              >
                Manage All
              </button>
            </div>

            <div className="space-y-3">
              {upcomingMaint.slice(0, 4).map((m) => (
                <div
                  key={m.id}
                  className="p-3 rounded-lg rq-card-elevated flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                        {m.vehicleId}
                      </span>
                      <span className="text-slate-400 dark:text-slate-600">·</span>
                      <span className="font-mono text-[11px] text-cyan-600 dark:text-cyan-400">
                        {m.hubCode}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5 truncate">
                      {m.serviceType}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                      {m.scheduledDate}
                    </p>
                  </div>
                  <span
                    className={`text-[11px] font-semibold shrink-0 ${
                      m.priority === 'Critical' || m.priority === 'Overdue'
                        ? 'text-rose-500'
                        : 'text-amber-500'
                    }`}
                  >
                    {m.priority}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Row 5: Full-Width Active Fleet Dispatch Table */}
      <DispatchTable
        routes={routes}
        selectedRouteId={selectedRoute?.id ?? null}
        onSelectRoute={onSelectRoute}
        onUpdateStatus={onUpdateRouteStatus}
      />
    </div>
  );
};
