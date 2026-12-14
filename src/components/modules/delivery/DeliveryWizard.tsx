import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, PackagePlus } from 'lucide-react';
import { Modal } from '../../ui/Modal';
import { Field, FormMessages, GhostButton, PrimaryButton, inputCls, selectCls, textareaCls } from '../../ui/Field';
import { useToast } from '../../ui/Toast';
import { useFleet } from '../../../store/fleetStore';
import { vehicleCapacityKg } from '../../../store/rules';
import { driverAvailability } from '../../../lib/safety';
import { HANDLING_OPTIONS } from '../../../lib/delivery';
import { CustomerFormDialog } from './CustomerDialogs';
import type { CustomerDelivery } from '../../../types/routeiq';

const STEPS = ['Customer', 'Pickup', 'Destination', 'Package', 'Priority', 'Schedule', 'Assignment', 'Review'];
const TEMPS = ['Ambient', 'Chilled (2–8 °C)', 'Frozen (−18 °C)'];
const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

export const DeliveryWizard: React.FC<{ presetCustomerId?: string; onClose: () => void; onCreated?: (d: CustomerDelivery) => void }> = ({ presetCustomerId, onClose, onCreated }) => {
  const { state, actions } = useFleet();
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [newCust, setNewCust] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [f, setF] = useState({
    customerId: presetCustomerId ?? '', recipientName: '', recipientPhone: '',
    originHubId: '', pickupAddress: '', destinationHubId: '', destinationAddress: '',
    packageName: '', description: '', quantity: 1, weightKg: 0, dimensions: '', handling: [] as string[], fragile: false, temperature: TEMPS[0],
    priority: 'Standard' as CustomerDelivery['priority'], scheduledPickupAt: local(new Date(Date.now() + 2 * 3600000)), slaAt: local(new Date(Date.now() + 30 * 3600000)),
    vehicleId: '', driverId: '',
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));
  const customer = state.customers.find((c) => c.id === f.customerId);
  const hub = (id: string) => state.hubs.find((h) => h.id === id);
  const pickHub = (key: 'originHubId' | 'destinationHubId', addrKey: 'pickupAddress' | 'destinationAddress', id: string) => { const h = hub(id); setF((p) => ({ ...p, [key]: id, [addrKey]: h ? `${h.name}, ${h.city}` : '' })); };

  const vehicles = useMemo(() => state.vehicles.filter((v) => v.status === 'Available' && (v.lifecycle ?? 'Active') === 'Active' && (!f.weightKg || vehicleCapacityKg(v) >= f.weightKg)), [state.vehicles, f.weightKg]);
  const drivers = useMemo(() => state.drivers.filter((d) => driverAvailability(d, state.leaves) === 'Available'), [state.drivers, state.leaves]);

  const check = (n: number): string[] => {
    const e: string[] = [];
    if (n === 0) { if (!customer) e.push('Choose a customer, or register a new one.'); else if (customer.status !== 'Active') e.push(`${customer.name} is ${customer.status} and cannot receive new deliveries.`); if (!f.recipientName.trim()) e.push('Recipient name is required.'); }
    if (n === 1 && !f.originHubId) e.push('Choose the pickup hub.');
    if (n === 2) { if (!f.destinationHubId) e.push('Choose the destination hub.'); else if (f.destinationHubId === f.originHubId) e.push('Pickup and destination must differ.'); }
    if (n === 3) { if (!f.packageName.trim()) e.push('Package name is required.'); if (!(f.quantity >= 1)) e.push('Quantity must be at least 1.'); if (!(f.weightKg > 0)) e.push('Weight must be greater than zero.'); }
    if (n === 5) { if (!f.slaAt) e.push('Set the delivery deadline.'); else if (new Date(f.slaAt).getTime() < Date.now()) e.push('The deadline must be in the future.'); if (f.scheduledPickupAt && f.slaAt && new Date(f.scheduledPickupAt) >= new Date(f.slaAt)) e.push('Pickup must be before the deadline.'); }
    if (n === 6 && (!!f.vehicleId !== !!f.driverId)) e.push('Choose both a vehicle and a driver, or leave both empty to dispatch later.');
    return e;
  };
  const next = () => { const e = check(step); setErrors(e); if (!e.length) setStep(step + 1); };
  const submit = () => {
    for (let i = 0; i < 7; i++) { const e = check(i); if (e.length) { setErrors(e); setStep(i); return; } }
    const r = actions.createDelivery({
      customerName: customer!.name, customerId: customer!.id, contactPhone: f.recipientPhone || customer!.phone, recipientName: f.recipientName, recipientPhone: f.recipientPhone || customer!.phone,
      originHubId: f.originHubId, destinationHubId: f.destinationHubId, pickupAddress: f.pickupAddress, destinationAddress: f.destinationAddress,
      packageName: f.packageName, description: f.description, quantity: f.quantity, weightKg: f.weightKg, dimensions: f.dimensions, handling: f.handling, fragile: f.fragile, temperature: f.temperature,
      priority: f.priority, scheduledPickupAt: f.scheduledPickupAt || undefined, slaAt: f.slaAt, vehicleId: f.vehicleId || undefined, driverId: f.driverId || undefined,
    });
    if (!r.ok) { setErrors(r.errors?.length ? r.errors : [r.error]); return; }
    const d = (r as { data?: CustomerDelivery }).data!;
    toast('success', d.status === 'Assigned' ? `${d.id} created and assigned to dispatch ${d.dispatchId}.` : `${d.id} created. It is waiting in Dispatch for a vehicle and driver.`);
    onCreated?.(d);
    onClose();
  };
  const toggle = (h: string) => set('handling', f.handling.includes(h) ? f.handling.filter((x) => x !== h) : [...f.handling, h]);

  return (
    <>
      <Modal title="New delivery" subtitle={`Step ${step + 1} of ${STEPS.length} · ${STEPS[step]}`} icon={<PackagePlus className="w-5 h-5" />} onClose={onClose} width="lg"
        footer={<>
          {step > 0 && <GhostButton onClick={() => { setErrors([]); setStep(step - 1); }}><ArrowLeft className="w-3.5 h-3.5 inline mr-1" />Back</GhostButton>}
          {step < STEPS.length - 1 ? <PrimaryButton onClick={next}>Next<ArrowRight className="w-3.5 h-3.5 inline ml-1" /></PrimaryButton> : <PrimaryButton onClick={submit}>Create delivery</PrimaryButton>}
        </>}>
        <div className="space-y-5">
          <ol className="flex gap-1" aria-label="Delivery steps">{STEPS.map((s, i) => <li key={s} className={`flex-1 h-1.5 rounded-full ${i <= step ? 'bg-blue-600' : 'bg-slate-200 dark:bg-slate-700'}`} title={s} />)}</ol>
          {step === 0 && (
            <div className="space-y-4">
              <Field label="Customer" required hint="Only active customers can receive new deliveries.">
                <div className="flex gap-2"><select className={selectCls} value={f.customerId} onChange={(e) => { set('customerId', e.target.value); const c = state.customers.find((x) => x.id === e.target.value); if (c) setF((p) => ({ ...p, customerId: c.id, recipientName: c.contactPerson, recipientPhone: c.phone })); }}>
                  <option value="">Select customer</option>{state.customers.filter((c) => c.status === 'Active').map((c) => <option key={c.id} value={c.id}>{c.name} · {c.city}</option>)}</select>
                <GhostButton onClick={() => setNewCust(true)}>New customer</GhostButton></div>
              </Field>
              <div className="grid grid-cols-2 gap-4"><Field label="Recipient name" required><input className={inputCls} value={f.recipientName} onChange={(e) => set('recipientName', e.target.value)} /></Field><Field label="Recipient phone"><input className={inputCls} value={f.recipientPhone} onChange={(e) => set('recipientPhone', e.target.value)} /></Field></div>
              {customer && <p className="text-xs text-slate-500">{customer.contactPerson} · {customer.email} · {customer.address}</p>}
            </div>
          )}
          {step === 1 && <div className="space-y-4"><Field label="Pickup hub" required><select className={selectCls} value={f.originHubId} onChange={(e) => pickHub('originHubId', 'pickupAddress', e.target.value)}><option value="">Select hub</option>{state.hubs.map((h) => <option key={h.id} value={h.id}>{h.code} · {h.name}, {h.city}</option>)}</select></Field><Field label="Pickup address"><input className={inputCls} value={f.pickupAddress} onChange={(e) => set('pickupAddress', e.target.value)} /></Field></div>}
          {step === 2 && <div className="space-y-4"><Field label="Destination hub" required><select className={selectCls} value={f.destinationHubId} onChange={(e) => pickHub('destinationHubId', 'destinationAddress', e.target.value)}><option value="">Select hub</option>{state.hubs.filter((h) => h.id !== f.originHubId).map((h) => <option key={h.id} value={h.id}>{h.code} · {h.name}, {h.city}</option>)}</select></Field><Field label="Delivery address"><input className={inputCls} value={f.destinationAddress} onChange={(e) => set('destinationAddress', e.target.value)} /></Field></div>}
          {step === 3 && (
            <div className="grid grid-cols-2 gap-4">
              <Field label="Package name" required><input className={inputCls} value={f.packageName} onChange={(e) => set('packageName', e.target.value)} /></Field>
              <Field label="Temperature"><select className={selectCls} value={f.temperature} onChange={(e) => set('temperature', e.target.value)}>{TEMPS.map((t) => <option key={t}>{t}</option>)}</select></Field>
              <Field label="Quantity" required><input type="number" min={1} className={inputCls} value={f.quantity} onChange={(e) => set('quantity', Number(e.target.value))} /></Field>
              <Field label="Weight (kg)" required><input type="number" min={0} className={inputCls} value={f.weightKg || ''} onChange={(e) => set('weightKg', Number(e.target.value))} /></Field>
              <Field label="Dimensions" hint="For example 120 × 80 × 60 cm"><input className={inputCls} value={f.dimensions} onChange={(e) => set('dimensions', e.target.value)} /></Field>
              <Field label="Description"><input className={inputCls} value={f.description} onChange={(e) => set('description', e.target.value)} /></Field>
              <div className="col-span-2"><p className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Special handling</p><div className="flex flex-wrap gap-2">{HANDLING_OPTIONS.map((h) => <label key={h} className={`px-2.5 py-1 rounded-lg text-xs cursor-pointer ${f.handling.includes(h) ? 'bg-blue-600 text-white' : 'rq-card-elevated text-slate-600 dark:text-slate-300'}`}><input type="checkbox" className="sr-only" checked={f.handling.includes(h)} onChange={() => toggle(h)} />{h}</label>)}</div>
                <label className="flex items-center gap-2 mt-3 text-xs text-slate-700 dark:text-slate-300"><input type="checkbox" checked={f.fragile} onChange={(e) => set('fragile', e.target.checked)} />Fragile package</label></div>
            </div>
          )}
          {step === 4 && <div className="grid grid-cols-3 gap-3">{(['Standard', 'Priority', 'Cold-Chain Critical'] as const).map((p) => <button key={p} type="button" aria-pressed={f.priority === p} onClick={() => { set('priority', p); if (p === 'Cold-Chain Critical' && f.temperature === TEMPS[0]) set('temperature', TEMPS[1]); }} className={`text-left rounded-xl p-4 border ${f.priority === p ? 'border-blue-500 bg-blue-500/10' : 'border-slate-300/60 dark:border-slate-700 rq-card-elevated'}`}><p className="text-sm font-semibold text-slate-900 dark:text-white">{p}</p><p className="text-xs text-slate-500 mt-1">{p === 'Standard' ? 'Normal handling and scheduling.' : p === 'Priority' ? 'Moves ahead of standard deliveries.' : 'Temperature must be held for the whole trip.'}</p></button>)}</div>}
          {step === 5 && <div className="grid grid-cols-2 gap-4"><Field label="Pickup time"><input type="datetime-local" className={inputCls} value={f.scheduledPickupAt} onChange={(e) => set('scheduledPickupAt', e.target.value)} /></Field><Field label="Delivery deadline" required><input type="datetime-local" className={inputCls} value={f.slaAt} onChange={(e) => set('slaAt', e.target.value)} /></Field></div>}
          {step === 6 && (
            <div className="space-y-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Optional. Leave both empty to dispatch later. A vehicle and driver chosen here create a dispatch for this one delivery, checked by the same rules as the Dispatch module.</p>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Vehicle" hint={`${vehicles.length} available${f.weightKg ? ` with capacity for ${f.weightKg} kg` : ''}`}><select className={selectCls} value={f.vehicleId} onChange={(e) => set('vehicleId', e.target.value)}><option value="">Assign later</option>{vehicles.map((v) => <option key={v.id} value={v.id}>{v.id} · {v.makeModel}</option>)}</select></Field>
                <Field label="Driver" hint={`${drivers.length} available`}><select className={selectCls} value={f.driverId} onChange={(e) => set('driverId', e.target.value)}><option value="">Assign later</option>{drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
              </div>
            </div>
          )}
          {step === 7 && (
            <div className="rq-card-elevated rounded-xl p-4 text-xs space-y-1.5">
              <p className="text-sm font-semibold text-slate-900 dark:text-white mb-1">Review</p>
              <p><span className="text-slate-500">Customer </span>{customer?.name} · recipient {f.recipientName}</p>
              <p><span className="text-slate-500">Lane </span>{hub(f.originHubId)?.city} → {hub(f.destinationHubId)?.city}</p>
              <p><span className="text-slate-500">Package </span>{f.packageName} × {f.quantity} · {f.weightKg} kg{f.dimensions ? ` · ${f.dimensions}` : ''} · {f.temperature}</p>
              {(f.handling.length > 0 || f.fragile) && <p><span className="text-slate-500">Handling </span>{[...f.handling, ...(f.fragile && !f.handling.includes('Fragile') ? ['Fragile'] : [])].join(', ')}</p>}
              <p><span className="text-slate-500">Priority </span>{f.priority}</p>
              <p><span className="text-slate-500">Pickup </span>{f.scheduledPickupAt ? new Date(f.scheduledPickupAt).toLocaleString() : 'Not set'} · <span className="text-slate-500">Deadline </span>{f.slaAt ? new Date(f.slaAt).toLocaleString() : ''}</p>
              <p><span className="text-slate-500">Assignment </span>{f.vehicleId ? `${f.vehicleId} · ${state.drivers.find((d) => d.id === f.driverId)?.name}` : 'To be dispatched later'}</p>
            </div>
          )}
          <FormMessages errors={errors} />
        </div>
      </Modal>
      {newCust && <CustomerFormDialog onClose={() => setNewCust(false)} onSaved={(c) => setF((p) => ({ ...p, customerId: c.id, recipientName: c.contactPerson, recipientPhone: c.phone }))} />}
    </>
  );
};
