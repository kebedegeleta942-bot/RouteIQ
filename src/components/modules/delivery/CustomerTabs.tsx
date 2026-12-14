import React, { useState } from 'react';
import { Building2, Plus, Search } from 'lucide-react';
import { useFleet } from '../../../store/fleetStore';
import { GhostButton, PrimaryButton, inputCls, selectCls } from '../../ui/Field';
import { useToast } from '../../ui/Toast';
import { AGREEMENT_TONE, CUSTOMER_TONE, FEEDBACK_TONE, agreementStatusOf, customerStats } from '../../../lib/delivery';
import { AgreementFormDialog, CustomerDetailDialog, CustomerFormDialog, FeedbackFormDialog, Stars } from './CustomerDialogs';
import { Modal } from '../../ui/Modal';
import { Field, FormMessages, textareaCls } from '../../ui/Field';
import type { FeedbackResolution } from '../../../types/routeiq';

const HEAD = 'bg-slate-100/80 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700/70 text-xs font-semibold text-slate-500 dark:text-slate-400';
const TH = 'py-3 px-4 text-left';

export const CustomersTab: React.FC<{ search: string; onOpenDelivery: (id: string) => void }> = ({ search, onOpenDelivery }) => {
  const { state } = useFleet();
  const [local, setLocal] = useState('');
  const [type, setType] = useState('All');
  const [status, setStatus] = useState('All');
  const [open, setOpen] = useState<string | null>(null);
  const [reg, setReg] = useState(false);
  const q = (search + ' ' + local).trim().toLowerCase();
  const rows = state.customers.filter((c) => (type === 'All' || c.type === type) && (status === 'All' || c.status === status) && (!q || [c.id, c.name, c.contactPerson, c.city, c.email, c.phone].some((x) => x.toLowerCase().includes(q))));
  return (
    <div className="rq-card rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700/70 flex items-center gap-3 flex-wrap">
        <div className="relative"><Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input aria-label="Search customers" className={`${inputCls} !w-64 pl-8`} placeholder="Search customer, contact, city…" value={local} onChange={(e) => setLocal(e.target.value)} /></div>
        <select aria-label="Customer type filter" className={`${selectCls} !w-40`} value={type} onChange={(e) => setType(e.target.value)}><option>All</option><option>Business</option><option>Manufacturer</option><option>Retailer</option><option>Government</option><option>Individual</option></select>
        <select aria-label="Customer status filter" className={`${selectCls} !w-36`} value={status} onChange={(e) => setStatus(e.target.value)}><option>All</option><option>Active</option><option>Inactive</option><option>Suspended</option></select>
        <span className="ml-auto font-mono text-xs text-slate-500">{rows.length} customers</span>
        <PrimaryButton onClick={() => setReg(true)}><Plus className="w-3.5 h-3.5 inline mr-1" />Register customer</PrimaryButton>
      </div>
      <div className="max-h-[560px] overflow-y-auto"><table className="w-full text-sm"><thead className="sticky top-0"><tr className={HEAD}><th className={TH}>Customer</th><th className={TH}>Type</th><th className={TH}>Contact</th><th className={TH}>City</th><th className={`${TH} text-right`}>Deliveries</th><th className={TH}>Rating</th><th className={TH}>Status</th></tr></thead>
        <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/60">{rows.map((c) => { const st = customerStats(c, state.deliveries, state.customerFeedback); return (
          <tr key={c.id} tabIndex={0} onClick={() => setOpen(c.id)} onKeyDown={(e) => e.key === 'Enter' && setOpen(c.id)} className="cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800/60">
            <td className="py-3 px-4"><p className="font-medium text-slate-900 dark:text-white">{c.name}</p><p className="font-mono text-[11px] text-slate-500">{c.id}</p></td>
            <td className="py-3 px-4 text-xs">{c.type}</td><td className="py-3 px-4 text-xs">{c.contactPerson}<span className="block text-slate-500">{c.phone}</span></td><td className="py-3 px-4 text-xs">{c.city}</td>
            <td className="py-3 px-4 text-right font-mono text-xs">{st.deliveries.length}<span className="text-slate-500"> · {st.active.length} active</span></td>
            <td className="py-3 px-4">{st.avgRating !== null ? <span className="inline-flex items-center gap-1.5"><Stars n={st.avgRating} /><span className="text-[11px] text-slate-500">{st.avgRating.toFixed(1)}</span></span> : <span className="text-xs text-slate-400">–</span>}</td>
            <td className="py-3 px-4"><span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${CUSTOMER_TONE[c.status]}`}>{c.status}</span></td></tr>); })}
          {!rows.length && <tr><td colSpan={7} className="py-10 text-center text-sm text-slate-500"><Building2 className="w-5 h-5 mx-auto mb-2 text-slate-400" />No customers match.</td></tr>}</tbody></table></div>
      {open && <CustomerDetailDialog customerId={open} onClose={() => setOpen(null)} onOpenDelivery={onOpenDelivery} />}
      {reg && <CustomerFormDialog onClose={() => setReg(false)} onSaved={(c) => setOpen(c.id)} />}
    </div>
  );
};

export const AgreementsTab: React.FC<{ search: string }> = ({ search }) => {
  const { state, actions, fmt } = useFleet();
  const toast = useToast();
  const [status, setStatus] = useState('All');
  const [add, setAdd] = useState(false);
  const [term, setTerm] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [err, setErr] = useState<string[]>([]);
  const q = search.trim().toLowerCase();
  const rows = state.agreements.map((a) => ({ a, s: agreementStatusOf(a), c: state.customers.find((c) => c.id === a.customerId) })).filter(({ a, s, c }) => (status === 'All' || s === status) && (!q || [a.reference, a.serviceType, c?.name ?? ''].some((x) => x.toLowerCase().includes(q))));
  const active = rows.filter((r) => r.s === 'Active');
  const doTerminate = () => { const r = actions.terminateAgreement(term!, reason); if (!r.ok) { setErr([r.error]); return; } toast('info', 'Agreement terminated.'); setTerm(null); setReason(''); setErr([]); };
  return (
    <div className="rq-card rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700/70 flex items-center gap-3">
        <select aria-label="Agreement status filter" className={`${selectCls} !w-40`} value={status} onChange={(e) => setStatus(e.target.value)}><option>All</option><option>Active</option><option>Pending</option><option>Expired</option><option>Terminated</option></select>
        <span className="font-mono text-xs text-slate-500">{rows.length} agreements · {active.length} active · {fmt.money(active.reduce((s, r) => s + r.a.valueUsd, 0))} active value</span>
        <PrimaryButton className="ml-auto" onClick={() => setAdd(true)}><Plus className="w-3.5 h-3.5 inline mr-1" />New agreement</PrimaryButton>
      </div>
      <table className="w-full text-sm"><thead><tr className={HEAD}><th className={TH}>Reference</th><th className={TH}>Customer</th><th className={TH}>Service</th><th className={TH}>Period</th><th className={`${TH} text-right`}>Value</th><th className={TH}>Status</th><th className={`${TH} text-right`}>Actions</th></tr></thead>
        <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/60">{rows.map(({ a, s, c }) => <tr key={a.id} className="hover:bg-slate-100/70 dark:hover:bg-slate-800/60"><td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 dark:text-white">{a.reference}{a.documents.length > 0 && <span className="ml-1.5 text-[10px] text-slate-500">{a.documents.length} file</span>}</td><td className="py-3 px-4 text-xs">{c?.name ?? a.customerId}</td><td className="py-3 px-4 text-xs">{a.serviceType}</td><td className="py-3 px-4 text-xs font-mono">{a.startDate} to {a.endDate}</td><td className="py-3 px-4 text-right font-mono text-xs">{fmt.money(a.valueUsd)}</td><td className="py-3 px-4"><span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${AGREEMENT_TONE[s]}`}>{s}</span></td><td className="py-3 px-4 text-right">{(s === 'Active' || s === 'Pending') && <GhostButton className="!px-2.5 !py-1 !text-rose-600" onClick={() => setTerm(a.id)}>Terminate</GhostButton>}</td></tr>)}
          {!rows.length && <tr><td colSpan={7} className="py-10 text-center text-sm text-slate-500">No agreements match.</td></tr>}</tbody></table>
      {add && <AgreementFormDialog onClose={() => setAdd(false)} />}
      {term && <Modal title="Terminate agreement" onClose={() => { setTerm(null); setErr([]); }} width="md" footer={<><GhostButton onClick={() => setTerm(null)}>Keep agreement</GhostButton><PrimaryButton onClick={doTerminate} className="!bg-none !bg-rose-600">Terminate</PrimaryButton></>}><div className="space-y-4"><Field label="Reason" required><textarea className={textareaCls} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} /></Field><FormMessages errors={err} /></div></Modal>}
    </div>
  );
};

export const FeedbackTab: React.FC<{ search: string; onOpenDelivery: (id: string) => void }> = ({ search, onOpenDelivery }) => {
  const { state, actions } = useFleet();
  const toast = useToast();
  const [res, setRes] = useState('All');
  const [add, setAdd] = useState(false);
  const [target, setTarget] = useState<{ id: string; to: FeedbackResolution } | null>(null);
  const [note, setNote] = useState('');
  const [err, setErr] = useState<string[]>([]);
  const q = search.trim().toLowerCase();
  const rows = state.customerFeedback.map((f) => ({ f, c: state.customers.find((c) => c.id === f.customerId) })).filter(({ f, c }) => (res === 'All' || f.resolution === res) && (!q || [c?.name ?? '', f.comment, f.deliveryId ?? ''].some((x) => x.toLowerCase().includes(q)))).sort((a, b) => b.f.at.localeCompare(a.f.at));
  const avg = state.customerFeedback.length ? state.customerFeedback.reduce((s, f) => s + f.rating, 0) / state.customerFeedback.length : 0;
  const save = () => { const r = actions.resolveCustomerFeedback(target!.id, target!.to, note); if (!r.ok) { setErr([r.error]); return; } toast('success', `Feedback marked ${target!.to.toLowerCase()}.`); setTarget(null); setNote(''); setErr([]); };
  return (
    <div className="rq-card rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700/70 flex items-center gap-3">
        <select aria-label="Resolution filter" className={`${selectCls} !w-40`} value={res} onChange={(e) => setRes(e.target.value)}><option>All</option><option>Open</option><option>Acknowledged</option><option>Resolved</option></select>
        <span className="font-mono text-xs text-slate-500">{rows.length} entries · average {avg.toFixed(1)} · {state.customerFeedback.filter((f) => f.resolution === 'Open').length} open</span>
        <PrimaryButton className="ml-auto" onClick={() => setAdd(true)}><Plus className="w-3.5 h-3.5 inline mr-1" />Record feedback</PrimaryButton>
      </div>
      <div className="max-h-[560px] overflow-y-auto divide-y divide-slate-200/70 dark:divide-slate-700/60">
        {rows.map(({ f, c }) => <div key={f.id} className="px-5 py-3.5 flex gap-4 items-start">
          <div className="w-44 shrink-0"><p className="text-xs font-medium text-slate-900 dark:text-white">{c?.name ?? f.customerId}</p><Stars n={f.rating} />{f.deliveryId && <button type="button" onClick={() => onOpenDelivery(f.deliveryId!)} className="block text-[11px] font-mono text-blue-600 dark:text-blue-400 hover:underline mt-0.5">{f.deliveryId}</button>}</div>
          <div className="flex-1 text-xs"><p className="text-slate-800 dark:text-slate-100">{f.comment}</p><p className="text-slate-500 mt-0.5">{new Date(f.at).toLocaleDateString()}{f.resolutionNote ? ` · ${f.resolutionNote}` : ''}</p></div>
          <div className="flex items-center gap-2 shrink-0"><span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${FEEDBACK_TONE[f.resolution]}`}>{f.resolution}</span>
            {f.resolution === 'Open' && <GhostButton className="!px-2 !py-1" onClick={() => setTarget({ id: f.id, to: 'Acknowledged' })}>Acknowledge</GhostButton>}
            {f.resolution !== 'Resolved' && <PrimaryButton className="!px-2 !py-1" onClick={() => setTarget({ id: f.id, to: 'Resolved' })}>Resolve</PrimaryButton>}</div>
        </div>)}
        {!rows.length && <p className="py-10 text-center text-sm text-slate-500">No feedback matches.</p>}
      </div>
      {add && <FeedbackFormDialog onClose={() => setAdd(false)} />}
      {target && <Modal title={target.to === 'Resolved' ? 'Resolve feedback' : 'Acknowledge feedback'} onClose={() => { setTarget(null); setErr([]); }} width="md" footer={<><GhostButton onClick={() => setTarget(null)}>Cancel</GhostButton><PrimaryButton onClick={save}>Save</PrimaryButton></>}><div className="space-y-4"><Field label={target.to === 'Resolved' ? 'How was it resolved?' : 'Note'} required={target.to === 'Resolved'}><textarea className={textareaCls} rows={3} value={note} onChange={(e) => setNote(e.target.value)} /></Field><FormMessages errors={err} /></div></Modal>}
    </div>
  );
};
