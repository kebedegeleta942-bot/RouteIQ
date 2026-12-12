import React, { useMemo, useState } from 'react';
import { AlertOctagon, CheckCircle2, Gauge, Moon, OctagonAlert, Timer } from 'lucide-react';
import { useFleet } from '../../../store/fleetStore';
import { formatDateTime } from '../../../lib/format';
import { SafetyEvent, SafetyEventType, buildSafetyEvents } from '../../../lib/telemetry';
import { HBar } from '../../charts/charts';
import { GhostButton, selectCls } from '../../ui/Field';
import { useToast } from '../../ui/Toast';
import { TabProps } from './FleetTab';

const TYPES: Array<{ type: SafetyEventType; icon: React.ElementType; color: string }> = [
  { type: 'Overspeeding', icon: Gauge, color: '#EF4444' },
  { type: 'Harsh braking', icon: OctagonAlert, color: '#F59E0B' },
  { type: 'Excessive idling', icon: Timer, color: '#06B6D4' },
  { type: 'Unusual movement', icon: Moon, color: '#8B5CF6' },
  { type: 'SOS (demo)', icon: AlertOctagon, color: '#EF4444' },
];
const SEV = { critical: 'bg-rose-500', warning: 'bg-amber-500', info: 'bg-blue-500' } as const;

export const SafetyTab: React.FC<TabProps> = ({ telemetry, onSelectVehicle, onNavigate }) => {
  const { state, actions } = useFleet();
  const toast = useToast();
  const events = useMemo(() => buildSafetyEvents(state, telemetry), [state, telemetry]);
  const [type, setType] = useState<'All' | SafetyEventType>('All');
  const [hideAcked, setHideAcked] = useState(true);
  const [sosVehicle, setSosVehicle] = useState('');
  const open = (e: SafetyEvent) => !state.ackedAlerts[e.id];
  const list = events.filter((e) => (type === 'All' || e.type === type) && (!hideAcked || open(e) || e.type === 'SOS (demo)'));
  const byDriver = useMemo(() => {
    const m = new Map<string, number>();
    events.filter((e) => e.type !== 'SOS (demo)').forEach((e) => m.set(e.driverName ?? 'Unassigned', (m.get(e.driverName ?? 'Unassigned') ?? 0) + 1));
    return Array.from(m.entries()).sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [events]);
  const activeSos = state.sosDemos.filter((s) => s.status === 'Active');

  return (
    <div className="space-y-5">
      <p className="text-xs px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300">All safety events on this page are simulated telematics for demonstration. No in-vehicle sensors or emergency services are connected.</p>
      {activeSos.length > 0 && (
        <div className="rounded-xl border border-rose-500/50 bg-rose-500/10 px-4 py-3 space-y-2">
          {activeSos.map((s) => (
            <div key={s.id} className="flex items-center justify-between">
              <span className="text-sm font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-2"><AlertOctagon className="w-4 h-4" />SOS demonstration active — {s.vehicleId} · {formatDateTime(s.at)}</span>
              <div className="flex gap-2"><GhostButton onClick={() => onSelectVehicle(s.vehicleId)}>Locate</GhostButton><GhostButton onClick={() => { actions.resolveSos(s.id); toast('success', 'SOS demonstration resolved.'); }}>Resolve</GhostButton></div>
            </div>
          ))}
        </div>
      )}
      <div className="grid grid-cols-5 gap-3">
        {TYPES.map(({ type: t, icon: Icon, color }) => {
          const n = events.filter((e) => e.type === t && open(e)).length;
          return (
            <button key={t} type="button" onClick={() => setType(type === t ? 'All' : t)} className={`rq-card rounded-xl p-4 text-left border-l-[3px] transition-all hover:-translate-y-0.5 ${type === t ? 'ring-2 ring-blue-500/50' : ''}`} style={{ borderLeftColor: color }}>
              <p className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300"><Icon className="w-3.5 h-3.5" style={{ color }} />{t}</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white mt-1">{n}</p>
              <p className="text-[10.5px] text-slate-500 dark:text-slate-400">open, last 72 h</p>
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-12 gap-6 items-start">
        <section className="col-span-8 rq-card rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Safety events <span className="font-mono text-slate-500">({list.length})</span></h3>
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300"><input type="checkbox" checked={hideAcked} onChange={(e) => setHideAcked(e.target.checked)} />Hide acknowledged</label>
          </div>
          <div className="max-h-[460px] overflow-y-auto space-y-1.5 pr-1">
            {list.slice(0, 60).map((e) => (
              <div key={e.id} className="flex items-center gap-3 rq-card-elevated rounded-lg px-3 py-2">
                <span className={`w-2 h-2 rounded-full shrink-0 ${SEV[e.severity]}`} />
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-slate-900 dark:text-white">{e.type} · <button type="button" onClick={() => onSelectVehicle(e.vehicleId)} className="font-mono hover:underline">{e.vehicleId}</button> · {e.driverName ?? 'No driver'}</span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400">{e.detail} · {e.location} · {formatDateTime(e.at)}</span>
                </span>
                {state.ackedAlerts[e.id] ? <span className="text-[11px] text-emerald-600 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" />Acknowledged</span> : e.type !== 'SOS (demo)' && <GhostButton onClick={() => actions.acknowledgeAlert(e.id)}>Acknowledge</GhostButton>}
              </div>
            ))}
            {list.length === 0 && <p className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">No events match this filter.</p>}
          </div>
        </section>
        <div className="col-span-4 space-y-4">
          <section className="rq-card rounded-xl p-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">Events by driver</h3>
            <div className="space-y-3">{byDriver.map(([name, n]) => <HBar key={name} label={name} value={n} max={byDriver[0]?.[1] ?? 1} color="#F59E0B" />)}</div>
          </section>
          <section className="rq-card rounded-xl p-4 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Emergency (SOS) demonstration</h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Raises a demo alert in notifications and Command Overview. No emergency service is contacted.</p>
            <select aria-label="Vehicle for SOS demonstration" className={selectCls} value={sosVehicle} onChange={(e) => setSosVehicle(e.target.value)}><option value="">Select vehicle…</option>{state.vehicles.map((v) => <option key={v.id} value={v.id}>{v.id} · {v.makeModel}</option>)}</select>
            <GhostButton disabled={!sosVehicle} className="!text-rose-600 dark:!text-rose-400" onClick={() => { const r = actions.triggerSos(sosVehicle); toast(r.ok ? 'info' : 'error', r.ok ? `SOS demonstration raised for ${sosVehicle}.` : r.error); }}>Raise demo SOS</GhostButton>
            <button type="button" onClick={() => onNavigate('drivers')} className="block text-xs text-blue-600 dark:text-cyan-400 hover:underline">Driver management</button>
          </section>
        </div>
      </div>
    </div>
  );
};
