import React, { useMemo, useState } from 'react';
import { ArrowUpDown, UserPlus } from 'lucide-react';
import { useFleet } from '../../../store/fleetStore';
import { useToast } from '../../ui/Toast';
import { Field, FormMessages, GhostButton, PrimaryButton, inputCls, selectCls } from '../../ui/Field';
import { Modal } from '../../ui/Modal';
import { HBar } from '../../charts/charts';
import { AVAIL_TONE, driverAvailability, type DriverAvailability } from '../../../lib/safety';
import { buildSafetyEvents, buildTelemetry } from '../../../lib/telemetry';
import type { DriverDutyStatus, LeaveType, TrainingCategory } from '../../../types/routeiq';
import { Avatar, DriverProfilePanel } from './DriverProfilePanel';
import { DriverFormDialog } from './DriverFormDialog';
import { driverPerf, efficiencyText } from './perf';

const AVAILS: Array<'All' | DriverAvailability> = ['All', 'Available', 'On trip', 'On break', 'Off duty', 'On leave', 'Inactive'];

export const RosterTab: React.FC<{ search: string; selectedId: string; onSelect: (id: string) => void; onOpenVehicle?: (id: string) => void }> = ({ search, selectedId, onSelect, onOpenVehicle }) => {
  const { state, dispatch } = useFleet();
  const [filter, setFilter] = useState<'All' | DriverAvailability>('All');
  const [add, setAdd] = useState(false);
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.drivers.map((d) => ({ d, a: driverAvailability(d, state.leaves) })).filter(({ d, a }) => (filter === 'All' || a === filter) && (!q || `${d.name} ${d.id} ${d.homeHubCode} ${d.assignedVehicleId ?? ''}`.toLowerCase().includes(q)));
  }, [state.drivers, state.leaves, filter, search]);
  const selected = state.drivers.find((d) => d.id === selectedId) ?? rows[0]?.d;
  return (
    <div className="grid grid-cols-12 gap-6 items-start">
      <div className="col-span-7 rq-card rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-700/70 flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-1 rq-card-elevated p-1 rounded-lg flex-wrap">{AVAILS.map((a) => <button key={a} type="button" onClick={() => setFilter(a)} className={`px-2.5 py-1 text-[11px] font-medium rounded-md ${filter === a ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}>{a}</button>)}</div>
          <PrimaryButton className="ml-auto inline-flex items-center gap-1.5 !py-1.5" onClick={() => setAdd(true)}><UserPlus className="w-3.5 h-3.5" /><span>Add driver</span></PrimaryButton>
        </div>
        <div className="max-h-[640px] overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"><tr>{['Driver', 'Availability', 'Vehicle', 'Safety', 'On-time', 'Change duty'].map((h) => <th key={h} className="py-2.5 px-4 font-medium">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/60">
              {rows.map(({ d, a }) => (
                <tr key={d.id} onClick={() => onSelect(d.id)} className={`cursor-pointer ${selected?.id === d.id ? 'bg-blue-50/70 dark:bg-blue-950/35' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'}`}>
                  <td className="py-2.5 px-4"><div className="flex items-center gap-2.5"><Avatar d={d} size={30} /><div><p className="font-medium text-slate-900 dark:text-white">{d.name}</p><p className="text-[11px] text-slate-500 font-mono">{d.id} · {d.homeHubCode}</p></div></div></td>
                  <td className="py-2.5 px-4"><span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${AVAIL_TONE[a]}`}>{a}</span></td>
                  <td className="py-2.5 px-4 font-mono text-slate-700 dark:text-slate-200">{d.assignedVehicleId ?? '—'}</td>
                  <td className="py-2.5 px-4 font-mono text-slate-900 dark:text-white">{d.safetyScore}</td>
                  <td className="py-2.5 px-4 font-mono text-emerald-600 dark:text-emerald-400">{d.onTimePct}%</td>
                  <td className="py-2.5 px-4" onClick={(e) => e.stopPropagation()}>
                    <select aria-label={`Change duty status for ${d.name}`} value={d.status} disabled={!!d.employment && d.employment !== 'Active'} onChange={(e) => dispatch({ type: 'UPDATE_DRIVER_STATUS', id: d.id, status: e.target.value as DriverDutyStatus })} className="h-7 px-2 text-[11px] rq-input rounded-md disabled:opacity-40">
                      <option value="On Duty - Driving">On trip</option><option value="Available">Available</option><option value="Sleeper Berth">On break</option><option value="Off Duty">Off duty</option>
                    </select>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={6} className="py-10 text-center text-slate-500">No drivers match.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
      <div className="col-span-5">{selected && <DriverProfilePanel driverId={selected.id} onOpenVehicle={onOpenVehicle} />}</div>
      {add && <DriverFormDialog onClose={() => setAdd(false)} onSaved={onSelect} />}
    </div>
  );
};

type SortKey = 'score' | 'onTime' | 'trips' | 'feedback' | 'incidents';
export const PerformanceTab: React.FC<{ onSelect: (id: string) => void }> = ({ onSelect }) => {
  const { state, fmt } = useFleet();
  const [sort, setSort] = useState<SortKey>('score');
  const events = useMemo(() => buildSafetyEvents(state, buildTelemetry(state)), [state]);
  const rows = useMemo(() => state.drivers.map((d) => ({ d, p: driverPerf(state, d, events) })), [state, events]);
  const sorted = useMemo(() => [...rows].sort((a, b) => sort === 'score' ? b.p.score - a.p.score : sort === 'onTime' ? b.p.onTimePct - a.p.onTimePct : sort === 'trips' ? b.p.trips - a.p.trips : sort === 'feedback' ? (b.p.feedbackAvg ?? 0) - (a.p.feedbackAvg ?? 0) : b.p.incidents - a.p.incidents), [rows, sort]);
  const avg = (f: (r: typeof rows[number]) => number) => rows.length ? rows.reduce((s, r) => s + f(r), 0) / rows.length : 0;
  const metric = fmt.distanceLabel === 'km';
  const head = (k: SortKey, label: string) => <th className="px-4 py-2.5 font-medium"><button type="button" onClick={() => setSort(k)} className={`flex items-center gap-1 ${sort === k ? 'text-blue-600 dark:text-cyan-400' : ''}`}>{label}<ArrowUpDown className="w-3 h-3" /></button></th>;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-4 gap-4">
        {[['Average driving score', avg((r) => r.p.score).toFixed(1)], ['Average on-time', `${avg((r) => r.p.onTimePct).toFixed(1)}%`], ['Trips completed', rows.reduce((s, r) => s + r.p.trips, 0).toLocaleString()], ['Incidents (90 d)', rows.reduce((s, r) => s + r.p.safety.incidents.filter((i) => Date.now() - new Date(i.occurredAt).getTime() <= 90 * 86_400_000).length, 0)]].map(([l, v]) => <div key={String(l)} className="rq-card rounded-xl p-4"><p className="text-[11px] text-slate-500">{l}</p><p className="text-2xl font-semibold text-slate-900 dark:text-white mt-1">{v}</p></div>)}
      </div>
      <div className="grid grid-cols-3 gap-5">
        <div className="rq-card rounded-xl overflow-hidden col-span-2">
          <table className="w-full text-xs text-left"><thead className="bg-slate-100 dark:bg-slate-800/60 text-slate-500"><tr><th className="px-4 py-2.5 font-medium">Driver</th>{head('score', 'Score')}{head('onTime', 'On-time')}{head('trips', 'Trips')}<th className="px-4 py-2.5 font-medium">Fuel*</th>{head('feedback', 'Feedback')}{head('incidents', 'Incidents')}</tr></thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700/60">{sorted.slice(0, 20).map(({ d, p }) => (
              <tr key={d.id} className="hover:bg-slate-100/70 dark:hover:bg-slate-800/40 cursor-pointer" onClick={() => onSelect(d.id)}>
                <td className="px-4 py-2 font-medium text-slate-900 dark:text-white">{d.name}</td><td className="px-4 py-2 font-mono">{p.score}</td><td className="px-4 py-2 font-mono">{p.onTimePct}%</td><td className="px-4 py-2 font-mono">{p.trips}</td>
                <td className="px-4 py-2 text-slate-600 dark:text-slate-300">{efficiencyText(p.mpg, metric)}</td><td className="px-4 py-2">{p.feedbackAvg ?? '—'}</td><td className="px-4 py-2">{p.incidents}</td></tr>))}</tbody></table>
          <p className="px-4 py-2 text-[11px] text-slate-500 border-t border-slate-200 dark:border-slate-700/60">Showing the top 20 by the selected column. * From each driver's fuel records. Driving scores combine a simulated telematics baseline with recorded incidents.</p>
        </div>
        <div className="rq-card rounded-xl p-5"><h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">Driver comparison: on-time %</h3>
          <div className="space-y-3">{[...rows].sort((a, b) => b.p.onTimePct - a.p.onTimePct).slice(0, 8).map(({ d, p }) => <HBar key={d.id} label={d.name} value={p.onTimePct - 80} max={20} color="#10B981" right={`${p.onTimePct}%`} />)}</div></div>
      </div>
    </div>
  );
};

const LEAVE_TYPES: LeaveType[] = ['Annual leave', 'Sick leave', 'Training', 'Rest day', 'Other'];
export const ScheduleTab: React.FC<{ onSelect: (id: string) => void }> = ({ onSelect }) => {
  const { state, actions } = useFleet();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const today = new Date().toISOString().slice(0, 10);
  const [f, setF] = useState({ driverId: '', type: 'Annual leave' as LeaveType, start: today, end: today, note: '' });
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d.toISOString().slice(0, 10); }), []);
  const cell = (driverId: string, day: string) => {
    const leave = state.leaves.find((l) => !l.cancelled && l.driverId === driverId && l.start <= day && day <= l.end);
    if (leave) return { kind: 'leave' as const, label: leave.type };
    const disp = state.dispatches.find((x) => x.driverId === driverId && ['Pending', 'Approved', 'In Progress', 'Paused', 'Delayed'].includes(x.status) && x.scheduledDeparture.slice(0, 10) <= day && day <= x.expectedArrival.slice(0, 10));
    if (disp) return { kind: 'trip' as const, label: disp.reference };
    const drv = state.drivers.find((d) => d.id === driverId);
    if (drv?.employment === 'On Leave' || drv?.employment === 'Inactive') return { kind: 'out' as const, label: drv.employment };
    return { kind: 'free' as const, label: '' };
  };
  const save = () => {
    const r = actions.scheduleLeave(f);
    if (!r.ok) { setErrors(r.errors?.length ? r.errors : [r.error]); return; }
    toast('success', 'Leave scheduled. The driver cannot be dispatched in that period.'); setOpen(false); setErrors([]);
  };
  const upcoming = state.leaves.filter((l) => !l.cancelled && l.end >= today).sort((a, b) => a.start.localeCompare(b.start));
  const TONE = { leave: 'bg-violet-500/25 text-violet-800 dark:text-violet-200', trip: 'bg-blue-500/25 text-blue-800 dark:text-blue-200', out: 'bg-rose-500/20 text-rose-800 dark:text-rose-200', free: '' } as const;
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3"><p className="text-xs text-slate-500">Next 14 days: trips from dispatch, leave and unavailable states. Dispatch checks this schedule.</p><PrimaryButton className="ml-auto" onClick={() => { setF({ ...f, driverId: state.drivers[0]?.id ?? '' }); setOpen(true); }}>Schedule leave</PrimaryButton></div>
      <div className="rq-card rounded-xl overflow-auto max-h-[560px]">
        <table className="text-[11px] border-collapse w-full"><thead className="sticky top-0 bg-slate-100 dark:bg-slate-800 z-10"><tr><th className="text-left px-3 py-2 font-medium text-slate-500 min-w-40">Driver</th>{days.map((d) => <th key={d} className="px-1 py-2 font-medium text-slate-500 min-w-14">{new Date(d + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' })}</th>)}</tr></thead>
          <tbody>{state.drivers.map((dr) => (
            <tr key={dr.id} className="border-t border-slate-200 dark:border-slate-700/60"><td className="px-3 py-1.5"><button type="button" className="font-medium text-slate-900 dark:text-white text-left" onClick={() => onSelect(dr.id)}>{dr.name}</button></td>
              {days.map((d) => { const c = cell(dr.id, d); return <td key={d} className="px-0.5 py-1" title={c.label}><div className={`h-6 rounded flex items-center justify-center truncate px-1 ${TONE[c.kind]}`}>{c.kind === 'free' ? '' : c.kind === 'trip' ? '●' : c.kind === 'leave' ? 'L' : 'X'}</div></td>; })}</tr>
          ))}</tbody></table>
      </div>
      <div className="flex gap-4 text-[11px] text-slate-600 dark:text-slate-300"><span><b className="text-blue-500">●</b> Trip</span><span><b className="text-violet-500">L</b> Leave or rest</span><span><b className="text-rose-500">X</b> On leave or inactive</span></div>
      <div className="rq-card rounded-xl p-5"><h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">Upcoming leave</h3>
        <ul className="divide-y divide-slate-200 dark:divide-slate-700/60 text-xs">{upcoming.map((l) => <li key={l.id} className="py-2 flex items-center gap-3"><span className="font-medium w-40 text-slate-900 dark:text-white">{state.drivers.find((d) => d.id === l.driverId)?.name}</span><span className="text-slate-500 w-28">{l.type}</span><span className="text-slate-600 dark:text-slate-300 flex-1">{l.start} to {l.end}</span><button type="button" className="text-rose-500 font-semibold" onClick={() => { actions.cancelLeave(l.id); toast('info', 'Leave cancelled.'); }}>Cancel</button></li>)}{upcoming.length === 0 && <li className="py-4 text-center text-slate-500">No upcoming leave.</li>}</ul></div>
      {open && (
        <Modal title="Schedule leave" subtitle="Blocks dispatch for the driver during the period." onClose={() => setOpen(false)} footer={<><GhostButton onClick={() => setOpen(false)}>Cancel</GhostButton><PrimaryButton onClick={save}>Schedule</PrimaryButton></>}>
          <div className="space-y-4"><FormMessages errors={errors} />
            <Field label="Driver" required><select className={selectCls} value={f.driverId} onChange={(e) => setF({ ...f, driverId: e.target.value })} aria-label="Leave driver">{state.drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
            <div className="grid grid-cols-3 gap-4"><Field label="Type"><select className={selectCls} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as LeaveType })} aria-label="Leave type">{LEAVE_TYPES.map((t) => <option key={t}>{t}</option>)}</select></Field>
              <Field label="From" required><input type="date" className={inputCls} value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} aria-label="Leave from" /></Field>
              <Field label="To" required><input type="date" className={inputCls} value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} aria-label="Leave to" /></Field></div>
            <Field label="Note"><input className={inputCls} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} aria-label="Leave note" /></Field></div>
        </Modal>
      )}
    </div>
  );
};

const TRAIN_CATS: TrainingCategory[] = ['Defensive driving', 'First aid', 'Hazmat & tanker', 'Cold-chain handling', 'Vehicle safety', 'Speed management', 'Other'];
export const TrainingTab: React.FC<{ onSelect: (id: string) => void }> = ({ onSelect }) => {
  const { state, actions } = useFleet();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [filter, setFilter] = useState('All');
  const today = new Date().toISOString().slice(0, 10);
  const [f, setF] = useState({ driverId: '', title: '', category: 'Defensive driving' as TrainingCategory, provider: '', completedAt: today, expiresAt: '', notes: '' });
  const list = state.training.filter((t) => filter === 'All' || t.driverId === filter).sort((a, b) => b.completedAt.localeCompare(a.completedAt));
  const save = () => {
    const r = actions.addTraining({ ...f, expiresAt: f.expiresAt || undefined });
    if (!r.ok) { setErrors(r.errors?.length ? r.errors : [r.error]); return; }
    toast('success', 'Training recorded.'); setOpen(false); setErrors([]);
  };
  const expired = state.training.filter((t) => t.expiresAt && t.expiresAt < today).length;
  const soon = state.training.filter((t) => t.expiresAt && t.expiresAt >= today && t.expiresAt <= new Date(Date.now() + 60 * 86_400_000).toISOString().slice(0, 10)).length;
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3"><select className={`${selectCls} !w-56`} value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Training driver filter"><option value="All">All drivers</option>{state.drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
        <span className="text-xs text-slate-500">{state.training.length} records · {expired} expired · {soon} expiring within 60 days</span>
        <PrimaryButton className="ml-auto" onClick={() => { setF({ ...f, driverId: filter !== 'All' ? filter : state.drivers[0]?.id ?? '' }); setOpen(true); }}>Add training record</PrimaryButton></div>
      <div className="rq-card rounded-xl overflow-hidden"><table className="w-full text-xs text-left"><thead className="bg-slate-100 dark:bg-slate-800/60 text-slate-500"><tr>{['Driver', 'Training', 'Category', 'Provider', 'Completed', 'Expires', ''].map((h) => <th key={h} className="px-4 py-2.5 font-medium">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-slate-200 dark:divide-slate-700/60">{list.slice(0, 40).map((t) => { const exp = t.expiresAt && t.expiresAt < today; return (
          <tr key={t.id}><td className="px-4 py-2"><button type="button" className="font-medium text-slate-900 dark:text-white" onClick={() => onSelect(t.driverId)}>{state.drivers.find((d) => d.id === t.driverId)?.name}</button></td><td className="px-4 py-2">{t.title}{t.isDemo && <span className="ml-1.5 text-[10px] text-slate-400">demo</span>}</td><td className="px-4 py-2 text-slate-600 dark:text-slate-300">{t.category}</td><td className="px-4 py-2 text-slate-600 dark:text-slate-300">{t.provider}</td><td className="px-4 py-2">{t.completedAt}</td>
            <td className={`px-4 py-2 ${exp ? 'text-rose-500 font-semibold' : ''}`}>{t.expiresAt ? `${t.expiresAt}${exp ? ' (expired)' : ''}` : 'No expiry'}</td><td className="px-4 py-2 text-right"><button type="button" className="text-rose-500 text-[11px] font-semibold" onClick={() => { actions.deleteTraining(t.id); toast('info', 'Training record removed.'); }}>Remove</button></td></tr>); })}
          {list.length === 0 && <tr><td colSpan={7} className="py-10 text-center text-slate-500">No training records.</td></tr>}</tbody></table>
        {list.length > 40 && <p className="px-4 py-2 text-[11px] text-slate-500 border-t border-slate-200 dark:border-slate-700/60">Showing 40 of {list.length}. Filter by driver to see the rest.</p>}</div>
      {open && (
        <Modal title="Add training record" onClose={() => setOpen(false)} footer={<><GhostButton onClick={() => setOpen(false)}>Cancel</GhostButton><PrimaryButton onClick={save}>Save record</PrimaryButton></>}>
          <div className="space-y-4"><FormMessages errors={errors} />
            <div className="grid grid-cols-2 gap-4">
              <Field label="Driver" required><select className={selectCls} value={f.driverId} onChange={(e) => setF({ ...f, driverId: e.target.value })} aria-label="Training driver">{state.drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
              <Field label="Category"><select className={selectCls} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as TrainingCategory })} aria-label="Training category">{TRAIN_CATS.map((t) => <option key={t}>{t}</option>)}</select></Field>
              <Field label="Title" required><input className={inputCls} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} aria-label="Training title" /></Field>
              <Field label="Provider" required><input className={inputCls} value={f.provider} onChange={(e) => setF({ ...f, provider: e.target.value })} aria-label="Training provider" /></Field>
              <Field label="Completed" required><input type="date" max={today} className={inputCls} value={f.completedAt} onChange={(e) => setF({ ...f, completedAt: e.target.value })} aria-label="Training completed" /></Field>
              <Field label="Expires (optional)"><input type="date" className={inputCls} value={f.expiresAt} onChange={(e) => setF({ ...f, expiresAt: e.target.value })} aria-label="Training expires" /></Field></div></div>
        </Modal>
      )}
    </div>
  );
};
