import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  CheckCircle2,
  Clock,
  DollarSign,
  Edit3,
  Eye,
  Fuel,
  Gauge,
  Info,
  MapPin,
  PauseCircle,
  Play,
  PlugZap,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sliders,
  X,
  Zap,
} from 'lucide-react';
import {
  ChargerSpeedCategory,
  ChargingSessionStatus,
  EvBatteryMonitorRecord,
  EvChargingSession,
  EvChargingStation,
  EvConnectorType,
  FleetVehicle,
  HybridVehicleEnergyRecord,
} from '../../types/routeiq';
import { ASSET_IMAGES, EvBatteryPackVisual, VehicleVisual } from '../FleetVisuals';

const CONNECTOR_TYPES: EvConnectorType[] = ['Type 1', 'Type 2', 'CCS', 'CHAdeMO', 'GB/T'];
const CHARGER_CATEGORIES: ChargerSpeedCategory[] = [
  'Level 1 AC',
  'Level 2 AC',
  'DC Fast Charging',
  'High-Power DC Charging',
];

function getSessionStatusStyle(status: ChargingSessionStatus) {
  switch (status) {
    case 'Charging':
      return 'text-cyan-600 dark:text-cyan-400 bg-cyan-500/15 border-cyan-500/30';
    case 'Connected':
      return 'text-blue-600 dark:text-blue-400 bg-blue-500/15 border-blue-500/30';
    case 'Completed':
      return 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/15 border-emerald-500/30';
    case 'Interrupted':
      return 'text-amber-600 dark:text-amber-400 bg-amber-500/15 border-amber-500/30';
    case 'Fault Detected':
      return 'text-rose-600 dark:text-rose-400 bg-rose-500/15 border-rose-500/30';
    case 'Available':
    default:
      return 'text-slate-600 dark:text-slate-300 bg-slate-500/15 border-slate-500/30';
  }
}

// -----------------------------------------------------------------------------
// 1. EV CHARGING MANAGEMENT
// -----------------------------------------------------------------------------
interface EvChargingManagementSectionProps {
  vehicles: FleetVehicle[];
  stations: EvChargingStation[];
  sessions: EvChargingSession[];
  autoSimulating: boolean;
  onToggleAutoSimulate: () => void;
  onStepSimulate: () => void;
  onCreateSession: (session: EvChargingSession) => void;
  onUpdateSessionStatus: (id: string, status: ChargingSessionStatus) => void;
}

export const EvChargingManagementSection: React.FC<EvChargingManagementSectionProps> = ({
  vehicles,
  stations,
  sessions,
  autoSimulating,
  onToggleAutoSimulate,
  onStepSimulate,
  onCreateSession,
  onUpdateSessionStatus,
}) => {
  const [statusFilter, setStatusFilter] = useState<'All' | ChargingSessionStatus>('All');
  const [showCreateModal, setShowCreateModal] = useState(false);

  const evCapableVehicles = useMemo(
    () => vehicles.filter((v) => v.fuelType === 'Electric' || v.fuelType === 'Hybrid'),
    [vehicles]
  );

  const [formState, setFormState] = useState({
    vehicleId: evCapableVehicles[0]?.id ?? 'EV-114',
    stationId: stations[0]?.id ?? 'STN-CHI-01',
    connectorType: 'CCS' as EvConnectorType,
    targetBatteryPct: 90,
  });

  const stats = useMemo(() => {
    const totalEvs = vehicles.filter((v) => v.fuelType === 'Electric').length;
    const activeSessions = sessions.filter(
      (s) => s.status === 'Charging' || s.status === 'Connected'
    ).length;
    const availableStations = stations.filter((st) => st.availablePorts > 0).length;
    const totalKwh = sessions.reduce((sum, s) => sum + s.energyDeliveredKwh, 0);
    const paidSessions = sessions.filter((s) => s.chargingCostUsd > 0);
    const avgCost =
      paidSessions.reduce((sum, s) => sum + s.chargingCostUsd, 0) /
      Math.max(1, paidSessions.length);
    const evs = vehicles.filter((v) => v.fuelType === 'Electric');
    const avgBattery = Math.round(
      evs.reduce((sum, v) => sum + v.fuelOrBatteryPct, 0) / Math.max(1, evs.length)
    );
    return { totalEvs, activeSessions, availableStations, totalKwh, avgCost, avgBattery };
  }, [vehicles, stations, sessions]);

  const filteredSessions = useMemo(() => {
    if (statusFilter === 'All') return sessions;
    return sessions.filter((s) => s.status === statusFilter);
  }, [sessions, statusFilter]);

  const handleSubmitNewSession = (e: React.FormEvent) => {
    e.preventDefault();
    const veh = evCapableVehicles.find((v) => v.id === formState.vehicleId) ?? evCapableVehicles[0];
    const stn = stations.find((s) => s.id === formState.stationId) ?? stations[0];
    if (!veh || !stn) return;

    const before = Math.min(85, Math.max(10, veh.fuelOrBatteryPct));
    const target = Math.max(before + 5, formState.targetBatteryPct);
    const newSession: EvChargingSession = {
      id: `CHG-${307 + sessions.length}`,
      vehicleId: veh.id,
      registrationNumber: veh.registrationNumber,
      vehicleModel: veh.makeModel,
      driverName: veh.driverName ?? 'Depot Operator',
      stationId: stn.id,
      stationName: stn.name,
      connectorType: formState.connectorType,
      batteryBeforePct: before,
      currentBatteryPct: before,
      targetBatteryPct: target,
      energyDeliveredKwh: 0,
      maxRateKw: stn.chargingSpeedKw,
      startTime: 'Just Now',
      estimatedCompletionTime: stn.chargingSpeedKw >= 150 ? '38 mins' : '2h 15m',
      chargingCostUsd: 0,
      status: 'Charging',
      isSimulated: true,
    };
    onCreateSession(newSession);
    setShowCreateModal(false);
  };

  return (
    <div className="space-y-6">
      {/* Simulated Telemetry Notice */}
      <div className="rq-card rounded-xl px-5 py-3.5 flex items-center justify-between gap-4 border border-cyan-500/30">
        <div className="flex items-center gap-3">
          <Info className="w-4 h-4 text-cyan-500 shrink-0" />
          <p className="text-xs text-slate-700 dark:text-slate-200">
            <span className="font-semibold">Simulated Charging Operations:</span> Progress bars,
            kWh delivery, and station statuses below run in local frontend simulation state and do
            not connect to physical charger hardware.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onStepSimulate}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg rq-card-elevated text-xs font-semibold text-cyan-600 dark:text-cyan-400 hover:border-cyan-500/50 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Simulate +5% Progress</span>
          </button>
          <button
            type="button"
            onClick={onToggleAutoSimulate}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              autoSimulating
                ? 'bg-emerald-600 text-white'
                : 'rq-card-elevated text-slate-700 dark:text-slate-200'
            }`}
          >
            <Play className="w-3.5 h-3.5" />
            <span>{autoSimulating ? 'Auto-Simulation Running' : 'Start Auto-Simulate'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Charging Session</span>
          </button>
        </div>
      </div>

      {/* 6 EV Charging Dashboard KPIs */}
      <div className="grid grid-cols-6 gap-4">
        {[
          { label: 'Total Electric Vehicles', value: `${stats.totalEvs}`, sub: 'Fully electric fleet', tone: 'rq-kpi-cyan', icon: Zap, color: 'text-cyan-500' },
          { label: 'Active Sessions', value: `${stats.activeSessions}`, sub: 'Charging or connected', tone: 'rq-kpi-blue', icon: PlugZap, color: 'text-blue-500' },
          { label: 'Available Stations', value: `${stats.availableStations} / ${stations.length}`, sub: 'With open ports', tone: 'rq-kpi-emerald', icon: MapPin, color: 'text-emerald-500' },
          { label: 'Energy Delivered', value: `${stats.totalKwh.toFixed(1)} kWh`, sub: 'Simulated session total', tone: 'rq-kpi-purple', icon: BatteryCharging, color: 'text-violet-500' },
          { label: 'Avg. Charging Cost', value: `$${stats.avgCost.toFixed(2)}`, sub: 'Per paid session', tone: 'rq-kpi-amber', icon: DollarSign, color: 'text-amber-500' },
          { label: 'Avg. EV Battery', value: `${stats.avgBattery}%`, sub: 'Across electric units', tone: 'rq-kpi-cyan', icon: Gauge, color: 'text-cyan-500' },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className={`${kpi.tone} rounded-xl p-4`}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  {kpi.label}
                </span>
                <Icon className={`w-4 h-4 ${kpi.color}`} />
              </div>
              <p className="font-mono tabular-nums text-xl font-bold text-slate-900 dark:text-white">
                {kpi.value}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{kpi.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Status Filters */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            ['All', 'Available', 'Connected', 'Charging', 'Completed', 'Interrupted', 'Fault Detected'] as const
          ).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                statusFilter === st
                  ? 'bg-blue-600 text-white'
                  : 'rq-card-elevated text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
        <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
          {filteredSessions.length} session{filteredSessions.length === 1 ? '' : 's'}
        </span>
      </div>

      {/* Interactive Charging Operations Cards */}
      <div className="grid grid-cols-2 gap-6">
        {filteredSessions.map((sess) => {
          const vehicle = vehicles.find((v) => v.id === sess.vehicleId);
          const progressWidth = Math.min(100, Math.max(0, sess.currentBatteryPct));
          return (
            <div key={sess.id} className="rq-card rounded-2xl overflow-hidden flex flex-col">
              <div className="grid grid-cols-12 border-b border-slate-200/70 dark:border-slate-700/60">
                <div className="col-span-5 relative h-44 bg-slate-900">
                  {vehicle ? (
                    <VehicleVisual
                      category={vehicle.category}
                      customImageUrl={vehicle.customImageUrl ?? ASSET_IMAGES.evChargingCar}
                      alt={sess.vehicleModel}
                      className="w-full h-full"
                    />
                  ) : (
                    <img
                      src={ASSET_IMAGES.evChargingCar}
                      alt={sess.vehicleModel}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  )}
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(11,17,32,0.08) 35%, rgba(11,17,32,0.88) 100%)',
                    }}
                  />
                  <div className="absolute bottom-2.5 left-3 right-3">
                    <p className="font-mono text-[11px] text-cyan-300">
                      {sess.id} · {sess.registrationNumber}
                    </p>
                    <p className="text-xs font-bold text-white truncate">{sess.vehicleModel}</p>
                  </div>
                </div>

                <div className="col-span-7 p-4 flex flex-col justify-between">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">
                        {sess.stationName}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Driver: {sess.driverName} · Connector: <span className="font-mono font-semibold text-cyan-600 dark:text-cyan-400">{sess.connectorType}</span>
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold whitespace-nowrap ${getSessionStatusStyle(
                        sess.status
                      )}`}
                    >
                      {sess.status}
                    </span>
                  </div>

                  {/* Battery SoC Progress */}
                  <div className="my-2">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="text-slate-500 dark:text-slate-400">
                        Before <span className="font-mono">{sess.batteryBeforePct}%</span> → Current{' '}
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          {sess.currentBatteryPct}%
                        </span>
                      </span>
                      <span className="font-mono text-[11px] text-cyan-600 dark:text-cyan-400">
                        Target {sess.targetBatteryPct}%
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          sess.status === 'Fault Detected'
                            ? 'bg-rose-500'
                            : sess.status === 'Interrupted'
                              ? 'bg-amber-500'
                              : sess.status === 'Completed'
                                ? 'bg-emerald-500'
                                : 'bg-gradient-to-r from-blue-500 to-cyan-400'
                        }`}
                        style={{ width: `${progressWidth}%` }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/60 text-[11px]">
                    <div>
                      <p className="text-slate-500 dark:text-slate-400">Delivered</p>
                      <p className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                        {sess.energyDeliveredKwh.toFixed(1)} kWh
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500 dark:text-slate-400">Start</p>
                      <p className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                        {sess.startTime}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500 dark:text-slate-400">Est. Finish</p>
                      <p className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                        {sess.estimatedCompletionTime}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500 dark:text-slate-400">Cost</p>
                      <p className="font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                        ${sess.chargingCostUsd.toFixed(2)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Footer */}
              <div className="px-4 py-2.5 bg-slate-100/50 dark:bg-slate-900/50 flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  Simulated Rate: {sess.maxRateKw} kW
                </span>
                <div className="flex items-center gap-2">
                  {sess.status !== 'Charging' && sess.status !== 'Completed' && (
                    <button
                      type="button"
                      onClick={() => onUpdateSessionStatus(sess.id, 'Charging')}
                      className="px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold cursor-pointer"
                    >
                      Start / Resume
                    </button>
                  )}
                  {sess.status === 'Charging' && (
                    <button
                      type="button"
                      onClick={() => onUpdateSessionStatus(sess.id, 'Interrupted')}
                      className="px-2.5 py-1 rounded-md rq-card-elevated text-amber-600 dark:text-amber-400 text-[11px] font-semibold cursor-pointer"
                    >
                      Interrupt
                    </button>
                  )}
                  {sess.status !== 'Completed' && (
                    <button
                      type="button"
                      onClick={() => onUpdateSessionStatus(sess.id, 'Completed')}
                      className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                    >
                      Complete
                    </button>
                  )}
                  {sess.status !== 'Fault Detected' ? (
                    <button
                      type="button"
                      onClick={() => onUpdateSessionStatus(sess.id, 'Fault Detected')}
                      className="px-2.5 py-1 rounded-md rq-card-elevated text-rose-600 dark:text-rose-400 text-[11px] font-semibold cursor-pointer"
                    >
                      Simulate Fault
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onUpdateSessionStatus(sess.id, 'Available')}
                      className="px-2.5 py-1 rounded-md rq-card-elevated text-slate-700 dark:text-slate-200 text-[11px] font-semibold cursor-pointer"
                    >
                      Reset Bay
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create Charging Session Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-6">
          <div className="rq-card rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl border border-slate-700">
            <div className="px-6 py-4 border-b border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Create Simulated EV Charging Session
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-lg rq-card-elevated text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitNewSession} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Electric / Hybrid Vehicle
                </label>
                <select
                  value={formState.vehicleId}
                  onChange={(e) => setFormState((f) => ({ ...f, vehicleId: e.target.value }))}
                  className="w-full h-10 px-3 text-xs rq-input rounded-lg"
                >
                  {evCapableVehicles.map((v) => (
                    <option key={v.id} value={v.id} className="dark:bg-[#111827]">
                      {v.id} · {v.makeModel} ({v.fuelOrBatteryPct}%)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Charging Station
                </label>
                <select
                  value={formState.stationId}
                  onChange={(e) => setFormState((f) => ({ ...f, stationId: e.target.value }))}
                  className="w-full h-10 px-3 text-xs rq-input rounded-lg"
                >
                  {stations.map((st) => (
                    <option key={st.id} value={st.id} className="dark:bg-[#111827]">
                      {st.name} ({st.availablePorts} ports free · {st.chargingSpeedKw} kW)
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Connector Type
                  </label>
                  <select
                    value={formState.connectorType}
                    onChange={(e) =>
                      setFormState((f) => ({ ...f, connectorType: e.target.value as EvConnectorType }))
                    }
                    className="w-full h-10 px-3 text-xs rq-input rounded-lg"
                  >
                    {CONNECTOR_TYPES.map((c) => (
                      <option key={c} value={c} className="dark:bg-[#111827]">
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Target Battery (%)
                  </label>
                  <input
                    type="number"
                    min={50}
                    max={100}
                    value={formState.targetBatteryPct}
                    onChange={(e) =>
                      setFormState((f) => ({ ...f, targetBatteryPct: Number(e.target.value) }))
                    }
                    className="w-full h-10 px-3 text-xs font-mono rq-input rounded-lg"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-lg rq-card-elevated text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-600 text-white text-xs font-semibold cursor-pointer"
                >
                  Start Simulated Session
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

// -----------------------------------------------------------------------------
// 2. EV CHARGING STATION MANAGEMENT
// -----------------------------------------------------------------------------
interface EvStationManagementSectionProps {
  stations: EvChargingStation[];
  sessions: EvChargingSession[];
  onAddStation: (station: EvChargingStation) => void;
  onUpdateStation: (station: EvChargingStation) => void;
}

export const EvStationManagementSection: React.FC<EvStationManagementSectionProps> = ({
  stations,
  sessions,
  onAddStation,
  onUpdateStation,
}) => {
  const [speedFilter, setSpeedFilter] = useState<'All' | ChargerSpeedCategory>('All');
  const [connectorFilter, setConnectorFilter] = useState<'All' | EvConnectorType>('All');
  const [editingStation, setEditingStation] = useState<EvChargingStation | null>(null);
  const [detailStation, setDetailStation] = useState<EvChargingStation | null>(null);
  const [showAddStation, setShowAddStation] = useState(false);

  const [stationDraft, setStationDraft] = useState<{
    name: string;
    location: string;
    hubCode: string;
    totalPorts: number;
    chargingSpeedKw: number;
    speedCategory: ChargerSpeedCategory;
    connectorTypes: EvConnectorType[];
    operationalStatus: EvChargingStation['operationalStatus'];
  }>({
    name: '',
    location: '',
    hubCode: 'SEA-01',
    totalPorts: 8,
    chargingSpeedKw: 180,
    speedCategory: 'DC Fast Charging',
    connectorTypes: ['CCS', 'Type 2'],
    operationalStatus: 'Operational',
  });

  const filteredStations = useMemo(() => {
    return stations.filter((s) => {
      if (speedFilter !== 'All' && s.speedCategory !== speedFilter) return false;
      if (connectorFilter !== 'All' && !s.connectorTypes.includes(connectorFilter)) return false;
      return true;
    });
  }, [stations, speedFilter, connectorFilter]);

  const openEditModal = (st: EvChargingStation) => {
    setEditingStation(st);
    setStationDraft({
      name: st.name,
      location: st.location,
      hubCode: st.hubCode,
      totalPorts: st.totalPorts,
      chargingSpeedKw: st.chargingSpeedKw,
      speedCategory: st.speedCategory,
      connectorTypes: st.connectorTypes,
      operationalStatus: st.operationalStatus,
    });
  };

  const openAddModal = () => {
    setEditingStation(null);
    setStationDraft({
      name: '',
      location: '',
      hubCode: 'SEA-01',
      totalPorts: 8,
      chargingSpeedKw: 180,
      speedCategory: 'DC Fast Charging',
      connectorTypes: ['CCS', 'Type 2'],
      operationalStatus: 'Operational',
    });
    setShowAddStation(true);
  };

  const toggleConnectorInDraft = (c: EvConnectorType) => {
    setStationDraft((prev) => {
      const exists = prev.connectorTypes.includes(c);
      if (exists && prev.connectorTypes.length === 1) return prev;
      return {
        ...prev,
        connectorTypes: exists
          ? prev.connectorTypes.filter((item) => item !== c)
          : [...prev.connectorTypes, c],
      };
    });
  };

  const handleSaveStation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stationDraft.name.trim()) return;
    if (editingStation) {
      const total = Math.max(1, stationDraft.totalPorts);
      const occupied = Math.min(editingStation.occupiedPorts, total);
      onUpdateStation({
        ...editingStation,
        ...stationDraft,
        totalPorts: total,
        occupiedPorts: occupied,
        availablePorts: total - occupied,
      });
      setEditingStation(null);
    } else {
      const total = Math.max(1, stationDraft.totalPorts);
      onAddStation({
        id: `STN-${stationDraft.hubCode}-${stations.length + 1}`,
        name: stationDraft.name.trim(),
        location: stationDraft.location.trim() || `${stationDraft.hubCode} Fleet Terminal`,
        hubCode: stationDraft.hubCode,
        totalPorts: total,
        availablePorts: total,
        occupiedPorts: 0,
        chargingSpeedKw: stationDraft.chargingSpeedKw,
        speedCategory: stationDraft.speedCategory,
        connectorTypes: stationDraft.connectorTypes,
        operationalStatus: stationDraft.operationalStatus,
        imageUrl: ASSET_IMAGES.evHubStation,
        recentSessionCount: 0,
      });
      setShowAddStation(false);
    }
  };

  const adjustPorts = (st: EvChargingStation, deltaAvailable: number) => {
    const nextAvailable = Math.min(st.totalPorts, Math.max(0, st.availablePorts + deltaAvailable));
    onUpdateStation({
      ...st,
      availablePorts: nextAvailable,
      occupiedPorts: st.totalPorts - nextAvailable,
    });
  };

  return (
    <div className="space-y-6">
      <div className="rq-card rounded-xl p-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-wrap">
          <select
            aria-label="Filter by charger category"
            value={speedFilter}
            onChange={(e) => setSpeedFilter(e.target.value as typeof speedFilter)}
            className="h-9 px-3 text-xs rq-input rounded-lg"
          >
            <option value="All" className="dark:bg-[#111827]">All Charger Categories</option>
            {CHARGER_CATEGORIES.map((cat) => (
              <option key={cat} value={cat} className="dark:bg-[#111827]">
                {cat}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by connector type"
            value={connectorFilter}
            onChange={(e) => setConnectorFilter(e.target.value as typeof connectorFilter)}
            className="h-9 px-3 text-xs rq-input rounded-lg"
          >
            <option value="All" className="dark:bg-[#111827]">All Connector Types</option>
            {CONNECTOR_TYPES.map((c) => (
              <option key={c} value={c} className="dark:bg-[#111827]">
                {c}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-600 text-white text-xs font-semibold cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Register Charging Station</span>
        </button>
      </div>

      <div className="grid grid-cols-3 gap-6">
        {filteredStations.map((st) => (
          <div key={st.id} className="rq-card rounded-2xl overflow-hidden flex flex-col justify-between">
            <div>
              <div className="relative h-44 w-full overflow-hidden bg-slate-900">
                <img
                  src={st.imageUrl}
                  alt={st.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(11,17,32,0.10) 35%, rgba(11,17,32,0.90) 100%)',
                  }}
                />
                <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between">
                  <div>
                    <p className="font-mono text-[11px] text-cyan-300">
                      {st.id} · {st.speedCategory}
                    </p>
                    <h4 className="text-base font-bold text-white mt-0.5">{st.name}</h4>
                  </div>
                </div>
              </div>

              <div className="p-5 space-y-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-cyan-500" />
                    {st.location}
                  </span>
                  <span
                    className={`font-semibold ${
                      st.operationalStatus === 'Operational'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : st.operationalStatus === 'High Demand'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {st.operationalStatus}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center rq-card-elevated rounded-xl p-3">
                  <div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Total Ports</p>
                    <p className="font-mono tabular-nums text-base font-bold text-slate-900 dark:text-white">
                      {st.totalPorts}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Available</p>
                    <p className="font-mono tabular-nums text-base font-bold text-emerald-600 dark:text-emerald-400">
                      {st.availablePorts}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Occupied</p>
                    <p className="font-mono tabular-nums text-base font-bold text-blue-600 dark:text-cyan-400">
                      {st.occupiedPorts}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">
                    Speed: <span className="font-mono font-semibold text-slate-900 dark:text-white">{st.chargingSpeedKw} kW</span>
                  </span>
                  <span className="font-mono text-slate-700 dark:text-slate-300">
                    {st.connectorTypes.join(' · ')}
                  </span>
                </div>
              </div>
            </div>

            <div className="px-5 py-3 border-t border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between bg-slate-100/40 dark:bg-slate-900/40">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => adjustPorts(st, 1)}
                  className="px-2 py-1 rounded rq-card-elevated text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 cursor-pointer"
                >
                  + Free Port
                </button>
                <button
                  type="button"
                  onClick={() => adjustPorts(st, -1)}
                  className="px-2 py-1 rounded rq-card-elevated text-[11px] font-semibold text-amber-600 dark:text-amber-400 cursor-pointer"
                >
                  Occupy Port
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEditModal(st)}
                  className="p-1.5 rounded rq-card-elevated text-slate-600 dark:text-slate-300 hover:text-blue-500 cursor-pointer"
                  aria-label={`Edit ${st.name}`}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setDetailStation(st)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded bg-blue-600/15 text-blue-600 dark:text-cyan-400 text-[11px] font-semibold cursor-pointer"
                >
                  <Eye className="w-3 h-3" />
                  <span>Details</span>
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Add / Edit Station Modal */}
      {(showAddStation || editingStation) && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-6">
          <div className="rq-card rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl border border-slate-700">
            <div className="px-6 py-4 border-b border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editingStation ? `Edit ${editingStation.name}` : 'Register New EV Charging Station'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowAddStation(false);
                  setEditingStation(null);
                }}
                className="p-1.5 rounded-lg rq-card-elevated text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveStation} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Station Name
                </label>
                <input
                  type="text"
                  required
                  value={stationDraft.name}
                  onChange={(e) => setStationDraft((d) => ({ ...d, name: e.target.value }))}
                  placeholder="Seattle Marine Fast-Charge Yard"
                  className="w-full h-10 px-3 text-xs rq-input rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Location
                  </label>
                  <input
                    type="text"
                    required
                    value={stationDraft.location}
                    onChange={(e) => setStationDraft((d) => ({ ...d, location: e.target.value }))}
                    placeholder="SEA-01 · Seattle, WA"
                    className="w-full h-10 px-3 text-xs rq-input rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Operational Status
                  </label>
                  <select
                    value={stationDraft.operationalStatus}
                    onChange={(e) =>
                      setStationDraft((d) => ({
                        ...d,
                        operationalStatus: e.target.value as EvChargingStation['operationalStatus'],
                      }))
                    }
                    className="w-full h-10 px-3 text-xs rq-input rounded-lg"
                  >
                    <option value="Operational" className="dark:bg-[#111827]">Operational</option>
                    <option value="High Demand" className="dark:bg-[#111827]">High Demand</option>
                    <option value="Maintenance" className="dark:bg-[#111827]">Maintenance</option>
                    <option value="Offline" className="dark:bg-[#111827]">Offline</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Charger Category
                  </label>
                  <select
                    value={stationDraft.speedCategory}
                    onChange={(e) =>
                      setStationDraft((d) => ({
                        ...d,
                        speedCategory: e.target.value as ChargerSpeedCategory,
                      }))
                    }
                    className="w-full h-10 px-2.5 text-xs rq-input rounded-lg"
                  >
                    {CHARGER_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat} className="dark:bg-[#111827]">
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Speed (kW)
                  </label>
                  <input
                    type="number"
                    min={3}
                    max={400}
                    value={stationDraft.chargingSpeedKw}
                    onChange={(e) =>
                      setStationDraft((d) => ({ ...d, chargingSpeedKw: Number(e.target.value) }))
                    }
                    className="w-full h-10 px-3 text-xs font-mono rq-input rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Total Ports
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={32}
                    value={stationDraft.totalPorts}
                    onChange={(e) =>
                      setStationDraft((d) => ({ ...d, totalPorts: Number(e.target.value) }))
                    }
                    className="w-full h-10 px-3 text-xs font-mono rq-input rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Supported Connectors
                </label>
                <div className="flex items-center gap-2 flex-wrap">
                  {CONNECTOR_TYPES.map((conn) => {
                    const active = stationDraft.connectorTypes.includes(conn);
                    return (
                      <button
                        key={conn}
                        type="button"
                        onClick={() => toggleConnectorInDraft(conn)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                          active
                            ? 'bg-blue-600 text-white'
                            : 'rq-card-elevated text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {conn}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddStation(false);
                    setEditingStation(null);
                  }}
                  className="px-4 py-2 rounded-lg rq-card-elevated text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-600 text-white text-xs font-semibold cursor-pointer"
                >
                  Save Station
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Station Detail & History Modal */}
      {detailStation && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-6">
          <div className="rq-card rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl border border-slate-700">
            <div className="px-6 py-4 border-b border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between">
              <div>
                <p className="font-mono text-xs text-cyan-500">
                  {detailStation.id} · {detailStation.speedCategory}
                </p>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  {detailStation.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailStation(null)}
                className="p-1.5 rounded-lg rq-card-elevated text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-5">
              <div className="grid grid-cols-4 gap-3">
                <div className="rq-card-elevated rounded-xl p-3">
                  <p className="text-[11px] text-slate-500">Max Speed</p>
                  <p className="font-mono font-bold text-slate-900 dark:text-white">
                    {detailStation.chargingSpeedKw} kW
                  </p>
                </div>
                <div className="rq-card-elevated rounded-xl p-3">
                  <p className="text-[11px] text-slate-500">Port Availability</p>
                  <p className="font-mono font-bold text-emerald-500">
                    {detailStation.availablePorts} / {detailStation.totalPorts} free
                  </p>
                </div>
                <div className="rq-card-elevated rounded-xl p-3">
                  <p className="text-[11px] text-slate-500">Connectors</p>
                  <p className="font-mono text-xs font-bold text-cyan-500">
                    {detailStation.connectorTypes.join(', ')}
                  </p>
                </div>
                <div className="rq-card-elevated rounded-xl p-3">
                  <p className="text-[11px] text-slate-500">30d Sessions</p>
                  <p className="font-mono font-bold text-slate-900 dark:text-white">
                    {detailStation.recentSessionCount}
                  </p>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  Station Charging History (Simulated)
                </h4>
                <div className="divide-y divide-slate-200/70 dark:divide-slate-700/60 rq-card-elevated rounded-xl">
                  {sessions.filter((s) => s.stationId === detailStation.id).length > 0 ? (
                    sessions
                      .filter((s) => s.stationId === detailStation.id)
                      .map((s) => (
                        <div
                          key={s.id}
                          className="p-3 flex items-center justify-between text-xs"
                        >
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-white">
                              <span className="font-mono">{s.vehicleId}</span> · {s.vehicleModel}
                            </p>
                            <p className="text-slate-500 dark:text-slate-400">
                              {s.driverName} · {s.connectorType} · Started {s.startTime}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-mono font-semibold text-cyan-500">
                              {s.energyDeliveredKwh.toFixed(1)} kWh (${s.chargingCostUsd.toFixed(2)})
                            </p>
                            <p className="text-[11px] text-slate-400">{s.status}</p>
                          </div>
                        </div>
                      ))
                  ) : (
                    <p className="p-4 text-xs text-slate-500">
                      No simulated charging sessions logged at this station yet.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// -----------------------------------------------------------------------------
// 3. EV BATTERY MONITORING
// -----------------------------------------------------------------------------
interface EvBatteryMonitorSectionProps {
  vehicles: FleetVehicle[];
  batteries: EvBatteryMonitorRecord[];
  onUpdateBatteryLevel: (vehicleId: string, newPct: number) => void;
  onJumpToCharging: () => void;
}

export const EvBatteryMonitorSection: React.FC<EvBatteryMonitorSectionProps> = ({
  vehicles,
  batteries,
  onUpdateBatteryLevel,
  onJumpToCharging,
}) => {
  return (
    <div className="space-y-6">
      <div className="rq-card rounded-xl px-5 py-3.5 flex items-center justify-between gap-4 border border-amber-500/30">
        <div className="flex items-center gap-3">
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
          <p className="text-xs text-slate-700 dark:text-slate-200">
            <span className="font-semibold">Simulated Battery Telemetry Notice:</span> State-of-charge
            levels, range estimates, and health indicators represent simulated frontend mock
            indicators, not live vehicle BMS diagnostics.
          </p>
        </div>
        <button
          type="button"
          onClick={onJumpToCharging}
          className="px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold shrink-0 cursor-pointer"
        >
          Manage Charging Sessions
        </button>
      </div>

      <div className="grid grid-cols-3 gap-6">
        {batteries.map((bat) => {
          const vehicle = vehicles.find((v) => v.id === bat.vehicleId);
          const pct = vehicle?.fuelOrBatteryPct ?? bat.currentPct;
          const levelMeta =
            pct >= 65
              ? { label: 'Healthy Battery Level', text: 'text-emerald-600 dark:text-emerald-400' }
              : pct >= 30
                ? { label: 'Medium Battery Level', text: 'text-amber-600 dark:text-amber-400' }
                : { label: 'Low Battery Level', text: 'text-rose-600 dark:text-rose-400' };

          const maxBar = Math.max(
            ...bat.history.map((h) => Math.max(h.kwhAdded, h.kwhConsumed)),
            10
          );

          return (
            <div key={bat.vehicleId} className="rq-card rounded-2xl overflow-hidden flex flex-col">
              <div className="relative h-44 w-full bg-slate-900">
                {vehicle ? (
                  <VehicleVisual
                    category={vehicle.category}
                    customImageUrl={vehicle.customImageUrl ?? ASSET_IMAGES.evChargingCar}
                    alt={vehicle.makeModel}
                    className="w-full h-full"
                  />
                ) : (
                  <img
                    src={ASSET_IMAGES.evChargingCar}
                    alt={bat.vehicleId}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                )}
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(11,17,32,0.08) 35%, rgba(11,17,32,0.88) 100%)',
                  }}
                />
                <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between">
                  <div>
                    <p className="font-mono text-xs text-cyan-300">
                      {bat.vehicleId} · {vehicle?.registrationNumber ?? ''}
                    </p>
                    <h4 className="text-base font-bold text-white">
                      {vehicle?.makeModel ?? 'Electric Unit'}
                    </h4>
                  </div>
                </div>
              </div>

              <div className="p-5 space-y-4 flex-1 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className={`font-semibold ${levelMeta.text}`}>{levelMeta.label}</span>
                    <span className="font-mono text-slate-500 dark:text-slate-400">
                      Status: {bat.chargingStatus}
                    </span>
                  </div>

                  <EvBatteryPackVisual pct={pct} capacityKwh={bat.capacityKwh} />

                  {/* Simulated Slider Control */}
                  <div className="pt-1">
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                      <span className="flex items-center gap-1">
                        <Sliders className="w-3 h-3" />
                        Simulate SoC Level
                      </span>
                      <span className="font-mono">{pct}%</span>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={100}
                      value={pct}
                      onChange={(e) => onUpdateBatteryLevel(bat.vehicleId, Number(e.target.value))}
                      className="w-full accent-cyan-500 cursor-pointer"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/60 text-xs">
                    <div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Est. Range</p>
                      <p className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                        {Math.round((pct / 100) * (bat.estimatedRangeMiles / (bat.currentPct / 100)))} mi
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Battery Health</p>
                      <p className="font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                        {bat.batteryHealthPct}% ({bat.healthLabel})
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Avg Burn</p>
                      <p className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                        {bat.avgConsumptionKwhPer100Mi} kWh/100m
                      </p>
                    </div>
                  </div>
                </div>

                {/* Charging History & Consumption Chart */}
                <div className="pt-3 border-t border-slate-200/70 dark:border-slate-700/60">
                  <div className="flex items-center justify-between text-[11px] mb-2">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      5-Day Charge Added vs. Consumed (kWh)
                    </span>
                  </div>
                  <div className="flex items-end justify-between gap-2 h-20 px-1">
                    {bat.history.map((day) => (
                      <div key={day.label} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                        <div className="flex items-end gap-1 w-full justify-center h-14">
                          <div
                            title={`Added: ${day.kwhAdded} kWh`}
                            className="w-2.5 rounded-t bg-cyan-500"
                            style={{ height: `${Math.max(12, Math.round((day.kwhAdded / maxBar) * 100))}%` }}
                          />
                          <div
                            title={`Consumed: ${day.kwhConsumed} kWh`}
                            className="w-2.5 rounded-t bg-blue-500/70"
                            style={{ height: `${Math.max(12, Math.round((day.kwhConsumed / maxBar) * 100))}%` }}
                          />
                        </div>
                        <span className="font-mono text-[10px] text-slate-400">{day.label}</span>
                      </div>
                    ))}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
                    Last session: {bat.lastChargingSession}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// -----------------------------------------------------------------------------
// 4. HYBRID VEHICLE ENERGY MANAGEMENT
// -----------------------------------------------------------------------------
interface HybridVehiclesSectionProps {
  vehicles: FleetVehicle[];
  hybrids: HybridVehicleEnergyRecord[];
  onQuickLogHybrid: (vehicleId: string, mode: 'Hybrid Fuel' | 'Hybrid Electric') => void;
}

export const HybridVehiclesSection: React.FC<HybridVehiclesSectionProps> = ({
  vehicles,
  hybrids,
  onQuickLogHybrid,
}) => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
            Hybrid Fleet Dual-Energy Management
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Separate fuel consumption and electricity consumption analytics across hybrid vehicles
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-6">
        {hybrids.map((hyb) => {
          const veh = vehicles.find((v) => v.id === hyb.vehicleId);
          const totalSpend = hyb.fuelExpenseUsd + hyb.electricExpenseUsd;
          const fuelPct = Math.round((hyb.fuelExpenseUsd / Math.max(1, totalSpend)) * 100);
          const elecPct = 100 - fuelPct;

          return (
            <div key={hyb.vehicleId} className="rq-card rounded-2xl overflow-hidden flex flex-col">
              <div className="relative h-52 w-full bg-slate-900">
                {veh ? (
                  <VehicleVisual
                    category={veh.category}
                    customImageUrl={veh.customImageUrl}
                    alt={veh.makeModel}
                    className="w-full h-full"
                  />
                ) : null}
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(11,17,32,0.08) 35%, rgba(11,17,32,0.88) 100%)',
                  }}
                />
                <div className="absolute bottom-3 left-5 right-5 flex items-end justify-between">
                  <div>
                    <p className="font-mono text-xs text-violet-300">
                      {hyb.vehicleId} · Hybrid Dual-Powertrain
                    </p>
                    <h4 className="text-lg font-bold text-white">
                      {veh?.makeModel ?? 'Hybrid Fleet Unit'}
                    </h4>
                  </div>
                  <div className="text-right">
                    <p className="font-mono tabular-nums text-sm font-bold text-cyan-300">
                      {hyb.fuelEfficiencyMpg} MPG eq.
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-6 space-y-5">
                {/* Separated Fuel vs Electricity Usage */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="rq-card-elevated rounded-xl p-4">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                        Fuel Usage
                      </span>
                      <Fuel className="w-4 h-4 text-amber-500" />
                    </div>
                    <p className="font-mono tabular-nums text-xl font-bold text-slate-900 dark:text-white">
                      {hyb.fuelConsumptionLiters.toFixed(1)} L
                    </p>
                    <p className="font-mono text-xs text-amber-600 dark:text-amber-400 mt-1">
                      ${hyb.fuelExpenseUsd} fuel spend
                    </p>
                  </div>

                  <div className="rq-card-elevated rounded-xl p-4">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                        Electric Usage
                      </span>
                      <Zap className="w-4 h-4 text-cyan-500" />
                    </div>
                    <p className="font-mono tabular-nums text-xl font-bold text-slate-900 dark:text-white">
                      {hyb.electricityConsumptionKwh.toFixed(1)} kWh
                    </p>
                    <p className="font-mono text-xs text-cyan-600 dark:text-cyan-400 mt-1">
                      ${hyb.electricExpenseUsd} grid spend
                    </p>
                  </div>
                </div>

                {/* Battery & Range Metrics */}
                <div className="grid grid-cols-3 gap-3 text-xs pt-2 border-t border-slate-200/70 dark:border-slate-700/60">
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">Battery %</p>
                    <p className="font-mono tabular-nums text-base font-bold text-emerald-600 dark:text-emerald-400">
                      {hyb.batteryPct}%
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">Electric Range</p>
                    <p className="font-mono tabular-nums text-base font-bold text-slate-900 dark:text-white">
                      {hyb.electricDrivingRangeMiles} mi
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">Total Energy Spend</p>
                    <p className="font-mono tabular-nums text-base font-bold text-slate-900 dark:text-white">
                      ${totalSpend}
                    </p>
                  </div>
                </div>

                {/* Combined Energy Expense Ratio Bar */}
                <div>
                  <div className="flex items-center justify-between text-[11px] mb-1.5">
                    <span className="text-slate-500 dark:text-slate-400">
                      Combined Energy Cost Split (Fuel {fuelPct}% / Grid {elecPct}%)
                    </span>
                  </div>
                  <div className="h-3 rounded-full overflow-hidden flex bg-slate-200 dark:bg-slate-800">
                    <div className="h-full bg-amber-500" style={{ width: `${fuelPct}%` }} />
                    <div className="h-full bg-cyan-500" style={{ width: `${elecPct}%` }} />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => onQuickLogHybrid(hyb.vehicleId, 'Hybrid Fuel')}
                    className="px-3.5 py-2 rounded-lg rq-card-elevated text-xs font-semibold text-amber-600 dark:text-amber-400 hover:border-amber-500/40 cursor-pointer"
                  >
                    + Log Hybrid Fuel
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickLogHybrid(hyb.vehicleId, 'Hybrid Electric')}
                    className="px-3.5 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    + Log Hybrid Charge
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
