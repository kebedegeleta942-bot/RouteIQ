import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  DollarSign,
  Fuel,
  Leaf,
  MapPin,
  Navigation,
  Route,
  Truck,
  Zap,
} from 'lucide-react';
import { FreightRoute, HubNode, VehicleType } from '../types/routeiq';
import { RouteMapCanvas } from './RouteMapCanvas';

interface RoutePlannerViewProps {
  hubs: HubNode[];
  existingRoutes: FreightRoute[];
  onCreateRoute: (route: FreightRoute) => void;
}

type OptimizationMode = 'Fastest' | 'Lowest Cost' | 'Eco-Balanced';

export const RoutePlannerView: React.FC<RoutePlannerViewProps> = ({
  hubs,
  existingRoutes,
  onCreateRoute,
}) => {
  const [originId, setOriginId] = useState<string>('hub-chi');
  const [waypointId, setWaypointId] = useState<string>('hub-mem');
  const [destinationId, setDestinationId] = useState<string>('hub-atl');
  const [vehicleType, setVehicleType] = useState<VehicleType>('Class 8 Tractor');
  const [mode, setMode] = useState<OptimizationMode>('Fastest');
  const [driverName, setDriverName] = useState('Marcus Vance');
  const [cargoCategory, setCargoCategory] = useState('Industrial Components');
  const [loadFactorPct, setLoadFactorPct] = useState(88);
  const [dispatchedBanner, setDispatchedBanner] = useState<string | null>(null);

  const hubMap = useMemo(() => {
    const map = new Map<string, HubNode>();
    hubs.forEach((h) => map.set(h.id, h));
    return map;
  }, [hubs]);

  const estimate = useMemo(() => {
    const stopIds = [
      originId,
      ...(waypointId && waypointId !== originId && waypointId !== destinationId
        ? [waypointId]
        : []),
      destinationId,
    ];
    const stopHubs = stopIds
      .map((id) => hubMap.get(id))
      .filter((h): h is HubNode => Boolean(h));

    let rawSvgDist = 0;
    for (let i = 0; i < stopHubs.length - 1; i++) {
      rawSvgDist += Math.hypot(
        stopHubs[i + 1].x - stopHubs[i].x,
        stopHubs[i + 1].y - stopHubs[i].y
      );
    }

    const baseMiles = Math.max(180, Math.round(rawSvgDist * 3.15));
    const speedFactor = mode === 'Fastest' ? 63 : mode === 'Eco-Balanced' ? 58 : 56;
    const fuelRateMultiplier =
      vehicleType === 'Electric Box'
        ? 0.34
        : mode === 'Lowest Cost'
          ? 0.54
          : mode === 'Eco-Balanced'
            ? 0.57
            : 0.62;

    const distanceMiles =
      mode === 'Lowest Cost' ? Math.round(baseMiles * 1.03) : baseMiles;
    const estimatedHours = Number((distanceMiles / speedFactor).toFixed(1));
    const fuelCostUsd = Math.round(distanceMiles * fuelRateMultiplier);
    const tollCostUsd =
      mode === 'Lowest Cost'
        ? Math.round(distanceMiles * 0.025)
        : Math.round(distanceMiles * 0.068);
    const mpg =
      vehicleType === 'Electric Box'
        ? 11.4
        : mode === 'Eco-Balanced'
          ? 7.8
          : 7.1;

    return {
      stopHubs,
      distanceMiles,
      estimatedHours,
      fuelCostUsd,
      tollCostUsd,
      mpg,
      onTimeProbability: mode === 'Fastest' ? 97 : mode === 'Eco-Balanced' ? 95 : 93,
    };
  }, [originId, waypointId, destinationId, vehicleType, mode, hubMap]);

  const handleDispatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (originId === destinationId) return;

    const origin = hubMap.get(originId);
    const dest = hubMap.get(destinationId);
    const relay =
      waypointId && waypointId !== originId && waypointId !== destinationId
        ? hubMap.get(waypointId)
        : undefined;
    if (!origin || !dest) return;

    const nextNum = 4160 + existingRoutes.length;
    const newId = `RT-${nextNum}`;
    const vehiclePrefix = vehicleType === 'Electric Box' ? 'EV' : 'TRK';
    const vehicleNum = 210 + existingRoutes.length * 13;

    const stops = [
      {
        hubId: origin.id,
        hubCode: origin.code,
        city: `${origin.city}, ${origin.state}`,
        eta: 'Now',
        status: 'Departed' as const,
      },
      ...(relay
        ? [
            {
              hubId: relay.id,
              hubCode: relay.code,
              city: `${relay.city}, ${relay.state}`,
              eta: `+${Math.round(estimate.estimatedHours * 0.45)}h`,
              status: 'In Transit' as const,
            },
          ]
        : []),
      {
        hubId: dest.id,
        hubCode: dest.code,
        city: `${dest.city}, ${dest.state}`,
        eta: `+${estimate.estimatedHours}h`,
        status: 'Pending' as const,
      },
    ];

    const newRoute: FreightRoute = {
      id: newId,
      corridor: `${origin.code}–${dest.code} ${mode} Corridor`,
      region: dest.region,
      originId: origin.id,
      destinationId: dest.id,
      waypointIds: relay ? [relay.id] : [],
      stops,
      status: 'En Route',
      progressPct: 12,
      vehicleId: `${vehiclePrefix}-${vehicleNum}`,
      vehicleType,
      driverName: driverName.trim() || 'Assigned Driver',
      cargoCategory: cargoCategory.trim() || 'General Freight',
      distanceMiles: estimate.distanceMiles,
      estimatedHours: estimate.estimatedHours,
      etaTime: `+${estimate.estimatedHours}h`,
      fuelCostUsd: estimate.fuelCostUsd,
      tollCostUsd: estimate.tollCostUsd,
      loadFactorPct,
      mpg: estimate.mpg,
      onTimeProbability: estimate.onTimeProbability,
    };

    onCreateRoute(newRoute);
    setDispatchedBanner(`${newId} dispatched to ${dest.city}, ${dest.state}`);
  };

  return (
    <div className="space-y-6">
      {dispatchedBanner && (
        <div className="bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-xl px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5 text-sm font-medium text-emerald-900 dark:text-emerald-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>{dispatchedBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setDispatchedBanner(null)}
            className="text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleDispatch}
          className="col-span-5 rq-card rounded-xl p-6 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700/70 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-cyan-500/15 border border-cyan-500/25">
                <Compass className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Corridor Route Builder
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Configure hubs, vehicle class, and cost optimization priority
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Origin Hub
              </label>
              <select
                value={originId}
                onChange={(e) => setOriginId(e.target.value)}
                className="w-full h-9 px-3 text-sm rq-input rounded-lg"
              >
                {hubs.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.city}, {h.state} ({h.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Destination Hub
              </label>
              <select
                value={destinationId}
                onChange={(e) => setDestinationId(e.target.value)}
                className="w-full h-9 px-3 text-sm rq-input rounded-lg"
              >
                {hubs.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.city}, {h.state} ({h.code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Intermediate Relay Stop (Optional)
            </label>
            <select
              value={waypointId}
              onChange={(e) => setWaypointId(e.target.value)}
              className="w-full h-9 px-3 text-sm rq-input rounded-lg"
            >
              <option value="">Direct Corridor (No Relay Stop)</option>
              {hubs
                .filter((h) => h.id !== originId && h.id !== destinationId)
                .map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.city}, {h.state} ({h.code}) — {h.category}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Optimization Priority
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'Fastest', icon: Navigation, color: 'text-blue-600' },
                  { id: 'Lowest Cost', icon: DollarSign, color: 'text-amber-600' },
                  { id: 'Eco-Balanced', icon: Leaf, color: 'text-emerald-600' },
                ] as const
              ).map((opt) => {
                const Icon = opt.icon;
                const active = mode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMode(opt.id)}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white border-blue-500 shadow-sm'
                        : 'rq-card-elevated text-slate-700 dark:text-slate-200 hover:border-blue-500/40'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 ${active ? 'text-white' : opt.color}`} />
                    <span>{opt.id}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Vehicle Class
              </label>
              <select
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value as VehicleType)}
                className="w-full h-9 px-3 text-sm rq-input rounded-lg"
              >
                <option value="Class 8 Tractor">Class 8 Tractor</option>
                <option value="Refrigerated Van">Refrigerated Van</option>
                <option value="Electric Box">Electric Box</option>
                <option value="Flatbed Carrier">Flatbed Carrier</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Load Utilization ({loadFactorPct}%)
              </label>
              <input
                type="range"
                min={45}
                max={100}
                value={loadFactorPct}
                onChange={(e) => setLoadFactorPct(Number(e.target.value))}
                className="w-full accent-blue-500 mt-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Assigned Driver
              </label>
              <input
                type="text"
                value={driverName}
                onChange={(e) => setDriverName(e.target.value)}
                className="w-full h-9 px-3 text-sm rq-input rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Cargo Manifest Type
              </label>
              <input
                type="text"
                value={cargoCategory}
                onChange={(e) => setCargoCategory(e.target.value)}
                className="w-full h-9 px-3 text-sm rq-input rounded-lg"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-700/70 grid grid-cols-4 gap-3">
            <div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                Distance
              </span>
              <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-white">
                {estimate.distanceMiles.toLocaleString()} mi
              </span>
            </div>
            <div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                Transit
              </span>
              <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-white">
                {estimate.estimatedHours} hrs
              </span>
            </div>
            <div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                Est. Cost
              </span>
              <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-white">
                ${(estimate.fuelCostUsd + estimate.tollCostUsd).toLocaleString()}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                Reliability
              </span>
              <span className="font-mono tabular-nums text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                {estimate.onTimeProbability}%
              </span>
            </div>
          </div>

          {originId === destinationId ? (
            <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
              Origin and destination hubs must be different locations.
            </p>
          ) : (
            <button
              type="submit"
              className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition-colors"
            >
              <Route className="w-4 h-4" />
              <span>Dispatch Planned Route to Fleet</span>
            </button>
          )}
        </form>

        <div className="col-span-7 space-y-4">
          <RouteMapCanvas
            hubs={hubs}
            routes={existingRoutes}
            selectedRouteId={null}
            onSelectRoute={() => {}}
            heightClass="h-[460px]"
            previewSegment={{
              originId,
              destinationId,
              waypointIds:
                waypointId && waypointId !== originId && waypointId !== destinationId
                  ? [waypointId]
                  : [],
            }}
          />

          <div className="rq-card rounded-xl p-5 grid grid-cols-3 gap-6">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-cyan-500/15 border border-cyan-500/25">
                <MapPin className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Planned Stop Sequence
                </p>
                <p className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                  {estimate.stopHubs.map((h) => h.code).join(' → ')}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-amber-500/15 border border-amber-500/25">
                <Fuel className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Fuel &amp; Toll Breakdown
                </p>
                <p className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                  ${estimate.fuelCostUsd} fuel · ${estimate.tollCostUsd} tolls
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-emerald-500/15 border border-emerald-500/25">
                {vehicleType === 'Electric Box' ? (
                  <Zap className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Truck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                )}
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Projected Economy
                </p>
                <p className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                  {estimate.mpg} MPG eq. · {loadFactorPct}% load
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
