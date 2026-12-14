import React, { useEffect, useRef, useState } from 'react';
import { Eraser, PenLine } from 'lucide-react';
import { Modal } from '../../ui/Modal';
import { Field, FormMessages, GhostButton, PrimaryButton, inputCls, selectCls, textareaCls } from '../../ui/Field';
import { useToast } from '../../ui/Toast';
import { useFleet } from '../../../store/fleetStore';
import { FilePicker } from '../documents/DocumentDialogs';
import { FAILURE_REASONS } from '../../../lib/delivery';
import type { CustomerDelivery, DocumentFile } from '../../../types/routeiq';

/** Pointer-drawn signature capture. Returns a PNG data URL, or undefined while the pad is empty. */
export const SignaturePad: React.FC<{ onChange: (url: string | undefined) => void }> = ({ onChange }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [empty, setEmpty] = useState(true);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const ctx = c.getContext('2d'); if (!ctx) return;
    ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.strokeStyle = '#1e3a8a';
  }, []);
  const pos = (e: React.PointerEvent<HTMLCanvasElement>) => { const r = e.currentTarget.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * e.currentTarget.width, y: ((e.clientY - r.top) / r.height) * e.currentTarget.height }; };
  const down = (e: React.PointerEvent<HTMLCanvasElement>) => { const ctx = e.currentTarget.getContext('2d'); if (!ctx) return; drawing.current = true; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* capture is optional */ } const p = pos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => { if (!drawing.current) return; const ctx = e.currentTarget.getContext('2d'); if (!ctx) return; const p = pos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); };
  const up = (e: React.PointerEvent<HTMLCanvasElement>) => { if (!drawing.current) return; drawing.current = false; setEmpty(false); onChange(e.currentTarget.toDataURL('image/png')); };
  const clear = () => { const c = ref.current; if (!c) return; c.getContext('2d')?.clearRect(0, 0, c.width, c.height); setEmpty(true); onChange(undefined); };
  return (
    // The pad sits inside a <label>, which would forward clicks to the Clear button and wipe the stroke.
    <div onClick={(e) => e.preventDefault()}>
      <div className="relative rounded-lg border border-dashed border-slate-400/60 bg-white">
        <canvas ref={ref} width={520} height={150} aria-label="Signature pad" className="w-full h-[120px] touch-none cursor-crosshair rounded-lg" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up} />
        {empty && <span className="absolute inset-0 flex items-center justify-center gap-1.5 text-xs text-slate-400 pointer-events-none"><PenLine className="w-3.5 h-3.5" />Sign here with a mouse or finger</span>}
      </div>
      <button type="button" onClick={clear} className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-rose-500"><Eraser className="w-3 h-3" />Clear signature</button>
    </div>
  );
};

export const PodDialog: React.FC<{ delivery: CustomerDelivery; onClose: () => void }> = ({ delivery, onClose }) => {
  const { actions } = useFleet();
  const toast = useToast();
  const [name, setName] = useState(delivery.recipientName ?? '');
  const [sig, setSig] = useState<string | undefined>();
  const [photo, setPhoto] = useState<DocumentFile | undefined>();
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const already = delivery.status === 'Delivered';
  const save = () => {
    const r = actions.recordProofOfDelivery(delivery.id, { recipientName: name, signatureDataUrl: sig, photo, notes });
    if (!r.ok) { setErrors(r.errors?.length ? r.errors : [r.error]); return; }
    toast('success', already ? `Proof of delivery added to ${delivery.id}.` : `${delivery.id} delivered and signed for by ${name.trim()}.`);
    onClose();
  };
  return (
    <Modal title={already ? 'Add proof of delivery' : 'Complete delivery'} subtitle={`${delivery.id} · ${delivery.customerName} · ${delivery.destinationCity}`} onClose={onClose} width="lg"
      footer={<><GhostButton onClick={onClose}>Cancel</GhostButton><PrimaryButton onClick={save}>{already ? 'Save proof' : 'Confirm delivery'}</PrimaryButton></>}>
      <div className="space-y-4">
        <p className="text-[11px] text-slate-500 dark:text-slate-400">Demonstration capture. The signature and photo are stored in this browser only and are not sent to a server.</p>
        <Field label="Recipient name" required><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Recipient signature" required><SignaturePad onChange={setSig} /></Field>
        <FilePicker label="Delivery photograph" value={photo} onChange={setPhoto} />
        <Field label="Delivery notes"><textarea className={textareaCls} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        <FormMessages errors={errors} />
      </div>
    </Modal>
  );
};

export const FailDialog: React.FC<{ delivery: CustomerDelivery; onClose: () => void }> = ({ delivery, onClose }) => {
  const { actions } = useFleet();
  const toast = useToast();
  const [reason, setReason] = useState(FAILURE_REASONS[0]);
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const save = () => {
    const r = actions.failDelivery(delivery.id, reason, notes);
    if (!r.ok) { setErrors([r.error]); return; }
    toast('info', `${delivery.id} marked failed. The customer notice is simulated.`);
    onClose();
  };
  return (
    <Modal title="Mark delivery failed" subtitle={`${delivery.id} · attempt ${(delivery.attempts?.length ?? 0) + 1}`} onClose={onClose} width="md"
      footer={<><GhostButton onClick={onClose}>Cancel</GhostButton><PrimaryButton onClick={save}>Record failed attempt</PrimaryButton></>}>
      <div className="space-y-4">
        <Field label="Failure reason" required><select className={selectCls} value={reason} onChange={(e) => setReason(e.target.value)}>{FAILURE_REASONS.map((r) => <option key={r}>{r}</option>)}</select></Field>
        <Field label="Notes"><textarea className={textareaCls} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        <FormMessages errors={errors} />
      </div>
    </Modal>
  );
};

const localInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

export const RescheduleDialog: React.FC<{ delivery: CustomerDelivery; onClose: () => void }> = ({ delivery, onClose }) => {
  const { actions } = useFleet();
  const toast = useToast();
  const [when, setWhen] = useState(localInput(new Date(Date.now() + 24 * 3600000)));
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const save = () => {
    const r = actions.rescheduleDelivery(delivery.id, when, note);
    if (!r.ok) { setErrors([r.error]); return; }
    toast('success', `${delivery.id} rescheduled and returned to the unassigned list for dispatch.`);
    onClose();
  };
  return (
    <Modal title="Reschedule delivery" subtitle={`${delivery.id} · ${delivery.customerName}`} onClose={onClose} width="md"
      footer={<><GhostButton onClick={onClose}>Cancel</GhostButton><PrimaryButton onClick={save}>Reschedule</PrimaryButton></>}>
      <div className="space-y-4">
        <p className="text-xs text-slate-500 dark:text-slate-400">The delivery goes back to Pending with the earlier attempts kept in its history. Assign a vehicle and driver again from Dispatch.</p>
        <Field label="New delivery deadline" required><input type="datetime-local" className={inputCls} value={when} onChange={(e) => setWhen(e.target.value)} /></Field>
        <Field label="Note"><input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <FormMessages errors={errors} />
      </div>
    </Modal>
  );
};

export const CancelDeliveryDialog: React.FC<{ delivery: CustomerDelivery; onClose: () => void }> = ({ delivery, onClose }) => {
  const { actions } = useFleet();
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const save = () => {
    const r = actions.cancelDelivery(delivery.id, reason);
    if (!r.ok) { setErrors([r.error]); return; }
    toast('info', `${delivery.id} cancelled.`);
    onClose();
  };
  return (
    <Modal title="Cancel delivery" subtitle={`${delivery.id} · ${delivery.customerName}`} onClose={onClose} width="md"
      footer={<><GhostButton onClick={onClose}>Keep delivery</GhostButton><PrimaryButton onClick={save} className="!bg-none !bg-rose-600 hover:!bg-rose-500">Cancel delivery</PrimaryButton></>}>
      <div className="space-y-4">
        <Field label="Reason" required><input className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        <FormMessages errors={errors} />
      </div>
    </Modal>
  );
};

export const SendMessageDialog: React.FC<{ delivery: CustomerDelivery; onClose: () => void }> = ({ delivery, onClose }) => {
  const { actions } = useFleet();
  const toast = useToast();
  const [channel, setChannel] = useState<'SMS' | 'Email'>('SMS');
  const [subject, setSubject] = useState('Delivery update');
  const [body, setBody] = useState(`Update on delivery ${delivery.trackingNumber}: `);
  const [errors, setErrors] = useState<string[]>([]);
  const send = () => {
    const r = actions.sendDeliveryMessage(delivery.id, channel, subject, body);
    if (!r.ok) { setErrors([r.error]); return; }
    toast('info', 'Message logged. No email or SMS provider is connected, so nothing was sent.');
    onClose();
  };
  return (
    <Modal title="Message customer" subtitle={`${delivery.customerName} · ${delivery.trackingNumber}`} onClose={onClose} width="md"
      footer={<><GhostButton onClick={onClose}>Cancel</GhostButton><PrimaryButton onClick={send}>Log simulated message</PrimaryButton></>}>
      <div className="space-y-4">
        <p className="text-[11px] rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-300 px-3 py-2">Simulated. No email or SMS provider is connected, so this message is only recorded in the communication history.</p>
        <Field label="Channel"><select className={selectCls} value={channel} onChange={(e) => setChannel(e.target.value as 'SMS' | 'Email')}><option>SMS</option><option>Email</option></select></Field>
        <Field label="Subject" required><input className={inputCls} value={subject} onChange={(e) => setSubject(e.target.value)} /></Field>
        <Field label="Message" required><textarea className={textareaCls} rows={4} value={body} onChange={(e) => setBody(e.target.value)} /></Field>
        <FormMessages errors={errors} />
      </div>
    </Modal>
  );
};
