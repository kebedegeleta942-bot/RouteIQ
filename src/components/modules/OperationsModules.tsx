import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  Package,
  Phone,
  ShieldCheck,
  Thermometer,
  Truck,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  CustomerDelivery,
  DeliveryStatus,
  DriverDutyStatus,
  FleetDriver,
} from '../../types/routeiq';

// -----------------------------------------------------------------------------
// MODULE 4: DRIVER MANAGEMENT
// -----------------------------------------------------------------------------
interface DriverManagementViewProps {
  drivers: FleetDriver[];
  searchQuery: string;
  onUpdateDriverStatus: (id: string, status: DriverDutyStatus) => void;
}

export const DriverManagementView: React.FC<DriverManagementViewProps> = ({
  drivers,
  searchQuery,
  onUpdateDriverStatus,
}) => {
  const [dutyFilter, setDutyFilter] = useState<'All' | DriverDutyStatus>('All');
  const [selectedDriverId, setSelectedDriverId] = useState<string>(drivers[0]?.id ?? '');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return drivers.filter((d) => {
      if (dutyFilter !== 'All' && d.status !== dutyFilter) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.id.toLowerCase().includes(q) ||
        d.homeHubCode.toLowerCase().includes(q) ||
        (d.assignedVehicleId ?? '').toLowerCase().includes(q)
      );
    });
  }, [drivers, dutyFilter, searchQuery]);

  const selectedDriver =
    filtered.find((d) => d.id === selectedDriverId) || filtered[0] || null;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-5">
        <div className="rq-kpi-purple rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Active Roster
            </span>
            <div className="p-1.5 rounded-md bg-purple-500/15">
              <Users className="w-4 h-4 text-purple-600 dark:text-purple-400" />
            </div>
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {drivers.length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            CDL-A &amp; CDL-B certified drivers
          </p>
        </div>

        <div className="rq-kpi-blue rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              On Duty - Driving
            </span>
            <div className="p-1.5 rounded-md bg-blue-500/15">
              <Truck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {drivers.filter((d) => d.status === 'On Duty - Driving').length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Currently operating corridors
          </p>
        </div>

        <div className="rq-kpi-emerald rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Available for Dispatch
            </span>
            <div className="p-1.5 rounded-md bg-emerald-500/15">
              <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {drivers.filter((d) => d.status === 'Available').length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Full 10+ hr HOS clock ready
          </p>
        </div>

        <div className="rq-kpi-cyan rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Fleet Safety Score
            </span>
            <div className="p-1.5 rounded-md bg-cyan-500/15">
              <ShieldCheck className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            </div>
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {(
              drivers.reduce((s, d) => s + d.safetyScore, 0) / Math.max(1, drivers.length)
            ).toFixed(1)}
            /100
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            ELD telematics compliance
          </p>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-6 items-start">
        <div className="col-span-8 rq-card rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700/70 flex items-center justify-between">
            <div className="flex items-center gap-1 rq-card-elevated p-1 rounded-lg">
              {(
                ['All', 'On Duty - Driving', 'Available', 'Sleeper Berth', 'Off Duty'] as const
              ).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setDutyFilter(st)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    dutyFilter === st
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
              {filtered.length} drivers
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100/80 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700/70 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Driver</th>
                  <th className="py-3 px-4">Duty Status</th>
                  <th className="py-3 px-4">Assigned Unit</th>
                  <th className="py-3 px-4">HOS Remaining</th>
                  <th className="py-3 px-4 text-right">Safety</th>
                  <th className="py-3 px-4 text-right">On-Time</th>
                  <th className="py-3 px-4 text-right">Update Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/60 text-sm">
                {filtered.map((d) => {
                  const active = selectedDriver?.id === d.id;
                  const hosPct = Math.round((d.hosRemainingHours / 11) * 100);
                  return (
                    <tr
                      key={d.id}
                      onClick={() => setSelectedDriverId(d.id)}
                      className={`cursor-pointer transition-colors ${
                        active
                          ? 'bg-blue-50/70 dark:bg-blue-950/35'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="font-medium text-slate-900 dark:text-white">
                          {d.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                          {d.id} · {d.licenseClass} · {d.homeHubCode}
                        </p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold ${
                            d.status === 'On Duty - Driving'
                              ? 'text-blue-700 dark:text-blue-400'
                              : d.status === 'Available'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {d.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-800 dark:text-slate-200">
                        {d.assignedVehicleId ?? '—'}
                        {d.activeRouteId ? ` · ${d.activeRouteId}` : ''}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2 w-28">
                          <div className="flex-1 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                d.hosRemainingHours < 5
                                  ? 'bg-amber-500'
                                  : 'bg-emerald-500'
                              }`}
                              style={{ width: `${hosPct}%` }}
                            />
                          </div>
                          <span className="font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300">
                            {d.hosRemainingHours}h
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-white">
                        {d.safetyScore}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                        {d.onTimePct}%
                      </td>
                      <td
                        className="py-3 px-4 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <select
                          aria-label={`Change duty status for ${d.name}`}
                          value={d.status}
                          onChange={(e) =>
                            onUpdateDriverStatus(d.id, e.target.value as DriverDutyStatus)
                          }
                          className="h-7 px-2 text-xs rq-input rounded-md"
                        >
                          <option value="On Duty - Driving">On Duty - Driving</option>
                          <option value="Available">Available</option>
                          <option value="Sleeper Berth">Sleeper Berth</option>
                          <option value="Off Duty">Off Duty</option>
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="col-span-4 rq-card rounded-xl p-5">
          {selectedDriver ? (
            <div className="space-y-4">
              <div className="pb-4 border-b border-slate-200 dark:border-slate-700/70">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                    {selectedDriver.id} · {selectedDriver.licenseClass}
                  </span>
                  <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                    {selectedDriver.status}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-1">
                  {selectedDriver.name}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-1">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  {selectedDriver.phone}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg rq-card-elevated">
                  <span className="text-slate-500 dark:text-slate-400 block">
                    Endorsements
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white mt-0.5 block">
                    {selectedDriver.endorsements}
                  </span>
                </div>
                <div className="p-3 rounded-lg rq-card-elevated">
                  <span className="text-slate-500 dark:text-slate-400 block">
                    30-Day Mileage
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white mt-0.5 block">
                    {selectedDriver.milesDriven30d.toLocaleString()} mi
                  </span>
                </div>
                <div className="p-3 rounded-lg rq-card-elevated">
                  <span className="text-slate-500 dark:text-slate-400 block">
                    HOS Clock Left
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white mt-0.5 block">
                    {selectedDriver.hosRemainingHours} hrs / 11 hrs
                  </span>
                </div>
                <div className="p-3 rounded-lg rq-card-elevated">
                  <span className="text-slate-500 dark:text-slate-400 block">
                    Base Hub
                  </span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5 block">
                    {selectedDriver.homeHubCode}
                  </span>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};

// -----------------------------------------------------------------------------
// MODULE 5: DELIVERY MANAGEMENT
// -----------------------------------------------------------------------------
interface DeliveryManagementViewProps {
  deliveries: CustomerDelivery[];
  searchQuery: string;
  onUpdateDeliveryStatus: (id: string, status: DeliveryStatus) => void;
  onJumpToRoute: (routeId: string) => void;
}

export const DeliveryManagementView: React.FC<DeliveryManagementViewProps> = ({
  deliveries,
  searchQuery,
  onUpdateDeliveryStatus,
  onJumpToRoute,
}) => {
  const [statusFilter, setStatusFilter] = useState<'All' | DeliveryStatus>('All');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return deliveries.filter((d) => {
      if (statusFilter !== 'All' && d.status !== statusFilter) return false;
      if (!q) return true;
      return (
        d.id.toLowerCase().includes(q) ||
        d.trackingNumber.toLowerCase().includes(q) ||
        d.customerName.toLowerCase().includes(q) ||
        d.cargoSummary.toLowerCase().includes(q) ||
        d.originCity.toLowerCase().includes(q) ||
        d.destinationCity.toLowerCase().includes(q)
      );
    });
  }, [deliveries, statusFilter, searchQuery]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-5">
        <div className="rq-kpi-cyan rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Active Shipments
            </span>
            <div className="p-1.5 rounded-md bg-cyan-500/15">
              <Package className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            </div>
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {deliveries.length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Enterprise B2B freight manifests
          </p>
        </div>

        <div className="rq-kpi-emerald rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Cold-Chain Critical
            </span>
            <div className="p-1.5 rounded-md bg-emerald-500/15">
              <Thermometer className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {deliveries.filter((d) => d.priority === 'Cold-Chain Critical').length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Active temperature validation
          </p>
        </div>

        <div className="rq-kpi-amber rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              SLA At Risk
            </span>
            <div className="p-1.5 rounded-md bg-rose-500/15">
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            </div>
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {deliveries.filter((d) => d.status === 'At Risk').length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Corridor delay mitigation active
          </p>
        </div>

        <div className="rq-kpi-blue rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Total Payload Weight
            </span>
            <div className="p-1.5 rounded-md bg-blue-500/15">
              <Clock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {Math.round(
              deliveries.reduce((s, d) => s + d.weightLbs, 0) / 1000
            ).toLocaleString()}
            k lbs
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Across active corridor lanes
          </p>
        </div>
      </div>

      <div className="rq-card rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700/70 flex items-center justify-between">
          <div className="flex items-center gap-1 rq-card-elevated p-1 rounded-lg">
            {(
              ['All', 'In Transit', 'Out for Delivery', 'At Risk', 'Delivered'] as const
            ).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === st
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
            {filtered.length} manifests
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-100/80 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700/70 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Delivery ID</th>
                <th className="py-3 px-4">Customer &amp; Cargo</th>
                <th className="py-3 px-4">Lane</th>
                <th className="py-3 px-4">Temp / Priority</th>
                <th className="py-3 px-4 text-right">Weight</th>
                <th className="py-3 px-4">SLA Window</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/60 text-sm">
              {filtered.map((del) => (
                <tr
                  key={del.id}
                  className="hover:bg-slate-100/70 dark:hover:bg-slate-800/60 transition-colors"
                >
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">
                      {del.id}
                    </span>
                    <span className="block font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {del.trackingNumber}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-medium text-slate-900 dark:text-white">
                      {del.customerName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {del.cargoSummary}
                    </p>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap text-xs text-slate-700 dark:text-slate-300">
                    {del.originCity} → {del.destinationCity}
                    <button
                      type="button"
                      onClick={() => onJumpToRoute(del.routeId)}
                      className="block font-mono text-[11px] text-blue-600 dark:text-blue-400 hover:underline mt-0.5"
                    >
                      Track {del.routeId}
                    </button>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200 block">
                      {del.tempRequirement}
                    </span>
                    <span
                      className={`text-[11px] ${
                        del.priority === 'Cold-Chain Critical'
                          ? 'text-teal-600 dark:text-teal-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {del.priority}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                    {del.weightLbs.toLocaleString()} lbs
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {del.slaWindow}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span
                      className={`text-xs font-semibold ${
                        del.status === 'Delivered'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : del.status === 'At Risk'
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-blue-700 dark:text-blue-400'
                      }`}
                    >
                      {del.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    {del.status !== 'Delivered' ? (
                      <button
                        type="button"
                        onClick={() => onUpdateDeliveryStatus(del.id, 'Delivered')}
                        className="px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 rounded-md transition-colors"
                      >
                        Mark Delivered
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">POD Signed</span>
                    )}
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
