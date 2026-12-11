import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  DollarSign,
  Fuel,
  Gauge,
  Plus,
  Zap,
} from 'lucide-react';
import {
  FleetVehicle,
  FuelTransaction,
} from '../../types/routeiq';

// -----------------------------------------------------------------------------
// MODULE 9: FUEL MANAGEMENT
// -----------------------------------------------------------------------------
interface FuelManagementViewProps {
  transactions: FuelTransaction[];
  vehicles: FleetVehicle[];
  onAddTransaction: (tx: FuelTransaction) => void;
}

export const FuelManagementView: React.FC<FuelManagementViewProps> = ({
  transactions,
  vehicles,
  onAddTransaction,
}) => {
  const [showAdd, setShowAdd] = useState(false);
  const [vehicleId, setVehicleId] = useState(vehicles[0]?.id ?? 'TRK-882');
  const [stationCity, setStationCity] = useState('Columbus, OH');
  const [volume, setVolume] = useState(110);
  const [totalCost, setTotalCost] = useState(418);

  const dieselTx = transactions.filter((t) => t.unitLabel === 'gal');
  const totalGallons = dieselTx.reduce((s, t) => s + t.volumeUnits, 0);
  const totalSpend = transactions.reduce((s, t) => s + t.totalCostUsd, 0);
  const avgMpg =
    transactions.reduce((s, t) => s + t.efficiencyMpg, 0) /
    Math.max(1, transactions.length);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const v = vehicles.find((item) => item.id === vehicleId);
    const isEv = v?.vehicleType === 'Electric Box';
    onAddTransaction({
      id: `FUL-${7722 + transactions.length}`,
      vehicleId,
      driverName: v?.driverName ?? 'Fleet Driver',
      stationCity: stationCity.trim() || 'Chicago, IL',
      fuelType: isEv ? 'DC Fast Charge (kWh)' : 'Ultra-Low Sulfur Diesel',
      volumeUnits: Number(volume) || 100,
      unitLabel: isEv ? 'kWh' : 'gal',
      totalCostUsd: Number(totalCost) || 350,
      efficiencyMpg: v?.avgMpgOrMpge ?? 7.2,
      timestamp: 'Just Now',
    });
    setShowAdd(false);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-5">
        <div className="rq-kpi-cyan rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Recent Fuel &amp; Charge Spend
            </span>
            <div className="p-1.5 rounded-md bg-cyan-500/15">
              <Fuel className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            </div>
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            ${totalSpend.toLocaleString()}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {transactions.length} verified card &amp; depot logs
          </p>
        </div>

        <div className="rq-kpi-amber rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Diesel Volume
            </span>
            <div className="p-1.5 rounded-md bg-amber-500/15">
              <DollarSign className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            </div>
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {totalGallons.toFixed(1)} gal
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Avg $3.86/gal ULSD network rate
          </p>
        </div>

        <div className="rq-kpi-emerald rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Fleet Average Economy
            </span>
            <div className="p-1.5 rounded-md bg-emerald-500/15">
              <Zap className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {avgMpg.toFixed(1)} MPG eq.
          </p>
          <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">
            +0.4 MPG above static target
          </p>
        </div>

        <div className="rq-kpi-purple rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Flagged Burn Anomalies
            </span>
            <div className="p-1.5 rounded-md bg-rose-500/15">
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            </div>
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {transactions.filter((t) => t.flaggedAnomaly).length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Headwind grade variance detected
          </p>
        </div>
      </div>

      {showAdd && (
        <form
          onSubmit={handleCreate}
          className="rq-card rounded-xl p-5 grid grid-cols-5 gap-4 items-end"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Vehicle Unit
            </label>
            <select
              value={vehicleId}
              onChange={(e) => setVehicleId(e.target.value)}
              className="w-full h-9 px-3 text-sm rq-input rounded-lg"
            >
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.id}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Station City
            </label>
            <input
              type="text"
              value={stationCity}
              onChange={(e) => setStationCity(e.target.value)}
              className="w-full h-9 px-3 text-sm rq-input rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Volume (gal / kWh)
            </label>
            <input
              type="number"
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="w-full h-9 px-3 text-sm font-mono rq-input rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Total Cost ($)
            </label>
            <input
              type="number"
              value={totalCost}
              onChange={(e) => setTotalCost(Number(e.target.value))}
              className="w-full h-9 px-3 text-sm font-mono rq-input rounded-lg"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 h-9 px-3 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-lg"
            >
              Log Entry
            </button>
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="h-9 px-3 border border-slate-300 dark:border-slate-600 text-xs rounded-lg text-slate-600 dark:text-slate-300"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="rq-card rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700/70 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Fuel &amp; Charging Transaction Ledger
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Fleet fuel card receipts and depot DC fast-charging logs
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-lg"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Log Fuel Transaction</span>
          </button>
        </div>

        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-100/80 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700/70 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <th className="py-3 px-4">Transaction</th>
              <th className="py-3 px-4">Unit &amp; Driver</th>
              <th className="py-3 px-4">Station &amp; Energy Type</th>
              <th className="py-3 px-4 text-right">Volume</th>
              <th className="py-3 px-4 text-right">Economy</th>
              <th className="py-3 px-4 text-right">Total Cost</th>
              <th className="py-3 px-4 text-right">Timestamp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/60 text-sm">
            {transactions.map((tx) => (
              <tr
                key={tx.id}
                className="hover:bg-slate-100/70 dark:hover:bg-slate-800/60 transition-colors"
              >
                <td className="py-3 px-4 font-mono font-semibold text-slate-900 dark:text-white">
                  {tx.id}
                  {tx.flaggedAnomaly && (
                    <span className="block text-[11px] font-sans font-semibold text-rose-600 dark:text-rose-400">
                      MPG Variance Alert
                    </span>
                  )}
                </td>
                <td className="py-3 px-4">
                  <span className="font-mono font-semibold text-slate-900 dark:text-white">
                    {tx.vehicleId}
                  </span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">
                    {tx.driverName}
                  </span>
                </td>
                <td className="py-3 px-4">
                  <span className="font-medium text-slate-900 dark:text-white block">
                    {tx.stationCity}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {tx.fuelType}
                  </span>
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                  {tx.volumeUnits.toFixed(1)} {tx.unitLabel}
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                  {tx.efficiencyMpg.toFixed(1)} MPG
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                  ${tx.totalCostUsd.toLocaleString()}
                </td>
                <td className="py-3 px-4 text-right font-mono text-xs text-slate-500 dark:text-slate-400">
                  {tx.timestamp}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// -----------------------------------------------------------------------------
// MODULE 10: VEHICLE PERFORMANCE
// -----------------------------------------------------------------------------
interface VehiclePerformanceViewProps {
  vehicles: FleetVehicle[];
}

export const VehiclePerformanceView: React.FC<VehiclePerformanceViewProps> = ({
  vehicles,
}) => {
  const sortedByUtil = useMemo(
    () => [...vehicles].sort((a, b) => b.utilizationPct - a.utilizationPct),
    [vehicles]
  );

  const avgIdle = (
    vehicles.reduce((s, v) => s + v.idleTimePct, 0) / Math.max(1, vehicles.length)
  ).toFixed(1);
  const avgUtil = Math.round(
    vehicles.reduce((s, v) => s + v.utilizationPct, 0) / Math.max(1, vehicles.length)
  );
  const totalHarsh = vehicles.reduce((s, v) => s + v.harshEvents30d, 0);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-5">
        <div className="rq-kpi-blue rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Mean Utilization
            </span>
            <div className="p-1.5 rounded-md bg-blue-500/15">
              <Activity className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {avgUtil}%
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Rolling 30-day active duty ratio
          </p>
        </div>

        <div className="rq-kpi-amber rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Average Idle Time
            </span>
            <div className="p-1.5 rounded-md bg-amber-500/15">
              <Gauge className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            </div>
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {avgIdle}%
          </p>
          <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">
            Within 8% enterprise target
          </p>
        </div>

        <div className="rq-kpi-purple rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Harsh Braking / Accel (30d)
            </span>
            <div className="p-1.5 rounded-md bg-rose-500/15">
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            </div>
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {totalHarsh} events
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Across {vehicles.length} tracked units
          </p>
        </div>

        <div className="rq-kpi-emerald rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              EV Fleet Efficiency
            </span>
            <div className="p-1.5 rounded-md bg-emerald-500/15">
              <Zap className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            11.4 MPGe
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            1.5% avg idle overhead
          </p>
        </div>
      </div>

      <div className="rq-card rounded-xl p-5">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-700/70 mb-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Unit Telemetry &amp; Efficiency Ranking
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Comparative utilization, fuel economy, idle ratio, and telematics events
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-100/80 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700/70 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Unit</th>
                <th className="py-3 px-4">Model &amp; Class</th>
                <th className="py-3 px-4">Utilization</th>
                <th className="py-3 px-4 text-right">Economy</th>
                <th className="py-3 px-4 text-right">Idle Ratio</th>
                <th className="py-3 px-4 text-right">Harsh Events (30d)</th>
                <th className="py-3 px-4 text-right">Next PM Service</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/60 text-sm">
              {sortedByUtil.map((v) => (
                <tr
                  key={v.id}
                  className="hover:bg-slate-100/70 dark:hover:bg-slate-800/60 transition-colors"
                >
                  <td className="py-3 px-4 font-mono font-semibold text-slate-900 dark:text-white">
                    {v.id}
                  </td>
                  <td className="py-3 px-4">
                    <span className="font-medium text-slate-900 dark:text-white">
                      {v.makeModel}
                    </span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">
                      {v.vehicleType} · {v.homeHubCode}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5 w-36">
                      <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            v.utilizationPct >= 90
                              ? 'bg-emerald-500'
                              : v.utilizationPct >= 82
                                ? 'bg-blue-600'
                                : 'bg-amber-500'
                          }`}
                          style={{ width: `${v.utilizationPct}%` }}
                        />
                      </div>
                      <span className="font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-white">
                        {v.utilizationPct}%
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                    {v.avgMpgOrMpge.toFixed(1)} MPG
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    <span
                      className={
                        v.idleTimePct > 9
                          ? 'text-rose-600 dark:text-rose-400 font-semibold'
                          : 'text-slate-700 dark:text-slate-300'
                      }
                    >
                      {v.idleTimePct.toFixed(1)}%
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                    {v.harshEvents30d}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300">
                    {v.nextServiceMiles === 0
                      ? 'In Bay'
                      : `${v.nextServiceMiles.toLocaleString()} mi`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
