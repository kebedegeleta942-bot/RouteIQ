import React, { useMemo, useState } from 'react';
import { CheckCircle2, Route as RouteIcon } from 'lucide-react';
import { useFleet } from '../../../store/fleetStore';
import { formatDateTime } from '../../../lib/format';
import { buildDeviations } from '../../../lib/telemetry';
import { GhostButton } from '../../ui/Field';
import { useToast } from '../../ui/Toast';
import { TabProps } from './FleetTab';
import { TrackingMap } from './TrackingMap';

export const DeviationTab: React.FC<TabProps> = ({ telemetry, onSelectVehicle, onNavigate }) => {
  const { state, actions, fmt } = useFleet();
  const toast = useToast();
  const all = useMemo(() => buildDeviations(state), [state]);
  const devs = all.filter((d) => !state.ackedAlerts[`dev:${d.routeId}`]);
  const acked = all.filter((d) => state.ackedAlerts[`dev:${d.routeId}`]);
  const [sel, setSel] = useState<string | null>(null);
  const current = all.find((d) => d.routeId === sel) ?? devs[0] ?? all[0] ?? null;
  const vehicle = current ? state.vehicles.find((v) => v.id === current.vehicleId) : undefined;
  const route = current ? state.routes.find((r) => r.id === current.routeId) : undefined;

  return (
    <div className="grid grid-cols-12 gap-6 items-start">
      <div className="col-span-8 space-y-3">
        <TrackingMap hubs={state.hubs} telemetry={telemetry} visibleIds={new Set(current ? [current.vehicleId] : [])} selectedVehicleId={current?.vehicleId ?? null} onSelectVehicle={onSelectVehicle} deviation={current} heightClass="h-[560px]" />
        <div className="flex items-center gap-5 text-xs text-slate-600 dark:text-slate-300">
          <span className="flex items-center gap-2"><span className="w-6 border-t-2 border-dashed border-blue-500" />Assigned route</span>
          <span className="flex items-center gap-2"><span className="w-6 border-t-[3px] border-rose-500" />Actual simulated path</span>
          <span className="ml-auto text-slate-500 dark:text-slate-400">Deviation is simulated against the planned road path.</span>
        </div>
      </div>
      <div className="col-span-4 space-y-4">
        {current && route && (
          <section className="rq-card rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between"><h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2"><RouteIcon className="w-4 h-4 text-rose-500" />{current.routeId}</h3><span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-300">{state.ackedAlerts[`dev:${current.routeId}`] ? 'Acknowledged' : current.status}</span></div>
            <dl className="grid grid-cols-2 gap-y-2 text-xs">
              <Dt k="Vehicle" v={`${current.vehicleId}${vehicle ? ` · ${vehicle.makeModel}` : ''}`} /><Dt k="Driver" v={current.driverName} />
              <Dt k="Deviation distance" v={fmt.km(current.deviationKm, 1)} /><Dt k="Detected at" v={formatDateTime(current.startedAt)} />
              <Dt k="Corridor" v={route.corridor.split(' · ')[0]} /><Dt k="Progress" v={`${route.progressPct}%`} />
            </dl>
            <p className="text-xs text-slate-600 dark:text-slate-300 rq-card-elevated rounded-lg p-3">{current.note}</p>
            <div className="flex gap-2">
              <GhostButton disabled={!!state.ackedAlerts[`dev:${current.routeId}`]} onClick={() => { actions.acknowledgeAlert(`dev:${current.routeId}`); toast('success', `Deviation on ${current.routeId} acknowledged.`); }}><CheckCircle2 className="w-3.5 h-3.5 inline mr-1" />Acknowledge</GhostButton>
              <GhostButton onClick={() => onNavigate('dispatch')}>Open dispatch</GhostButton>
            </div>
          </section>
        )}
        <section className="rq-card rounded-xl p-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">Deviation alerts <span className="font-mono text-slate-500">({devs.length} open · {acked.length} acknowledged)</span></h3>
          <div className="space-y-1.5 max-h-80 overflow-y-auto pr-1">
            {all.map((d) => (
              <button key={d.routeId} type="button" onClick={() => setSel(d.routeId)} className={`w-full text-left rounded-lg px-3 py-2 border ${current?.routeId === d.routeId ? 'border-blue-500/60 bg-blue-500/10' : 'rq-card-elevated hover:border-blue-500/40'}`}>
                <p className="text-xs font-semibold text-slate-900 dark:text-white"><span className="font-mono">{d.vehicleId}</span> · {fmt.km(d.deviationKm, 1)} off route</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{d.routeId} · {formatDateTime(d.startedAt)}{state.ackedAlerts[`dev:${d.routeId}`] ? ' · acknowledged' : ''}</p>
              </button>
            ))}
            {all.length === 0 && <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">No active route deviations.</p>}
          </div>
        </section>
      </div>
    </div>
  );
};
const Dt: React.FC<{ k: string; v: string }> = ({ k, v }) => (<div><dt className="text-[10.5px] text-slate-500 dark:text-slate-400">{k}</dt><dd className="text-slate-900 dark:text-white font-medium">{v}</dd></div>);
