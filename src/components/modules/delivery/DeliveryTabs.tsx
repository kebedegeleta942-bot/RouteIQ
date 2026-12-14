import React, { useMemo, useState } from 'react';
import { MessageSquare, PackagePlus, PenLine, RotateCcw, Search } from 'lucide-react';
import { useFleet } from '../../../store/fleetStore';
import { GhostButton, PrimaryButton, inputCls, selectCls } from '../../ui/Field';
import { DELIVERY_STATUSES, isActive } from '../../../lib/delivery';
import { StatusPill } from './DeliveryDetailDialog';
import { PodDialog, RescheduleDialog, SendMessageDialog } from './DeliveryActionDialogs';
import type { CustomerDelivery, DeliveryStatus } from '../../../types/routeiq';

const matches = (d: CustomerDelivery, q: string) => !q || [d.id, d.trackingNumber, d.customerName, d.cargoSummary, d.originCity, d.destinationCity, d.vehicleId ?? '', d.dispatchId ?? ''].some((x) => x.toLowerCase().includes(q));
const when = (iso?: string) => (iso ? new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '–');
const TH = 'py-3 px-4 text-left';
const HEAD = 'bg-slate-100/80 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700/70 text-xs font-semibold text-slate-500 dark:text-slate-400';

export const DeliveriesTab: React.FC<{ search: string; onOpen: (id: string) => void; onNew: () => void }> = ({ search, onOpen, onNew }) => {
  const { state } = useFleet();
  const [status, setStatus] = useState<'All' | 'Active' | DeliveryStatus>('All');
  const [priority, setPriority] = useState('All');
  const [local, setLocal] = useState('');
  const q = (search + ' ' + local).trim().toLowerCase();
  const rows = useMemo(() => state.deliveries.filter((d) => (status === 'All' || (status === 'Active' ? isActive(d) : d.status === status)) && (priority === 'All' || d.priority === priority) && matches(d, (search + ' ' + local).trim().toLowerCase())).sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '')), [state.deliveries, status, priority, search, local]);
  void q;
  return (
    <div className="rq-card rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700/70 flex items-center gap-3 flex-wrap">
        <div className="relative"><Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input aria-label="Search deliveries" className={`${inputCls} !w-72 pl-8`} placeholder="Search deliveries…" value={local} onChange={(e) => setLocal(e.target.value)} /></div>
        <select aria-label="Status filter" className={`${selectCls} !w-44`} value={status} onChange={(e) => setStatus(e.target.value as typeof status)}><option>All</option><option>Active</option>{DELIVERY_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
        <select aria-label="Priority filter" className={`${selectCls} !w-44`} value={priority} onChange={(e) => setPriority(e.target.value)}><option>All</option><option>Standard</option><option>Priority</option><option>Cold-Chain Critical</option></select>
        <span className="ml-auto font-mono text-xs text-slate-500">{rows.length} deliveries</span>
        <PrimaryButton onClick={onNew}><PackagePlus className="w-3.5 h-3.5 inline mr-1.5" />New delivery</PrimaryButton>
      </div>
      <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead className="sticky top-0 z-10"><tr className={HEAD}><th className={TH}>Delivery</th><th className={TH}>Customer and cargo</th><th className={TH}>Lane</th><th className={TH}>Priority</th><th className={`${TH} text-right`}>Weight</th><th className={TH}>Deadline</th><th className={TH}>Assignment</th><th className={TH}>Status</th></tr></thead>
          <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/60">
            {rows.map((d) => (
              <tr key={d.id} tabIndex={0} onClick={() => onOpen(d.id)} onKeyDown={(e) => e.key === 'Enter' && onOpen(d.id)} className="cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800/60 transition-colors">
                <td className="py-3 px-4 whitespace-nowrap"><span className="font-mono font-semibold text-slate-900 dark:text-white">{d.id}</span><span className="block font-mono text-[11px] text-slate-500">{d.trackingNumber}</span></td>
                <td className="py-3 px-4"><p className="font-medium text-slate-900 dark:text-white">{d.customerName}</p><p className="text-xs text-slate-500">{d.cargoSummary}</p></td>
                <td className="py-3 px-4 whitespace-nowrap text-xs text-slate-700 dark:text-slate-300">{d.originCity} → {d.destinationCity}</td>
                <td className="py-3 px-4 text-xs whitespace-nowrap"><span className="block text-slate-800 dark:text-slate-200">{d.priority}</span><span className="text-slate-500">{d.tempRequirement}</span></td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-800 dark:text-slate-200">{Math.round(d.weightLbs / 2.20462).toLocaleString()} kg</td>
                <td className="py-3 px-4 font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">{d.slaWindow}</td>
                <td className="py-3 px-4 text-xs whitespace-nowrap text-slate-700 dark:text-slate-300">{d.vehicleId ?? <span className="text-slate-400">Unassigned</span>}</td>
                <td className="py-3 px-4"><StatusPill s={d.status} /></td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={8} className="py-10 text-center text-sm text-slate-500">No deliveries match these filters.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const ExceptionsTab: React.FC<{ search: string; onOpen: (id: string) => void }> = ({ search, onOpen }) => {
  const { state } = useFleet();
  const [sub, setSub] = useState<{ kind: 'resched'; d: CustomerDelivery } | null>(null);
  const q = search.trim().toLowerCase();
  const failed = state.deliveries.filter((d) => d.status === 'Failed' && matches(d, q));
  const returned = state.deliveries.filter((d) => d.status === 'Returned' && matches(d, q));
  const delayed = state.deliveries.filter((d) => (d.status === 'Delayed' || d.status === 'At Risk') && matches(d, q));
  const Section: React.FC<{ title: string; hint: string; rows: CustomerDelivery[]; action?: (d: CustomerDelivery) => React.ReactNode }> = ({ title, hint, rows, action }) => (
    <div className="rq-card rounded-xl overflow-hidden">
      <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-700/70"><p className="text-sm font-semibold text-slate-900 dark:text-white">{title} <span className="font-mono text-xs text-slate-500">({rows.length})</span></p><p className="text-xs text-slate-500">{hint}</p></div>
      {rows.length ? <table className="w-full text-sm"><thead><tr className={HEAD}><th className={TH}>Delivery</th><th className={TH}>Customer</th><th className={TH}>Reason</th><th className={TH}>Attempts</th><th className={`${TH} text-right`}>Actions</th></tr></thead>
        <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/60">{rows.map((d) => <tr key={d.id} className="hover:bg-slate-100/70 dark:hover:bg-slate-800/60"><td className="py-3 px-4 font-mono font-semibold text-slate-900 dark:text-white cursor-pointer" onClick={() => onOpen(d.id)}>{d.id}</td><td className="py-3 px-4 text-xs">{d.customerName}<span className="block text-slate-500">{d.originCity} → {d.destinationCity}</span></td><td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300">{d.failureReason ?? (d.history ? [...d.history].reverse().find((e) => e.note && e.status === d.status)?.note : undefined) ?? '–'}</td><td className="py-3 px-4 text-xs font-mono">{d.attempts?.length ?? 0}</td><td className="py-3 px-4 text-right whitespace-nowrap"><GhostButton className="!px-2.5 !py-1" onClick={() => onOpen(d.id)}>Open</GhostButton>{action?.(d)}</td></tr>)}</tbody></table>
        : <p className="px-5 py-6 text-xs text-slate-500">Nothing here right now.</p>}
    </div>
  );
  return (
    <div className="space-y-5">
      <Section title="Failed deliveries" hint="Reschedule for another attempt or return the goods to the origin hub." rows={failed} action={(d) => <PrimaryButton className="!px-2.5 !py-1 ml-2" onClick={() => setSub({ kind: 'resched', d })}><RotateCcw className="w-3 h-3 inline mr-1" />Reschedule</PrimaryButton>} />
      <Section title="Delayed and at-risk deliveries" hint="Delay and risk flags come from simulated corridor conditions and the dispatch module." rows={delayed} />
      <Section title="Returned to origin" hint="Failed deliveries that completed the return-to-origin workflow." rows={returned} />
      {sub?.kind === 'resched' && <RescheduleDialog delivery={sub.d} onClose={() => setSub(null)} />}
    </div>
  );
};

export const PodTab: React.FC<{ search: string; onOpen: (id: string) => void }> = ({ search, onOpen }) => {
  const { state } = useFleet();
  const [filter, setFilter] = useState<'All' | 'Captured' | 'Missing'>('All');
  const [capture, setCapture] = useState<CustomerDelivery | null>(null);
  const q = search.trim().toLowerCase();
  const rows = state.deliveries.filter((d) => d.status === 'Delivered' && matches(d, q) && (filter === 'All' || (filter === 'Captured') === !!d.pod)).sort((a, b) => (b.deliveredAt ?? '').localeCompare(a.deliveredAt ?? ''));
  const captured = state.deliveries.filter((d) => d.status === 'Delivered' && d.pod).length;
  const total = state.deliveries.filter((d) => d.status === 'Delivered').length;
  return (
    <div className="rq-card rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700/70 flex items-center gap-3">
        <p className="text-xs text-slate-500">{captured} of {total} completed deliveries have proof of delivery. Signatures and photos are demonstration captures stored in this browser only.</p>
        <select aria-label="Proof filter" className={`${selectCls} !w-40 ml-auto`} value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}><option>All</option><option>Captured</option><option>Missing</option></select>
      </div>
      <div className="max-h-[560px] overflow-y-auto"><table className="w-full text-sm"><thead className="sticky top-0"><tr className={HEAD}><th className={TH}>Delivery</th><th className={TH}>Customer</th><th className={TH}>Delivered</th><th className={TH}>Received by</th><th className={TH}>Proof</th><th className={`${TH} text-right`}>Actions</th></tr></thead>
        <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/60">{rows.map((d) => <tr key={d.id} className="hover:bg-slate-100/70 dark:hover:bg-slate-800/60"><td className="py-3 px-4 font-mono font-semibold text-slate-900 dark:text-white cursor-pointer" onClick={() => onOpen(d.id)}>{d.id}</td><td className="py-3 px-4 text-xs">{d.customerName}</td><td className="py-3 px-4 text-xs font-mono">{when(d.deliveredAt)}{d.onTime === false && <span className="ml-1.5 text-amber-600">late</span>}</td><td className="py-3 px-4 text-xs">{d.pod?.recipientName ?? <span className="text-slate-400">–</span>}</td>
          <td className="py-3 px-4 text-xs">{d.pod ? <span className="inline-flex items-center gap-1.5">{d.pod.signatureDataUrl && <img src={d.pod.signatureDataUrl} alt="Signature" className="h-6 bg-white rounded border border-slate-300/60" />}<span className="text-emerald-600 dark:text-emerald-400 font-medium">{d.pod.confirmation}</span></span> : <span className="text-amber-600 dark:text-amber-400">Not captured</span>}</td>
          <td className="py-3 px-4 text-right">{!d.pod ? <PrimaryButton className="!px-2.5 !py-1" onClick={() => setCapture(d)}><PenLine className="w-3 h-3 inline mr-1" />Capture proof</PrimaryButton> : <GhostButton className="!px-2.5 !py-1" onClick={() => onOpen(d.id)}>View</GhostButton>}</td></tr>)}
          {!rows.length && <tr><td colSpan={6} className="py-10 text-center text-sm text-slate-500">No deliveries match.</td></tr>}</tbody></table></div>
      {capture && <PodDialog delivery={capture} onClose={() => setCapture(null)} />}
    </div>
  );
};

export const CommsTab: React.FC<{ search: string; onOpen: (id: string) => void }> = ({ search, onOpen }) => {
  const { state } = useFleet();
  const [channel, setChannel] = useState('All');
  const [compose, setCompose] = useState<CustomerDelivery | null>(null);
  const [pick, setPick] = useState('');
  const q = search.trim().toLowerCase();
  const rows = useMemo(() => state.deliveries.flatMap((d) => (d.messages ?? []).map((m) => ({ d, m }))).filter(({ d, m }) => (channel === 'All' || m.channel === channel) && (!q || [d.id, d.customerName, m.subject, m.body].some((x) => x.toLowerCase().includes(q)))).sort((a, b) => b.m.at.localeCompare(a.m.at)).slice(0, 150), [state.deliveries, channel, q]);
  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-300 text-xs px-4 py-3">Customer notifications are simulated. They are recorded here when a delivery changes status, but no email or SMS provider is connected, so nothing is actually sent.</div>
      <div className="rq-card rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700/70 flex items-center gap-3">
          <select aria-label="Channel filter" className={`${selectCls} !w-36`} value={channel} onChange={(e) => setChannel(e.target.value)}><option>All</option><option>SMS</option><option>Email</option></select>
          <span className="font-mono text-xs text-slate-500">{rows.length} shown</span>
          <select aria-label="Delivery to message" className={`${selectCls} !w-64 ml-auto`} value={pick} onChange={(e) => setPick(e.target.value)}><option value="">Choose a delivery to message</option>{state.deliveries.filter(isActive).slice(0, 80).map((d) => <option key={d.id} value={d.id}>{d.id} · {d.customerName}</option>)}</select>
          <PrimaryButton disabled={!pick} onClick={() => setCompose(state.deliveries.find((d) => d.id === pick) ?? null)}><MessageSquare className="w-3.5 h-3.5 inline mr-1.5" />Compose</PrimaryButton>
        </div>
        <div className="max-h-[520px] overflow-y-auto"><table className="w-full text-sm"><thead className="sticky top-0"><tr className={HEAD}><th className={TH}>When</th><th className={TH}>Delivery</th><th className={TH}>Customer</th><th className={TH}>Channel</th><th className={TH}>Message</th></tr></thead>
          <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/60">{rows.map(({ d, m }) => <tr key={m.id} className="hover:bg-slate-100/70 dark:hover:bg-slate-800/60"><td className="py-2.5 px-4 text-xs font-mono whitespace-nowrap">{when(m.at)}</td><td className="py-2.5 px-4 font-mono text-xs font-semibold text-blue-600 dark:text-blue-400 cursor-pointer" onClick={() => onOpen(d.id)}>{d.id}</td><td className="py-2.5 px-4 text-xs">{d.customerName}</td><td className="py-2.5 px-4 text-xs">{m.channel} <span className="text-amber-600 dark:text-amber-400">simulated</span></td><td className="py-2.5 px-4 text-xs"><span className="font-medium text-slate-800 dark:text-slate-100">{m.subject}</span><span className="block text-slate-500">{m.body}</span></td></tr>)}
            {!rows.length && <tr><td colSpan={5} className="py-10 text-center text-sm text-slate-500">No messages yet.</td></tr>}</tbody></table></div>
      </div>
      {compose && <SendMessageDialog delivery={compose} onClose={() => setCompose(null)} />}
    </div>
  );
};
