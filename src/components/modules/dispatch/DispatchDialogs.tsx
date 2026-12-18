import React, { useMemo, useState } from 'react';
import { Modal } from '../../ui/Modal';
import { Field, FormMessages, GhostButton, PrimaryButton, inputCls, selectCls, textareaCls } from '../../ui/Field';
import { useToast } from '../../ui/Toast';
import { useFleet } from '../../../store/fleetStore';
import { availableDrivers, availableVehicles } from '../../../lib/dispatch';
import type { Dispatch } from '../../../types/routeiq';

export type DispatchAction = 'approve' | 'reject' | 'cancel' | 'delay' | 'note' | 'progress' | 'reassign';

const TITLES: Record<DispatchAction, string> = {
  approve: 'Approve dispatch', reject: 'Reject dispatch', cancel: 'Cancel dispatch', delay: 'Record a delay',
  note: 'Add operational note', progress: 'Update trip progress', reassign: 'Reassign vehicle or driver',
};

export const DispatchActionDialog: React.FC<{ dispatch: Dispatch; action: DispatchAction; onClose: () => void }> = ({ dispatch: d, action, onClose }) => {
  const { state, actions } = useFleet();
  const toast = useToast();
  const [text, setText] = useState('');
  const route = state.routes.find((r) => r.id === d.routeId);
  const [pct, setPct] = useState(route?.progressPct ?? 0);
  const [vehicleId, setVehicleId] = useState(d.vehicleId);
  const [driverId, setDriverId] = useState(d.driverId);
  const [errors, setErrors] = useState<string[]>([]);

  const vehicles = useMemo(() => {
    const list = availableVehicles(state.vehicles);
    const cur = state.vehicles.find((v) => v.id === d.vehicleId);
    return cur && !list.includes(cur) ? [cur, ...list] : list;
  }, [state.vehicles, d.vehicleId]);
  const drivers = useMemo(() => {
    const list = availableDrivers(state.drivers, state.leaves);
    const cur = state.drivers.find((x) => x.id === d.driverId);
    return cur && !list.includes(cur) ? [cur, ...list] : list;
  }, [state.drivers, state.leaves, d.driverId]);

  const submit = () => {
    let r;
    let msg = '';
    switch (action) {
      case 'approve': r = actions.approveDispatch(d.id, text); msg = `${d.reference} approved.`; break;
      case 'reject': r = actions.rejectDispatch(d.id, text); msg = `${d.reference} rejected. Its deliveries are unassigned again.`; break;
      case 'cancel': r = actions.cancelDispatch(d.id, text); msg = `${d.reference} cancelled. Its deliveries are unassigned again.`; break;
      case 'delay': r = actions.recordDelay(d.id, text); msg = `Delay recorded on ${d.reference}.`; break;
      case 'note': r = actions.addDispatchNote(d.id, text); msg = 'Note added.'; break;
      case 'progress': r = actions.advanceTrip(d.id, pct); msg = `Progress set to ${pct}% (simulated tracking).`; break;
      case 'reassign': r = actions.reassignDispatch(d.id, { vehicleId, driverId, reason: text }); msg = `${d.reference} reassigned.`; break;
    }
    if (!r.ok) { setErrors(r.errors?.length ? r.errors : [r.error]); return; }
    toast('success', msg);
    onClose();
  };

  const needsText = action !== 'progress';
  const required = ['reject', 'delay', 'note', 'reassign'].includes(action);
  const label = action === 'approve' ? 'Approval note' : action === 'reassign' ? 'Reason for reassignment' : action === 'delay' ? 'Delay reason' : action === 'note' ? 'Note' : 'Reason';
  const confirm = { approve: 'Approve', reject: 'Reject dispatch', cancel: 'Cancel dispatch', delay: 'Record delay', note: 'Add note', progress: 'Update progress', reassign: 'Reassign' }[action];

  return (
    <Modal title={TITLES[action]} subtitle={`${d.reference} · ${d.vehicleId}`} onClose={onClose} width="md"
      footer={<><GhostButton onClick={onClose}>Back</GhostButton><PrimaryButton onClick={submit}>{confirm}</PrimaryButton></>}>
      <div className="space-y-4">
        {action === 'reassign' && (<>
          {['In Progress', 'Delayed'].includes(d.status) && <p className="text-xs text-amber-500">Pause the trip first; reassigning a moving trip is not allowed.</p>}
          <Field label="Vehicle"><select className={selectCls} value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>{vehicles.map((v) => <option key={v.id} value={v.id}>{v.id} · {v.makeModel}{v.id === d.vehicleId ? ' (current)' : ''}</option>)}</select></Field>
          <Field label="Driver"><select className={selectCls} value={driverId} onChange={(e) => setDriverId(e.target.value)}>{drivers.map((x) => <option key={x.id} value={x.id}>{x.name}{x.id === d.driverId ? ' (current)' : ''}</option>)}</select></Field>
        </>)}
        {action === 'progress' && (
          <Field label={`Progress: ${pct}%`} hint="Simulated tracking value. It can only move forward."><input type="range" min={route?.progressPct ?? 0} max={99} value={pct} onChange={(e) => setPct(Number(e.target.value))} className="w-full" aria-label="Trip progress" /></Field>
        )}
        {needsText && <Field label={label} required={required}>{action === 'delay' ? <input className={inputCls} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Road closure near Adama" /> : <textarea className={textareaCls} rows={3} value={text} onChange={(e) => setText(e.target.value)} />}</Field>}
        {(action === 'cancel' || action === 'reject') && <p className="text-xs text-slate-500">Deliveries on this dispatch return to the unassigned list.</p>}
        <FormMessages errors={errors} />
      </div>
    </Modal>
  );
};
