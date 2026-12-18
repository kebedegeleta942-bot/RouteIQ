import React, { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { useFleet } from '../../../store/fleetStore';
import { PrimaryButton, inputCls, selectCls } from '../../ui/Field';
import { ACTIVE_DISPATCH, PRIORITY_TONE, needsApproval, when } from '../../../lib/dispatch';
import { DispatchPill } from './DispatchPills';
import type { Dispatch, DispatchStatus } from '../../../types/routeiq';

const TH = 'py-3 px-4 text-left';
const HEAD = 'bg-slate-100/80 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700/70 text-xs font-semibold text-slate-500 dark:text-slate-400';
const STATUSES: DispatchStatus[] = ['Pending', 'Approved', 'In Progress', 'Paused', 'Delayed', 'Completed', 'Cancelled'];

function useRows(search: string, filter: (d: Dispatch) => boolean) {
  const { state } = useFleet();
  return (local: string, status: string, priority: string) => {
    const q = `${search} ${local}`.trim().toLowerCase();
    return state.dispatches.filter(filter).filter((d) => {
      if (status !== 'All' && d.status !== status) return false;
      if (priority !== 'All' && d.priority !== priority) return false;
      if (!q) return true;
      const driver = state.drivers.find((x) => x.id === d.driverId)?.name ?? '';
      return [d.reference, d.id, d.vehicleId, driver, ...d.deliveryIds].some((x) => x.toLowerCase().includes(q));
    }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  };
}

const DispatchTable: React.FC<{ rows: Dispatch[]; onOpen: (id: string) => void; mode: 'all' | 'active' | 'history'; empty: string }> = ({ rows, onOpen, mode, empty }) => {
  const { state, fmt } = useFleet();
  const driverName = (id: string) => state.drivers.find((x) => x.id === id)?.name ?? id;
  const city = (id: string) => state.hubs.find((h) => h.id === id)?.city ?? id;
  const progress = (d: Dispatch) => state.routes.find((r) => r.id === d.routeId)?.progressPct ?? 0;
  return (
    <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
      <table className="w-full text-left border-collapse text-sm">
        <thead className="sticky top-0 z-10"><tr className={HEAD}>
          <th className={TH}>Dispatch</th><th className={TH}>Lane</th><th className={TH}>Vehicle and driver</th><th className={TH}>{mode === 'history' ? 'Started → ended' : 'Departure'}</th><th className={`${TH} text-right`}>Deliveries</th>
          <th className={TH}>{mode === 'active' ? 'Progress' : mode === 'history' ? 'Distance' : 'Priority'}</th><th className={TH}>Status</th></tr></thead>
        <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/60">
          {rows.map((d) => (
            <tr key={d.id} tabIndex={0} onClick={() => onOpen(d.id)} onKeyDown={(e) => e.key === 'Enter' && onOpen(d.id)} className="cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800/60 transition-colors">
              <td className="py-3 px-4 whitespace-nowrap"><span className="font-mono font-semibold text-slate-900 dark:text-white">{d.reference}</span>{needsApproval(d) && <span className="block text-[11px] text-amber-500">Awaiting approval</span>}</td>
              <td className="py-3 px-4 text-xs whitespace-nowrap text-slate-700 dark:text-slate-300">{city(d.originHubId)} → {city(d.destinationHubId)}</td>
              <td className="py-3 px-4 text-xs"><span className="font-mono text-slate-900 dark:text-white">{d.vehicleId}</span><span className="block text-slate-500">{driverName(d.driverId)}</span></td>
              <td className="py-3 px-4 text-xs font-mono whitespace-nowrap text-slate-700 dark:text-slate-300">{mode === 'history' ? `${when(d.startedAt ?? d.scheduledDeparture)} → ${when(d.completedAt)}` : when(d.scheduledDeparture)}</td>
              <td className="py-3 px-4 text-right font-mono text-xs">{d.deliveryIds.length}</td>
              <td className="py-3 px-4 text-xs whitespace-nowrap">
                {mode === 'active' ? <div className="flex items-center gap-2 w-32"><div className="h-1.5 flex-1 rounded bg-slate-200 dark:bg-slate-700 overflow-hidden"><div className="h-full bg-gradient-to-r from-blue-500 to-cyan-400" style={{ width: `${progress(d)}%` }} /></div><span className="font-mono">{progress(d)}%</span></div>
                  : mode === 'history' ? (d.actualDistanceKm ? `${fmt.km(d.actualDistanceKm)} (plan ${fmt.km(d.plannedDistanceKm)})` : '–')
                  : <span className={PRIORITY_TONE[d.priority]}>{d.priority}</span>}
              </td>
              <td className="py-3 px-4"><DispatchPill s={d.status} /></td>
            </tr>
          ))}
          {!rows.length && <tr><td colSpan={7} className="py-10 text-center text-sm text-slate-500">{empty}</td></tr>}
        </tbody>
      </table>
    </div>
  );
};

const Toolbar: React.FC<{ local: string; setLocal: (v: string) => void; status: string; setStatus: (v: string) => void; priority: string; setPriority: (v: string) => void; statuses: string[]; count: number; label: string; right?: React.ReactNode }> = (p) => (
  <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700/70 flex items-center gap-3 flex-wrap">
    <div className="relative"><Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input aria-label={`Search ${p.label}`} className={`${inputCls} !w-72 pl-8`} placeholder={`Search ${p.label}…`} value={p.local} onChange={(e) => p.setLocal(e.target.value)} /></div>
    <select aria-label="Status filter" className={`${selectCls} !w-44`} value={p.status} onChange={(e) => p.setStatus(e.target.value)}><option>All</option>{p.statuses.map((s) => <option key={s}>{s}</option>)}</select>
    <select aria-label="Priority filter" className={`${selectCls} !w-40`} value={p.priority} onChange={(e) => p.setPriority(e.target.value)}><option>All</option><option>Standard</option><option>High</option><option>Urgent</option></select>
    <span className="ml-auto font-mono text-xs text-slate-500">{p.count} {p.label}</span>
    {p.right}
  </div>
);

export const AllDispatchesTab: React.FC<{ search: string; onOpen: (id: string) => void; onNew: () => void }> = ({ search, onOpen, onNew }) => {
  const [local, setLocal] = useState(''); const [status, setStatus] = useState('All'); const [priority, setPriority] = useState('All');
  const get = useRows(search, () => true);
  const rows = useMemo(() => get(local, status, priority), [get, local, status, priority]);
  return (
    <div className="rq-card rounded-xl overflow-hidden">
      <Toolbar local={local} setLocal={setLocal} status={status} setStatus={setStatus} priority={priority} setPriority={setPriority} statuses={STATUSES} count={rows.length} label="dispatches" right={<PrimaryButton onClick={onNew}><Plus className="w-3.5 h-3.5 inline mr-1.5" />New dispatch</PrimaryButton>} />
      <DispatchTable rows={rows} onOpen={onOpen} mode="all" empty="No dispatches match these filters." />
    </div>
  );
};

export const ActiveTripsTab: React.FC<{ search: string; onOpen: (id: string) => void }> = ({ search, onOpen }) => {
  const [local, setLocal] = useState(''); const [status, setStatus] = useState('All'); const [priority, setPriority] = useState('All');
  const get = useRows(search, (d) => ACTIVE_DISPATCH.includes(d.status));
  const rows = useMemo(() => get(local, status, priority), [get, local, status, priority]);
  return (
    <div className="rq-card rounded-xl overflow-hidden">
      <Toolbar local={local} setLocal={setLocal} status={status} setStatus={setStatus} priority={priority} setPriority={setPriority} statuses={ACTIVE_DISPATCH} count={rows.length} label="active trips" />
      <DispatchTable rows={rows} onOpen={onOpen} mode="active" empty="No trips are on the road right now." />
    </div>
  );
};

export const HistoryTab: React.FC<{ search: string; onOpen: (id: string) => void }> = ({ search, onOpen }) => {
  const [local, setLocal] = useState(''); const [status, setStatus] = useState('All'); const [priority, setPriority] = useState('All');
  const get = useRows(search, (d) => d.status === 'Completed' || d.status === 'Cancelled');
  const rows = useMemo(() => get(local, status, priority), [get, local, status, priority]);
  return (
    <div className="rq-card rounded-xl overflow-hidden">
      <Toolbar local={local} setLocal={setLocal} status={status} setStatus={setStatus} priority={priority} setPriority={setPriority} statuses={['Completed', 'Cancelled']} count={rows.length} label="past dispatches" />
      <DispatchTable rows={rows} onOpen={onOpen} mode="history" empty="No completed or cancelled dispatches match." />
    </div>
  );
};
