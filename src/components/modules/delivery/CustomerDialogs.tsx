import React, { useState } from 'react';
import { Building2, Star } from 'lucide-react';
import { Modal } from '../../ui/Modal';
import { Field, FormMessages, GhostButton, PrimaryButton, inputCls, selectCls, textareaCls } from '../../ui/Field';
import { useToast } from '../../ui/Toast';
import { useFleet } from '../../../store/fleetStore';
import { FilePicker } from '../documents/DocumentDialogs';
import { AGREEMENT_TONE, CUSTOMER_TONE, FEEDBACK_TONE, agreementStatusOf, customerStats } from '../../../lib/delivery';
import { StatusPill } from './DeliveryDetailDialog';
import type { Customer, CustomerType, DocumentFile } from '../../../types/routeiq';

export const CUSTOMER_TYPES: CustomerType[] = ['Business', 'Manufacturer', 'Retailer', 'Government', 'Individual'];

export const Stars: React.FC<{ n: number }> = ({ n }) => <span className="inline-flex" aria-label={`${n} out of 5`}>{[1, 2, 3, 4, 5].map((i) => <Star key={i} className={`w-3 h-3 ${i <= Math.round(n) ? 'fill-amber-400 text-amber-400' : 'text-slate-300 dark:text-slate-600'}`} />)}</span>;

export const CustomerFormDialog: React.FC<{ customer?: Customer; onClose: () => void; onSaved?: (c: Customer) => void }> = ({ customer, onClose, onSaved }) => {
  const { actions } = useFleet();
  const toast = useToast();
  const edit = !!customer;
  const [f, setF] = useState({ name: customer?.name ?? '', type: customer?.type ?? ('Business' as CustomerType), contactPerson: customer?.contactPerson ?? '', phone: customer?.phone ?? '+251 9', email: customer?.email ?? '', address: customer?.address ?? '', city: customer?.city ?? '', notes: customer?.notes ?? '' });
  const [errors, setErrors] = useState<string[]>([]);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));
  const save = () => {
    const r = edit ? actions.updateCustomer(customer!.id, f) : actions.registerCustomer(f);
    if (!r.ok) { setErrors(r.errors?.length ? r.errors : [r.error]); return; }
    toast('success', edit ? 'Customer updated.' : `${f.name.trim()} registered.`);
    if (!edit) onSaved?.((r as { data?: Customer }).data!);
    onClose();
  };
  return (
    <Modal title={edit ? 'Edit customer' : 'Register customer'} subtitle={edit ? customer!.id : 'New customer record'} icon={<Building2 className="w-5 h-5" />} onClose={onClose} width="lg"
      footer={<><GhostButton onClick={onClose}>Cancel</GhostButton><PrimaryButton onClick={save}>{edit ? 'Save changes' : 'Register customer'}</PrimaryButton></>}>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Name or company" required className="col-span-2"><input className={inputCls} value={f.name} onChange={(e) => set('name', e.target.value)} /></Field>
        <Field label="Customer type"><select className={selectCls} value={f.type} onChange={(e) => set('type', e.target.value as CustomerType)}>{CUSTOMER_TYPES.map((t) => <option key={t}>{t}</option>)}</select></Field>
        <Field label="Contact person" required><input className={inputCls} value={f.contactPerson} onChange={(e) => set('contactPerson', e.target.value)} /></Field>
        <Field label="Phone" required><input className={inputCls} value={f.phone} onChange={(e) => set('phone', e.target.value)} /></Field>
        <Field label="Email" required><input className={inputCls} value={f.email} onChange={(e) => set('email', e.target.value)} /></Field>
        <Field label="Address" required><input className={inputCls} value={f.address} onChange={(e) => set('address', e.target.value)} /></Field>
        <Field label="City" required><input className={inputCls} value={f.city} onChange={(e) => set('city', e.target.value)} /></Field>
        <Field label="Notes" className="col-span-2"><textarea className={textareaCls} rows={2} value={f.notes} onChange={(e) => set('notes', e.target.value)} /></Field>
        <div className="col-span-2"><FormMessages errors={errors} /></div>
      </div>
    </Modal>
  );
};

export const AgreementFormDialog: React.FC<{ presetCustomerId?: string; onClose: () => void }> = ({ presetCustomerId, onClose }) => {
  const { state, actions } = useFleet();
  const toast = useToast();
  const today = new Date().toISOString().slice(0, 10);
  const [f, setF] = useState({ customerId: presetCustomerId ?? '', serviceType: 'Regular freight', startDate: today, endDate: '', valueUsd: 20000, conditions: '' });
  const [doc, setDoc] = useState<DocumentFile | undefined>();
  const [errors, setErrors] = useState<string[]>([]);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));
  const save = () => {
    const r = actions.addAgreement({ ...f, document: doc });
    if (!r.ok) { setErrors(r.errors?.length ? r.errors : [r.error]); return; }
    toast('success', 'Service agreement recorded.');
    onClose();
  };
  return (
    <Modal title="New service agreement" onClose={onClose} width="lg" footer={<><GhostButton onClick={onClose}>Cancel</GhostButton><PrimaryButton onClick={save}>Save agreement</PrimaryButton></>}>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Customer" required><select className={selectCls} value={f.customerId} onChange={(e) => set('customerId', e.target.value)}><option value="">Select customer</option>{state.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <Field label="Service type" required><input className={inputCls} value={f.serviceType} onChange={(e) => set('serviceType', e.target.value)} /></Field>
        <Field label="Start date" required><input type="date" className={inputCls} value={f.startDate} onChange={(e) => set('startDate', e.target.value)} /></Field>
        <Field label="End date" required><input type="date" className={inputCls} value={f.endDate} onChange={(e) => set('endDate', e.target.value)} /></Field>
        <Field label="Contract value (USD)" required hint="Stored in USD; shown in your chosen currency elsewhere."><input type="number" min={0} className={inputCls} value={f.valueUsd} onChange={(e) => set('valueUsd', Number(e.target.value))} /></Field>
        <FilePicker label="Agreement document" value={doc} onChange={setDoc} />
        <Field label="Service conditions" className="col-span-2"><textarea className={textareaCls} rows={3} value={f.conditions} onChange={(e) => set('conditions', e.target.value)} /></Field>
        <div className="col-span-2"><FormMessages errors={errors} /></div>
      </div>
    </Modal>
  );
};

export const FeedbackFormDialog: React.FC<{ presetCustomerId?: string; presetDeliveryId?: string; onClose: () => void }> = ({ presetCustomerId, presetDeliveryId, onClose }) => {
  const { state, actions } = useFleet();
  const toast = useToast();
  const [customerId, setCustomerId] = useState(presetCustomerId ?? '');
  const [deliveryId, setDeliveryId] = useState(presetDeliveryId ?? '');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const mine = state.deliveries.filter((d) => d.customerId === customerId && d.status === 'Delivered');
  const save = () => {
    const r = actions.addCustomerFeedback({ customerId, deliveryId: deliveryId || undefined, rating, comment });
    if (!r.ok) { setErrors([r.error]); return; }
    toast('success', rating <= 3 ? 'Feedback recorded and opened for follow-up.' : 'Feedback recorded.');
    onClose();
  };
  return (
    <Modal title="Record customer feedback" onClose={onClose} width="md" footer={<><GhostButton onClick={onClose}>Cancel</GhostButton><PrimaryButton onClick={save}>Save feedback</PrimaryButton></>}>
      <div className="space-y-4">
        <Field label="Customer" required><select className={selectCls} value={customerId} onChange={(e) => { setCustomerId(e.target.value); setDeliveryId(''); }}><option value="">Select customer</option>{state.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <Field label="Related delivery"><select className={selectCls} value={deliveryId} onChange={(e) => setDeliveryId(e.target.value)}><option value="">None</option>{mine.map((d) => <option key={d.id} value={d.id}>{d.id} · {d.cargoSummary}</option>)}</select></Field>
        <Field label="Rating" required><div className="flex gap-1.5">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" onClick={() => setRating(n)} aria-label={`${n} stars`} aria-pressed={rating === n} className={`w-9 h-9 rounded-lg text-sm font-semibold ${rating === n ? 'bg-blue-600 text-white' : 'rq-card-elevated text-slate-600 dark:text-slate-300'}`}>{n}</button>)}</div></Field>
        <Field label="Feedback" required><textarea className={textareaCls} rows={3} value={comment} onChange={(e) => setComment(e.target.value)} /></Field>
        <FormMessages errors={errors} />
      </div>
    </Modal>
  );
};

type CTab = 'overview' | 'deliveries' | 'billing' | 'agreements' | 'feedback';

export const CustomerDetailDialog: React.FC<{ customerId: string; onClose: () => void; onOpenDelivery: (id: string) => void }> = ({ customerId, onClose, onOpenDelivery }) => {
  const { state, actions, fmt } = useFleet();
  const toast = useToast();
  const [tab, setTab] = useState<CTab>('overview');
  const [edit, setEdit] = useState(false);
  const [agr, setAgr] = useState(false);
  const [fb, setFb] = useState(false);
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');
  const c = state.customers.find((x) => x.id === customerId);
  if (!c) return null;
  const st = customerStats(c, state.deliveries, state.customerFeedback);
  const agreements = state.agreements.filter((a) => a.customerId === c.id);
  const setStatus = (status: Customer['status']) => { const r = actions.setCustomerStatus(c.id, status, reason); if (!r.ok) { setErr(r.error); return; } setErr(''); setReason(''); toast('success', `${c.name} is now ${status}.`); };
  const tabs: Array<[CTab, string]> = [['overview', 'Overview'], ['deliveries', `Deliveries (${st.deliveries.length})`], ['billing', 'Invoices & payments'], ['agreements', `Agreements (${agreements.length})`], ['feedback', `Feedback (${st.ratings.length})`]];
  return (
    <>
      <Modal title={c.name} subtitle={`${c.id} · ${c.type} · ${c.city}`} icon={<Building2 className="w-5 h-5" />} onClose={onClose} width="xl" footer={<><GhostButton onClick={() => setEdit(true)}>Edit</GhostButton><PrimaryButton onClick={onClose}>Close</PrimaryButton></>}>
        <div className="space-y-4">
          <div className="flex gap-1 rq-card-elevated rounded-lg p-1" role="tablist" aria-label="Customer sections">
            {tabs.map(([id, label]) => <button key={id} role="tab" aria-selected={tab === id} type="button" onClick={() => setTab(id)} className={`px-3 py-1.5 rounded-md text-xs font-medium ${tab === id ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}>{label}</button>)}
          </div>
          {tab === 'overview' && (
            <div className="grid grid-cols-2 gap-5">
              <div className="rq-card-elevated rounded-xl p-4 text-xs space-y-1.5">
                <p className="font-semibold text-slate-900 dark:text-white mb-1">Contact</p>
                <p><span className="text-slate-500">Contact person </span>{c.contactPerson}</p><p><span className="text-slate-500">Phone </span>{c.phone}</p><p><span className="text-slate-500">Email </span>{c.email}</p><p><span className="text-slate-500">Address </span>{c.address}, {c.city}</p><p><span className="text-slate-500">Registered </span>{c.registeredAt}</p>
                {c.notes && <p className="text-slate-600 dark:text-slate-300 pt-1">{c.notes}</p>}
              </div>
              <div className="space-y-4">
                <div className="grid grid-cols-4 gap-2">{[['Total', st.deliveries.length], ['Active', st.active.length], ['Completed', st.completed.length], ['Failed', st.failed.length]].map(([k, v]) => <div key={k} className="rq-card-elevated rounded-lg p-2.5"><p className="text-[10px] text-slate-500">{k}</p><p className="text-lg font-semibold text-slate-900 dark:text-white">{v}</p></div>)}</div>
                <div className="rq-card-elevated rounded-xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between"><span className="text-xs font-semibold text-slate-900 dark:text-white">Account status</span><span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${CUSTOMER_TONE[c.status]}`}>{c.status}</span></div>
                  {st.avgRating !== null && <div className="flex items-center gap-2 text-xs"><Stars n={st.avgRating} /><span className="text-slate-500">{st.avgRating.toFixed(1)} average from {st.ratings.length} ratings</span></div>}
                  {c.status === 'Active' && <input aria-label="Reason" placeholder="Reason (needed for Inactive or Suspended)" className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} />}
                  <div className="flex gap-2">{c.status !== 'Active' ? <PrimaryButton onClick={() => setStatus('Active')}>Reactivate</PrimaryButton> : <><GhostButton onClick={() => setStatus('Inactive')}>Set inactive</GhostButton><GhostButton className="!text-rose-600" onClick={() => setStatus('Suspended')}>Suspend</GhostButton></>}</div>
                  {err && <p className="text-[11px] text-rose-500">{err}</p>}
                  <p className="text-[11px] text-slate-500">Inactive and suspended customers cannot receive new deliveries.</p>
                </div>
              </div>
            </div>
          )}
          {tab === 'deliveries' && (st.deliveries.length ? (
            <table className="w-full text-xs"><thead><tr className="text-left text-slate-500"><th className="py-2">Delivery</th><th>Cargo</th><th>Lane</th><th>Status</th></tr></thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/60">{st.deliveries.map((d) => <tr key={d.id} className="cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800/60" onClick={() => onOpenDelivery(d.id)}><td className="py-2 font-mono font-semibold text-slate-900 dark:text-white">{d.id}</td><td>{d.cargoSummary}</td><td>{d.originCity} → {d.destinationCity}</td><td><StatusPill s={d.status} /></td></tr>)}</tbody></table>
          ) : <p className="text-xs text-slate-500">No deliveries for this customer yet.</p>)}
          {tab === 'billing' && <div className="rq-card-elevated rounded-xl p-5 text-xs text-slate-600 dark:text-slate-300"><p className="font-semibold text-slate-900 dark:text-white mb-1">Invoices and payments</p><p>Customer invoices and payments are part of Financial Management, which is added in the Analytics update. Until then this customer has {st.completed.length} completed deliveries ready to be invoiced, and no invoices are recorded here.</p></div>}
          {tab === 'agreements' && (
            <div className="space-y-3">
              <div className="flex justify-end"><PrimaryButton onClick={() => setAgr(true)}>New agreement</PrimaryButton></div>
              {agreements.length ? agreements.map((a) => { const s = agreementStatusOf(a); return <div key={a.id} className="rq-card-elevated rounded-xl p-3.5 text-xs flex justify-between gap-3"><div><p className="font-semibold text-slate-900 dark:text-white">{a.reference} · {a.serviceType}</p><p className="text-slate-500">{a.startDate} to {a.endDate} · {fmt.money(a.valueUsd)}</p></div><span className={`self-start px-2 py-0.5 rounded text-[10px] font-semibold ${AGREEMENT_TONE[s]}`}>{s}</span></div>; }) : <p className="text-xs text-slate-500">No service agreements for this customer.</p>}
            </div>
          )}
          {tab === 'feedback' && (
            <div className="space-y-3">
              <div className="flex justify-end"><PrimaryButton onClick={() => setFb(true)}>Record feedback</PrimaryButton></div>
              {st.ratings.length ? st.ratings.map((f) => <div key={f.id} className="rq-card-elevated rounded-xl p-3.5 text-xs"><div className="flex items-center justify-between"><Stars n={f.rating} /><span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${FEEDBACK_TONE[f.resolution]}`}>{f.resolution}</span></div><p className="mt-1.5 text-slate-800 dark:text-slate-100">{f.comment}</p><p className="text-slate-500 mt-0.5">{new Date(f.at).toLocaleDateString()}{f.deliveryId ? ` · ${f.deliveryId}` : ''}</p></div>) : <p className="text-xs text-slate-500">No feedback recorded yet.</p>}
            </div>
          )}
        </div>
      </Modal>
      {edit && <CustomerFormDialog customer={c} onClose={() => setEdit(false)} />}
      {agr && <AgreementFormDialog presetCustomerId={c.id} onClose={() => setAgr(false)} />}
      {fb && <FeedbackFormDialog presetCustomerId={c.id} onClose={() => setFb(false)} />}
    </>
  );
};
