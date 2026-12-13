import React, { useMemo, useState } from 'react';
import { AlertOctagon, BatteryCharging, Fuel, Gauge, MapPin, Search, User } from 'lucide-react';
import { VehicleVisual } from '../../FleetVisuals';
import { useFleet } from '../../../store/fleetStore';
import { formatDateTime, speedText } from '../../../lib/format';
import { TrackingStatus, VehicleTelemetry, formatAge, routePath } from '../../../lib/telemetry';
import type { NavSection } from '../../../types/routeiq';
import { GhostButton } from '../../ui/Field';
import { useToast } from '../../ui/Toast';
import { STATUS_COLOR, TrackingMap } from './TrackingMap';
import { IncidentFormDialog } from '../safety/IncidentDialogs';

export interface TabProps {
  telemetry: VehicleTelemetry[];
  selectedVehicleId: string | null;
  onSelectVehicle: (id: string | null) => void;
  onNavigate: (s: NavSection) => void;
}

type SortKey = 'status' | 'speed' | 'energy' | 'eta';
const STATUS_FILTERS: Array<'All' | TrackingStatus> = ['All', 'Moving', 'Paused', 'Parked', 'In workshop', 'Charging', 'Signal delayed'];

export const FleetTab: React.FC<TabProps> = ({ telemetry, selectedVehicleId, onSelectVehicle, onNavigate }) => {
  const [reportFor, setReportFor] = useState<string | null>(null);
  const { state, actions, fmt } = useFleet();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'All' | TrackingStatus>('All');
  const [sort, setSort] = useState<SortKey>('status');
  const [showGeofences, setShowGeofences] = useState(true);
  const [hideIdle, setHideIdle] = useState(false);

  const vehicleById = useMemo(() => new Map(state.vehicles.map((v) => [v.id, v])), [state.vehicles]);
  const hubById = useMemo(() => new Map(state.hubs.map((h) => [h.id, h])), [state.hubs]);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = telemetry.filter((t) => {
      const v = vehicleById.get(t.vehicleId);
      if (!v) return false;
      if (status !== 'All' && t.status !== status) return false;
      if (hideIdle && !t.routeId) return false;
      if (!needle) return true;
      return [v.id, v.registrationNumber, v.makeModel, v.manufacturer, v.driverName ?? '', hubById.get(t.destinationHubId ?? '')?.city ?? ''].some((x) => x.toLowerCase().includes(needle));
    });
    const rank: Record<TrackingStatus, number> = { Moving: 0, 'Signal delayed': 1, Paused: 2, Stationary: 3, Charging: 4, 'In workshop': 5, Parked: 6 };
    return list.sort((a, b) => {
      if (sort === 'speed') return b.speedKmh - a.speedKmh;
      if (sort === 'energy') return (vehicleById.get(a.vehicleId)?.fuelOrBatteryPct ?? 0) - (vehicleById.get(b.vehicleId)?.fuelOrBatteryPct ?? 0);
      if (sort === 'eta') return (a.etaIso ?? '9').localeCompare(b.etaIso ?? '9');
      return rank[a.status] - rank[b.status] || a.vehicleId.localeCompare(b.vehicleId);
    });
  }, [telemetry, q, status, sort, hideIdle, vehicleById, hubById]);

  const visibleIds = useMemo(() => new Set(rows.map((r) => r.vehicleId)), [rows]);
  const sel = telemetry.find((t) => t.vehicleId === selectedVehicleId) ?? null;
  const selVehicle = sel ? vehicleById.get(sel.vehicleId) : undefined;
  const selRoute = sel?.routeId ? state.routes.find((r) => r.id === sel.routeId) : undefined;
  const plannedPath = selRoute ? routePath(selRoute, state.hubs) : null;
  const activeSos = state.sosDemos.find((s) => s.vehicleId === sel?.vehicleId && s.status === 'Active');
  const electric = selVehicle?.fuelType === 'Electric';

  return (
    <div className="grid grid-cols-12 gap-6 items-start">
      {reportFor && sel && (
        <IncidentFormDialog presetVehicleId={reportFor} presetDriverId={selVehicle?.driverId ?? undefined} presetRouteId={selRoute?.id} presetLocation={sel.locationLabel} source="Live Tracking" onClose={() => setReportFor(null)} onCreated={(id) => toast('info', `${id} is now in Driver Management → Safety & Incidents.`)} />
      )}
      <div className="col-span-8 space-y-3">
        <TrackingMap hubs={state.hubs} telemetry={telemetry} visibleIds={visibleIds} selectedVehicleId={selectedVehicleId} onSelectVehicle={onSelectVehicle} plannedPath={plannedPath} geofences={showGeofences ? state.geofences : []} hideIdle={hideIdle} heightClass="h-[640px]" />
        <div className="flex items-center gap-5 text-xs text-slate-600 dark:text-slate-300">
          <label className="flex items-center gap-2"><input type="checkbox" checked={showGeofences} onChange={(e) => setShowGeofences(e.target.checked)} />Show geofences</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={hideIdle} onChange={(e) => setHideIdle(e.target.checked)} />Active trips only</label>
          <span className="ml-auto text-slate-500 dark:text-slate-400">{rows.length} of {telemetry.length} vehicles shown · positions and speeds are simulated</span>
        </div>
      </div>

      <div className="col-span-4 space-y-4">
        {sel && selVehicle ? (
          <section className="rq-card rounded-xl overflow-hidden">
            <div className="relative">
              <VehicleVisual category={selVehicle.category} customImageUrl={selVehicle.customImageUrl} alt={`${selVehicle.manufacturer} ${selVehicle.makeModel}`} className="w-full h-36" />
              <span className="absolute top-3 left-3 text-[11px] font-semibold px-2 py-0.5 rounded-full text-white" style={{ background: STATUS_COLOR[sel.status] }}>{sel.status}</span>
              <button type="button" onClick={() => onSelectVehicle(null)} className="absolute top-3 right-3 text-[11px] px-2 py-0.5 rounded-full bg-black/50 text-white hover:bg-black/70">Close</button>
            </div>
            <div className="p-4 space-y-3">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{selVehicle.manufacturer} {selVehicle.makeModel}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400"><span className="font-mono">{selVehicle.id}</span> · {selVehicle.registrationNumber}</p>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <Stat icon={User} label="Driver" value={selVehicle.driverName ?? 'Unassigned'} />
                <Stat icon={Gauge} label="Speed" value={speedText(sel.speedKmh, fmt.distanceUnit)} />
                <Stat icon={electric ? BatteryCharging : Fuel} label={electric ? 'Battery' : 'Fuel level'} value={`${selVehicle.fuelOrBatteryPct}%`} tone={selVehicle.fuelOrBatteryPct < 20 ? 'bad' : undefined} />
                <Stat icon={MapPin} label="Location" value={sel.locationLabel} />
              </div>
              {selRoute && (
                <div className="rounded-lg rq-card-elevated p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs"><span className="font-semibold text-slate-900 dark:text-white">{selRoute.id} · {selRoute.corridor.split(' · ')[0]}</span><span className="font-mono text-slate-500">{selRoute.progressPct}%</span></div>
                  <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"><div className="h-full bg-blue-500" style={{ width: `${selRoute.progressPct}%` }} /></div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                    <span>Destination: <b>{hubById.get(sel.destinationHubId ?? '')?.city ?? '—'}</b></span>
                    <span>ETA: <b className="font-mono">{sel.etaIso ? formatDateTime(sel.etaIso) : '—'}</b></span>
                    <span>Remaining: <b>{fmt.km(sel.remainingKm)}</b></span>
                    <span>Dispatch: <b className="font-mono">{sel.dispatch?.reference ?? '—'}</b></span>
                  </div>
                </div>
              )}
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Last GPS update <b>{formatAge(sel.secondsSinceUpdate)}</b> (simulated) · tracking {sel.status === 'Signal delayed' ? 'degraded' : 'nominal'}</p>
              <div className="flex flex-wrap gap-2">
                <GhostButton onClick={() => onNavigate('vehicles')}>Vehicle profile</GhostButton>
                <GhostButton onClick={() => onNavigate('drivers')}>Driver</GhostButton>
                <GhostButton onClick={() => setReportFor(sel.vehicleId)}><AlertOctagon className="w-3.5 h-3.5 inline mr-1" />Report incident</GhostButton>
                {activeSos ? (
                  <GhostButton className="!text-emerald-600" onClick={() => { actions.resolveSos(activeSos.id); toast('success', 'SOS demonstration resolved.'); }}>Resolve SOS demo</GhostButton>
                ) : (
                  <GhostButton className="!text-rose-600 dark:!text-rose-400" onClick={() => { const r = actions.triggerSos(sel.vehicleId); toast(r.ok ? 'info' : 'error', r.ok ? `SOS demonstration raised for ${sel.vehicleId}. No real service was contacted.` : r.error); }}><AlertOctagon className="w-3.5 h-3.5 inline mr-1" />Demo SOS</GhostButton>
                )}
              </div>
            </div>
          </section>
        ) : null}

        <section className="rq-card rounded-xl p-4">
          <div className="relative mb-3">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Vehicle, plate, driver or destination" aria-label="Search tracked vehicles" className="w-full h-8 pl-8 pr-3 text-xs rq-input rounded-lg" />
          </div>
          <div className="flex items-center gap-2 mb-3">
            <select aria-label="Filter by tracking status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="flex-1 h-8 px-2 text-xs rq-input rounded-lg">{STATUS_FILTERS.map((s) => <option key={s}>{s}</option>)}</select>
            <select aria-label="Sort vehicles" value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="flex-1 h-8 px-2 text-xs rq-input rounded-lg"><option value="status">Sort: status</option><option value="speed">Sort: speed</option><option value="energy">Sort: lowest fuel/battery</option><option value="eta">Sort: ETA</option></select>
          </div>
          <div className="max-h-[380px] overflow-y-auto space-y-1 pr-1">
            {rows.map((t) => {
              const v = vehicleById.get(t.vehicleId)!;
              return (
                <button key={t.vehicleId} type="button" onClick={() => onSelectVehicle(t.vehicleId)} className={`w-full text-left rounded-lg px-3 py-2 flex items-center gap-3 border transition-colors ${t.vehicleId === selectedVehicleId ? 'border-blue-500/60 bg-blue-500/10' : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-800/60'}`}>
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: STATUS_COLOR[t.status] }} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold text-slate-900 dark:text-white truncate"><span className="font-mono">{v.id}</span> · {v.makeModel}</span>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">{v.driverName ?? 'No driver'} · {t.status}{t.etaIso ? ` · ETA ${formatDateTime(t.etaIso, false)}` : ''}</span>
                  </span>
                  <span className="text-right shrink-0"><span className="block font-mono text-xs text-slate-900 dark:text-white">{speedText(t.speedKmh, fmt.distanceUnit)}</span><span className={`block font-mono text-[11px] ${v.fuelOrBatteryPct < 20 ? 'text-rose-500' : 'text-slate-500'}`}>{v.fuelOrBatteryPct}%</span></span>
                </button>
              );
            })}
            {rows.length === 0 && <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">No vehicles match these filters.</p>}
          </div>
        </section>
      </div>
    </div>
  );
};

const Stat: React.FC<{ icon: React.ElementType; label: string; value: string; tone?: 'bad' }> = ({ icon: Icon, label, value, tone }) => (
  <div className="rq-card-elevated rounded-lg px-2.5 py-2">
    <p className="flex items-center gap-1 text-[10.5px] text-slate-500 dark:text-slate-400"><Icon className="w-3 h-3" />{label}</p>
    <p className={`text-xs font-semibold truncate ${tone === 'bad' ? 'text-rose-500' : 'text-slate-900 dark:text-white'}`}>{value}</p>
  </div>
);
