import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  Clock,
  Download,
  Flag,
  Gauge,
  Navigation,
  Snowflake,
  Truck,
  Zap,
} from 'lucide-react';
import { FreightRoute, RouteStatus } from '../types/routeiq';

interface DispatchTableProps {
  routes: FreightRoute[];
  selectedRouteId: string | null;
  onSelectRoute: (routeId: string) => void;
  onUpdateStatus: (routeId: string, status: RouteStatus) => void;
  compact?: boolean;
}

type SortField = 'id' | 'distanceMiles' | 'loadFactorPct' | 'fuelCostUsd' | 'progressPct';

function getStatusIndicator(status: RouteStatus) {
  switch (status) {
    case 'On Schedule':
      return {
        icon: CheckCircle2,
        color: 'text-emerald-600 dark:text-emerald-400',
        textColor: 'text-emerald-700 dark:text-emerald-400',
      };
    case 'En Route':
      return {
        icon: Navigation,
        color: 'text-blue-600 dark:text-blue-400',
        textColor: 'text-blue-700 dark:text-blue-400',
      };
    case 'Delayed':
      return {
        icon: AlertTriangle,
        color: 'text-rose-600 dark:text-rose-400',
        textColor: 'text-rose-700 dark:text-rose-400',
      };
    case 'Completed':
      return {
        icon: Flag,
        color: 'text-slate-500 dark:text-slate-400',
        textColor: 'text-slate-600 dark:text-slate-400',
      };
    case 'Scheduled':
    default:
      return {
        icon: Clock,
        color: 'text-amber-600 dark:text-amber-400',
        textColor: 'text-amber-700 dark:text-amber-400',
      };
  }
}

function getVehicleIcon(type: FreightRoute['vehicleType']) {
  switch (type) {
    case 'Refrigerated Van':
      return { icon: Snowflake, color: 'text-teal-600 dark:text-teal-400' };
    case 'Electric Box':
      return { icon: Zap, color: 'text-emerald-600 dark:text-emerald-400' };
    case 'Flatbed Carrier':
      return { icon: Gauge, color: 'text-amber-600 dark:text-amber-400' };
    case 'Class 8 Tractor':
    default:
      return { icon: Truck, color: 'text-blue-600 dark:text-blue-400' };
  }
}

export const DispatchTable: React.FC<DispatchTableProps> = ({
  routes,
  selectedRouteId,
  onSelectRoute,
  onUpdateStatus,
  compact = false,
}) => {
  const [statusFilter, setStatusFilter] = useState<'All' | RouteStatus>('All');
  const [sortField, setSortField] = useState<SortField>('id');
  const [sortAsc, setSortAsc] = useState(true);

  const filteredAndSorted = useMemo(() => {
    const base =
      statusFilter === 'All'
        ? routes
        : routes.filter((r) => r.status === statusFilter);

    return [...base].sort((a, b) => {
      const valA = a[sortField];
      const valB = b[sortField];
      if (typeof valA === 'number' && typeof valB === 'number') {
        return sortAsc ? valA - valB : valB - valA;
      }
      return sortAsc
        ? String(valA).localeCompare(String(valB))
        : String(valB).localeCompare(String(valA));
    });
  }, [routes, statusFilter, sortField, sortAsc]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const handleExportCsv = () => {
    const header = [
      'Route ID',
      'Corridor',
      'Origin',
      'Destination',
      'Status',
      'Vehicle',
      'Driver',
      'Distance (mi)',
      'Load (%)',
      'Fuel Cost ($)',
      'ETA',
    ].join(',');
    const rows = filteredAndSorted.map((r) => {
      const origin = r.stops[0]?.city ?? '';
      const dest = r.stops[r.stops.length - 1]?.city ?? '';
      return [
        r.id,
        `"${r.corridor}"`,
        `"${origin}"`,
        `"${dest}"`,
        r.status,
        r.vehicleId,
        `"${r.driverName}"`,
        r.distanceMiles,
        r.loadFactorPct,
        r.fuelCostUsd,
        `"${r.etaTime}"`,
      ].join(',');
    });
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'routeiq-dispatch-manifest.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const statusTabs: Array<'All' | RouteStatus> = [
    'All',
    'En Route',
    'On Schedule',
    'Delayed',
    'Scheduled',
    'Completed',
  ];

  return (
    <div className="rq-card rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Active Fleet Dispatch Manifest
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click any route row to inspect corridor path and stop progress
            </p>
          </div>

          <div className="flex items-center gap-1 rq-card-elevated p-1 rounded-lg">
            {statusTabs.map((tab) => {
              const count =
                tab === 'All'
                  ? routes.length
                  : routes.filter((r) => r.status === tab).length;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    statusFilter === tab
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab}{' '}
                  <span className={`font-mono tabular-nums ml-0.5 ${statusFilter === tab ? 'text-blue-100' : 'text-slate-400'}`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 rq-card-elevated hover:border-blue-500/50 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 text-blue-600 dark:text-cyan-400" />
          <span>Export CSV</span>
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <th className="py-3 px-4 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleSort('id')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                >
                  <span>Route</span>
                  <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
              <th className="py-3 px-4 whitespace-nowrap">Corridor &amp; Lane</th>
              <th className="py-3 px-4 whitespace-nowrap">Vehicle &amp; Driver</th>
              <th className="py-3 px-4 whitespace-nowrap">Status</th>
              <th className="py-3 px-4 whitespace-nowrap text-right">
                <button
                  type="button"
                  onClick={() => toggleSort('distanceMiles')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                >
                  <span>Distance</span>
                  <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
              <th className="py-3 px-4 whitespace-nowrap text-right">
                <button
                  type="button"
                  onClick={() => toggleSort('loadFactorPct')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                >
                  <span>Load</span>
                  <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
              {!compact && (
                <th className="py-3 px-4 whitespace-nowrap text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('fuelCostUsd')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    <span>Fuel + Tolls</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
              )}
              <th className="py-3 px-4 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleSort('progressPct')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                >
                  <span>Progress</span>
                  <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
              <th className="py-3 px-4 whitespace-nowrap text-right">ETA</th>
              <th className="py-3 px-4 whitespace-nowrap text-right">Quick Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            {filteredAndSorted.length === 0 ? (
              <tr>
                <td colSpan={compact ? 9 : 10} className="py-12 text-center">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    No routes match the current filter
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Try clearing the search input or switching the status filter tab.
                  </p>
                </td>
              </tr>
            ) : (
              filteredAndSorted.map((route) => {
                const isSelected = route.id === selectedRouteId;
                const statusInfo = getStatusIndicator(route.status);
                const StatusIcon = statusInfo.icon;
                const vehicleInfo = getVehicleIcon(route.vehicleType);
                const VehicleIcon = vehicleInfo.icon;
                const origin = route.stops[0];
                const dest = route.stops[route.stops.length - 1];

                return (
                  <tr
                    key={route.id}
                    onClick={() => onSelectRoute(route.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-blue-50/70 dark:bg-blue-950/35'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                        {route.id}
                      </span>
                      <span className="block text-xs text-slate-500 dark:text-slate-400">
                        {route.region}
                      </span>
                    </td>

                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900 dark:text-white whitespace-nowrap">
                        {route.corridor}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {origin?.hubCode} to {dest?.hubCode}
                        {route.waypointIds.length > 0
                          ? ` · ${route.waypointIds.length} relay stop`
                          : ''}
                      </p>
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <VehicleIcon className={`w-4 h-4 shrink-0 ${vehicleInfo.color}`} />
                        <div>
                          <span className="font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-white">
                            {route.vehicleId}
                          </span>
                          <span className="text-xs text-slate-500 dark:text-slate-400 ml-1.5">
                            · {route.driverName}
                          </span>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {route.cargoCategory}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <StatusIcon className={`w-4 h-4 shrink-0 ${statusInfo.color}`} />
                        <span className={`text-xs font-semibold ${statusInfo.textColor}`}>
                          {route.status}
                        </span>
                      </div>
                      {route.delayReason && (
                        <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-0.5 max-w-[200px] truncate">
                          {route.delayReason}
                        </p>
                      )}
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                      {route.distanceMiles.toLocaleString()} mi
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                      {route.loadFactorPct}%
                    </td>

                    {!compact && (
                      <td className="py-3 px-4 whitespace-nowrap text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        ${(route.fuelCostUsd + route.tollCostUsd).toLocaleString()}
                      </td>
                    )}

                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2 w-28">
                        <div className="flex-1 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              route.status === 'Delayed'
                                ? 'bg-rose-500'
                                : route.status === 'Completed'
                                  ? 'bg-emerald-500'
                                  : 'bg-blue-600'
                            }`}
                            style={{ width: `${route.progressPct}%` }}
                          />
                        </div>
                        <span className="font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300 w-8 text-right">
                          {route.progressPct}%
                        </span>
                      </div>
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap text-right font-mono tabular-nums text-xs font-medium text-slate-900 dark:text-white">
                      {route.etaTime}
                    </td>

                    <td
                      className="py-3 px-4 whitespace-nowrap text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {route.status === 'Scheduled' ? (
                        <button
                          type="button"
                          onClick={() => onUpdateStatus(route.id, 'En Route')}
                          className="px-2.5 py-1 text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-md transition-colors"
                        >
                          Dispatch
                        </button>
                      ) : route.status === 'Delayed' ? (
                        <button
                          type="button"
                          onClick={() => onUpdateStatus(route.id, 'On Schedule')}
                          className="px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 rounded-md transition-colors"
                        >
                          Resolve
                        </button>
                      ) : route.status !== 'Completed' ? (
                        <button
                          type="button"
                          onClick={() => onUpdateStatus(route.id, 'Completed')}
                          className="px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors"
                        >
                          Complete
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Archived</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
