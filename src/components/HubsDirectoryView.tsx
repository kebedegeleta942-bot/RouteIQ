import React, { useState } from 'react';
import {
  BatteryCharging,
  ParkingSquare,
  Wrench,
  Clock,
  Layers,
  Snowflake,
  Train,
  UserCheck,
  Warehouse,
} from 'lucide-react';
import { FreightRoute, HubCategory, HubNode } from '../types/routeiq';

interface HubsDirectoryViewProps {
  hubs: HubNode[];
  routes: FreightRoute[];
  onSelectHubOnMap: (hubId: string) => void;
}

function getCategoryVisual(category: HubCategory) {
  switch (category) {
    case 'Charging Station Facility':
      return { icon: BatteryCharging, iconColor: 'text-emerald-600 dark:text-emerald-400', iconBg: 'bg-emerald-50 dark:bg-emerald-950/60' };
    case 'Service & Maintenance Center':
      return { icon: Wrench, iconColor: 'text-amber-600 dark:text-amber-400', iconBg: 'bg-amber-50 dark:bg-amber-950/60' };
    case 'Vehicle Parking Facility':
      return { icon: ParkingSquare, iconColor: 'text-slate-600 dark:text-slate-300', iconBg: 'bg-slate-100 dark:bg-slate-800' };
    case 'Distribution Center':
      return { icon: Warehouse, iconColor: 'text-violet-600 dark:text-violet-400', iconBg: 'bg-violet-50 dark:bg-violet-950/60' };
    default:
      return { icon: Warehouse, iconColor: 'text-blue-600 dark:text-blue-400', iconBg: 'bg-blue-50 dark:bg-blue-950/60' };
  }
}

export const HubsDirectoryView: React.FC<HubsDirectoryViewProps> = ({
  hubs,
  routes,
  onSelectHubOnMap,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'All' | HubCategory>('All');

  const visibleHubs =
    categoryFilter === 'All'
      ? hubs
      : hubs.filter((h) => h.category === categoryFilter);

  const totalDocks = hubs.reduce((acc, h) => acc + h.dockDoors, 0);
  const activeDocks = hubs.reduce((acc, h) => acc + h.activeDocks, 0);
  const totalThroughput = hubs.reduce((acc, h) => acc + h.throughputTons, 0);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-5">
        <div className="rq-kpi-purple rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Operational Hubs
            </span>
            <div className="p-1.5 rounded-md bg-purple-500/15">
              <Warehouse className="w-4 h-4 text-purple-600 dark:text-purple-400" />
            </div>
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {hubs.length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Across 4 North American freight regions
          </p>
        </div>

        <div className="rq-kpi-blue rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Active Dock Bays
            </span>
            <div className="p-1.5 rounded-md bg-blue-500/15">
              <Layers className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {activeDocks} / {totalDocks}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {Math.round((activeDocks / Math.max(1, totalDocks)) * 100)}% dock occupancy
          </p>
        </div>

        <div className="rq-kpi-emerald rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Visits Logged
            </span>
            <div className="p-1.5 rounded-md bg-emerald-500/15">
              <Warehouse className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {totalThroughput.toLocaleString()}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Cross-docked &amp; intermodal tonnage
          </p>
        </div>

        <div className="rq-kpi-amber rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Avg. Turnaround
            </span>
            <div className="p-1.5 rounded-md bg-amber-500/15">
              <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            </div>
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {Math.round(
              hubs.reduce((acc, h) => acc + h.turnaroundMinutes, 0) /
                Math.max(1, hubs.length)
            )}{' '}
            min
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Gate-in to dock release average
          </p>
        </div>
      </div>

      <div className="rq-card rounded-xl p-5">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-700/70">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Regional Depots &amp; Intermodal Terminals
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Real-time dock utilization, throughput volume, and inbound/outbound route counts
            </p>
          </div>

          <div className="flex items-center gap-1 rq-card-elevated p-1 rounded-lg">
            {(
              [
                'All',
                'Main Depot',
                'Regional Depot',
                'Distribution Center',
                'Service & Maintenance Center',
                'Charging Station Facility',
                'Vehicle Parking Facility',
              ] as const
            ).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  categoryFilter === cat
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 pt-5">
          {visibleHubs.map((hub) => {
            const visual = getCategoryVisual(hub.category);
            const Icon = visual.icon;
            const connectedRoutes = routes.filter(
              (r) =>
                r.originId === hub.id ||
                r.destinationId === hub.id ||
                r.waypointIds.includes(hub.id)
            ).length;

            const capBarColor =
              hub.utilizationPct >= 90
                ? 'bg-rose-500'
                : hub.utilizationPct >= 80
                  ? 'bg-amber-500'
                  : 'bg-emerald-500';

            return (
              <div
                key={hub.id}
                className="rq-card-elevated rounded-xl p-4 hover:border-blue-500/40 transition-colors flex flex-col justify-between"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className={`p-2.5 rounded-lg ${visual.iconBg}`}>
                      <Icon className={`w-5 h-5 ${visual.iconColor}`} />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        {hub.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {hub.code} · {hub.city}, {hub.state} · {hub.category}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectHubOnMap(hub.id)}
                    className="px-2.5 py-1 text-xs font-medium text-blue-600 dark:text-blue-400 bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/30 rounded-md transition-colors whitespace-nowrap shrink-0"
                  >
                    View on Map
                  </button>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-700/60 grid grid-cols-4 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">Docks</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                      {hub.activeDocks}/{hub.dockDoors}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">
                      Turnaround
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                      {hub.turnaroundMinutes} min
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">
                      Daily Tons
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                      {hub.throughputTons.toLocaleString()} t
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">
                      Active Routes
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                      {connectedRoutes} lanes
                    </span>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center justify-between text-[11px] mb-1">
                      <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <UserCheck className="w-3 h-3 text-slate-400" />
                        Lead: {hub.manager}
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                        {hub.utilizationPct}% capacity
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${capBarColor}`}
                        style={{ width: `${hub.utilizationPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
