import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  DollarSign,
  Fuel,
  MapPin,
  Navigation,
  Route,
  Truck,
  User,
} from 'lucide-react';
import { FreightRoute, RouteStatus } from '../types/routeiq';

interface RouteInspectorPanelProps {
  route: FreightRoute | null;
  onUpdateStatus: (routeId: string, status: RouteStatus) => void;
  onFocusNetworkView?: () => void;
}

export const RouteInspectorPanel: React.FC<RouteInspectorPanelProps> = ({
  route,
  onUpdateStatus,
  onFocusNetworkView,
}) => {
  if (!route) {
    return (
      <div className="rq-card rounded-xl p-6 h-full flex flex-col items-center justify-center text-center">
        <div className="p-3 rounded-xl rq-card-elevated mb-3">
          <Route className="w-6 h-6 text-slate-400" />
        </div>
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
          No Route Selected
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-[220px]">
          Select a route line on the map or click a row in the dispatch table to inspect stop progress.
        </p>
      </div>
    );
  }

  const totalCost = route.fuelCostUsd + route.tollCostUsd;
  const costPerMile = (totalCost / Math.max(1, route.distanceMiles)).toFixed(2);

  return (
    <div className="rq-card rounded-xl p-5 flex flex-col justify-between h-full">
      <div>
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono tabular-nums text-base font-bold text-slate-900 dark:text-white">
                {route.id}
              </span>
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {route.region} Region
              </span>
            </div>
            <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
              {route.corridor}
            </h3>
          </div>

          <div className="text-right">
            <span
              className={`inline-flex items-center gap-1 text-xs font-semibold ${
                route.status === 'Delayed'
                  ? 'text-rose-700 dark:text-rose-400'
                  : route.status === 'On Schedule' || route.status === 'Completed'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : route.status === 'En Route'
                      ? 'text-blue-700 dark:text-blue-400'
                      : 'text-amber-700 dark:text-amber-400'
              }`}
            >
              {route.status === 'Delayed' ? (
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
              ) : route.status === 'En Route' ? (
                <Navigation className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              )}
              {route.status}
            </span>
            <p className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              ETA {route.etaTime}
            </p>
          </div>
        </div>

        {route.delayReason && (
          <div className="mt-3.5 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-800 dark:text-rose-300 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <span>{route.delayReason}</span>
          </div>
        )}

        <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
          <div className="flex items-center gap-2.5 p-2.5 rounded-lg rq-card-elevated">
            <Truck className="w-4 h-4 text-blue-500 shrink-0" />
            <div className="min-w-0">
              <span className="text-slate-500 dark:text-slate-400 block">Unit</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white truncate block">
                {route.vehicleId} · {route.vehicleType}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2.5 p-2.5 rounded-lg rq-card-elevated">
            <User className="w-4 h-4 text-violet-500 shrink-0" />
            <div className="min-w-0">
              <span className="text-slate-500 dark:text-slate-400 block">Driver</span>
              <span className="font-medium text-slate-900 dark:text-white truncate block">
                {route.driverName}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-5">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Corridor Stop Sequence
            </span>
            <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
              {route.progressPct}% complete
            </span>
          </div>

          <div className="space-y-3 relative pl-4 border-l border-slate-200 dark:border-slate-700 ml-2">
            {route.stops.map((stop) => {
              const dotColor =
                stop.status === 'Departed'
                  ? 'bg-emerald-500'
                  : stop.status === 'In Transit'
                    ? 'bg-blue-600'
                    : 'bg-slate-300 dark:bg-slate-600';
              return (
                <div
                  key={`${stop.hubId}-${stop.eta}`}
                  className="relative flex items-center justify-between"
                >
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${dotColor} absolute -left-[21px] ring-4 ring-white dark:ring-slate-900`}
                  />
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      {stop.city}{' '}
                      <span className="font-mono text-slate-500 dark:text-slate-400 font-normal">
                        ({stop.hubCode})
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {stop.status}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300">
                    {stop.eta}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-3 text-xs">
          <div>
            <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <MapPin className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
              Distance
            </span>
            <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-white mt-0.5 block">
              {route.distanceMiles.toLocaleString()} mi
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Fuel className="w-3 h-3 text-amber-600 dark:text-amber-400" />
              Economy
            </span>
            <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-white mt-0.5 block">
              {route.mpg} MPG
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <DollarSign className="w-3 h-3 text-blue-600 dark:text-blue-400" />
              Cost/Mi
            </span>
            <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-white mt-0.5 block">
              ${costPerMile}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2.5">
        {route.status === 'Delayed' && (
          <button
            type="button"
            onClick={() => onUpdateStatus(route.id, 'On Schedule')}
            className="flex-1 py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium rounded-lg transition-colors"
          >
            Reroute &amp; Resolve Delay
          </button>
        )}
        {route.status === 'Scheduled' && (
          <button
            type="button"
            onClick={() => onUpdateStatus(route.id, 'En Route')}
            className="flex-1 py-2 px-3 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-lg transition-colors"
          >
            Dispatch Unit Now
          </button>
        )}
        {(route.status === 'En Route' || route.status === 'On Schedule') && (
          <button
            type="button"
            onClick={() => onUpdateStatus(route.id, 'Completed')}
            className="flex-1 py-2 px-3 bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 text-white text-xs font-medium rounded-lg transition-colors"
          >
            Mark Arrival Complete
          </button>
        )}
        {onFocusNetworkView && (
          <button
            type="button"
            onClick={onFocusNetworkView}
            className="py-2 px-3 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
          >
            <Clock className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span>Full Map</span>
          </button>
        )}
      </div>
    </div>
  );
};
