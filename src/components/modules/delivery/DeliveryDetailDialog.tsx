import React, { useState } from 'react';
import { Check, MessageSquare, PackageCheck, XCircle } from 'lucide-react';
import { Modal } from '../../ui/Modal';
import { GhostButton, PrimaryButton } from '../../ui/Field';
import { useToast } from '../../ui/Toast';
import { useFleet } from '../../../store/fleetStore';
import { NEXT_DELIVERY, STATUS_TONE, timelineOf } from '../../../lib/delivery';
import { CancelDeliveryDialog, FailDialog, PodDialog, RescheduleDialog, SendMessageDialog } from './DeliveryActionDialogs';
import type { CustomerDelivery, DeliveryStatus } from '../../../types/routeiq';

export const StatusPill: React.FC<{ s: DeliveryStatus }> = ({ s }) => <span className={`px-2 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap ${STATUS_TONE[s]}`}>{s}</span>;

const PATH: DeliveryStatus[] = ['Pending', 'Assigned', 'Picked Up', 'In Transit', 'Out for Delivery', 'Delivered'];
const fmtWhen = (iso: string) => new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

export const DeliveryTimeline: React.FC<{ d: CustomerDelivery }> = ({ d }) => {
  const terminalBad = ['Failed', 'Returned', 'Cancelled'].includes(d.status);
  const delayed = d.status === 'Delayed' || d.status === 'At Risk';
  const idx = terminalBad ? PATH.findIndex((p) => timelineOf(d).some((e) => e.status === p) && p !== 'Delivered' && p !== 'Pending') : delayed ? 3 : PATH.indexOf(d.status);
  const reached = (i: number) => i <= Math.max(idx, 0) || (d.status === 'Delivered');
  return (
    <div className="flex items-center gap-1.5 flex-wrap" aria-label="Delivery timeline">
      {PATH.map((p, i) => (
        <React.Fragment key={p}>
          <span className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium ${reached(i) ? (delayed && i === 3 ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300' : 'bg-blue-600 text-white') : 'bg-slate-200/70 dark:bg-slate-800 text-slate-500'}`}>
            {reached(i) && i < Math.max(idx, d.status === 'Delivered' ? 5 : 0) && <Check className="w-3 h-3" />}{p}
          </span>
          {i < PATH.length - 1 && <span className="w-4 h-px bg-slate-300 dark:bg-slate-600" />}
        </React.Fragment>
      ))}
      {(terminalBad || delayed) && <span className={`ml-1 px-2.5 py-1 rounded-full text-[11px] font-semibold ${STATUS_TONE[d.status]}`}>{d.status}</span>}
    </div>
  );
};

const Row: React.FC<{ k: string; v?: React.ReactNode }> = ({ k, v }) => v ? <div className="flex justify-between gap-3 py-1.5 border-b border-slate-200/60 dark:border-slate-700/50 text-xs last:border-0"><span className="text-slate-500 dark:text-slate-400 shrink-0">{k}</span><span className="text-slate-800 dark:text-slate-100 text-right">{v}</span></div> : null;

export const DeliveryDetailDialog: React.FC<{ deliveryId: string; onClose: () => void; onJumpToRoute?: (routeId: string) => void }> = ({ deliveryId, onClose, onJumpToRoute }) => {
  const { state, actions } = useFleet();
  const toast = useToast();
  const [sub, setSub] = useState<'pod' | 'fail' | 'resched' | 'cancel' | 'msg' | null>(null);
  const d = state.deliveries.find((x) => x.id === deliveryId);
  if (!d) return null;
  const driver = state.drivers.find((x) => x.id === d.driverId);
  const step = (st: DeliveryStatus) => { const r = actions.advanceDelivery(d.id, st); toast(r.ok ? 'success' : 'error', r.ok ? `${d.id} is now ${st}.` : r.error); };
  const next = NEXT_DELIVERY[d.status];
  const events = timelineOf(d);
  const kg = Math.round(d.weightLbs / 2.20462);
  return (
    <>
      <Modal title={`${d.id} · ${d.customerName}`} subtitle={`${d.trackingNumber} · ${d.originCity} → ${d.destinationCity}`} icon={<PackageCheck className="w-5 h-5" />} onClose={onClose} width="xl"
        footer={<><span className="mr-auto text-[11px] text-slate-500">{d.history ? 'Timeline from recorded events' : 'Timeline from delivery dates'}</span><PrimaryButton onClick={onClose}>Close</PrimaryButton></>}>
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3"><DeliveryTimeline d={d} /><StatusPill s={d.status} /></div>
          <div className="grid grid-cols-5 gap-5">
            <div className="col-span-3 space-y-5">
              <div className="rq-card-elevated rounded-xl p-4">
                <p className="text-xs font-semibold text-slate-900 dark:text-white mb-1">Package and route</p>
                <Row k="Package" v={d.packageName ?? d.cargoSummary} /><Row k="Description" v={d.description} /><Row k="Quantity" v={d.quantity} /><Row k="Weight" v={`${kg.toLocaleString()} kg`} /><Row k="Dimensions" v={d.dimensions} />
                <Row k="Handling" v={d.handling?.join(', ')} /><Row k="Temperature" v={d.tempRequirement} /><Row k="Priority" v={d.priority} />
                <Row k="Pickup" v={d.pickupAddress ?? d.originCity} /><Row k="Destination" v={d.destinationAddress ?? d.destinationCity} />
                <Row k="Recipient" v={d.recipientName ? `${d.recipientName}${d.recipientPhone ? ` · ${d.recipientPhone}` : ''}` : undefined} /><Row k="Deadline" v={d.slaAt ? fmtWhen(d.slaAt) : d.slaWindow} />
                <Row k="Vehicle / driver" v={d.vehicleId ? `${d.vehicleId} · ${driver?.name ?? d.driverId ?? 'No driver'}` : 'Not assigned'} />
                <Row k="Dispatch" v={d.dispatchId || undefined} />
                {d.routeId && onJumpToRoute && <button type="button" onClick={() => { onClose(); onJumpToRoute(d.routeId); }} className="mt-2 text-xs text-blue-600 dark:text-blue-400 hover:underline">Track {d.routeId} on the map</button>}
                {d.cancelReason && <Row k="Cancelled because" v={d.cancelReason} />}
              </div>

              <div className="rq-card-elevated rounded-xl p-4">
                <p className="text-xs font-semibold text-slate-900 dark:text-white mb-2">Proof of delivery</p>
                {d.pod ? (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="text-xs space-y-1">
                      <p><span className="text-slate-500">Received by </span><b className="text-slate-900 dark:text-white">{d.pod.recipientName}</b></p>
                      <p><span className="text-slate-500">Delivered </span>{fmtWhen(d.pod.deliveredAt)}</p>
                      <p><span className="text-slate-500">Status </span><span className="text-emerald-600 dark:text-emerald-400 font-medium">{d.pod.confirmation}</span></p>
                      {d.pod.notes && <p className="text-slate-600 dark:text-slate-300">{d.pod.notes}</p>}
                      {d.pod.isDemo && <p className="text-[11px] text-slate-400">Demo record: sample signature, no real signing.</p>}
                    </div>
                    <div className="space-y-2">
                      {d.pod.signatureDataUrl && <img src={d.pod.signatureDataUrl} alt="Recipient signature" className="h-16 bg-white rounded border border-slate-300/60 p-1" />}
                      {d.pod.photo?.dataUrl && d.pod.photo.mime.startsWith('image/') && <img src={d.pod.photo.dataUrl} alt="Delivery photograph" className="h-24 rounded border border-slate-300/60 object-cover" />}
                      {d.pod.photo && !d.pod.photo.dataUrl && <p className="text-[11px] text-slate-500">Photo {d.pod.photo.name} is not stored in this browser.</p>}
                    </div>
                  </div>
                ) : <p className="text-xs text-slate-500 dark:text-slate-400">{d.status === 'Delivered' ? 'No proof of delivery has been captured for this delivery yet.' : 'Captured when the delivery is completed.'}</p>}
              </div>

              {!!d.attempts?.length && (
                <div className="rq-card-elevated rounded-xl p-4">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white mb-2">Attempt history</p>
                  <ul className="space-y-1.5">{d.attempts.map((a, i) => <li key={i} className="text-xs flex gap-2"><span className={`font-semibold ${a.outcome === 'Failed' ? 'text-rose-500' : 'text-emerald-500'}`}>#{i + 1} {a.outcome}</span><span className="text-slate-500">{fmtWhen(a.at)}</span><span className="text-slate-700 dark:text-slate-200">{a.reason}{a.notes ? ` — ${a.notes}` : ''}</span></li>)}</ul>
                </div>
              )}
            </div>

            <div className="col-span-2 space-y-5">
              <div className="rq-card-elevated rounded-xl p-4 space-y-2">
                <p className="text-xs font-semibold text-slate-900 dark:text-white">Actions</p>
                {next.filter((n) => !['Delivered', 'Failed', 'Cancelled'].includes(n)).map((n) => <GhostButton key={n} className="w-full" onClick={() => step(n)}>Move to {n}</GhostButton>)}
                {next.includes('Delivered') && <PrimaryButton className="w-full" onClick={() => setSub('pod')}>Complete with proof of delivery</PrimaryButton>}
                {next.includes('Failed') && <GhostButton className="w-full !text-rose-600" onClick={() => setSub('fail')}>Mark failed</GhostButton>}
                {d.status === 'Delivered' && !d.pod && <PrimaryButton className="w-full" onClick={() => setSub('pod')}>Add proof of delivery</PrimaryButton>}
                {d.status === 'Failed' && <><PrimaryButton className="w-full" onClick={() => setSub('resched')}>Reschedule delivery</PrimaryButton><GhostButton className="w-full" onClick={() => { const r = actions.returnDelivery(d.id); toast(r.ok ? 'info' : 'error', r.ok ? `${d.id} will be returned to origin.` : r.error); }}>Return to origin</GhostButton></>}
                {(d.status === 'Pending' || d.status === 'Assigned') && <GhostButton className="w-full !text-rose-600" onClick={() => setSub('cancel')}>Cancel delivery</GhostButton>}
                {!next.length && !['Delivered'].includes(d.status) && <p className="text-[11px] text-slate-500">This delivery is {d.status.toLowerCase()}; no further steps.</p>}
                <GhostButton className="w-full" onClick={() => setSub('msg')}><MessageSquare className="w-3.5 h-3.5 inline mr-1.5" />Message customer</GhostButton>
              </div>

              <div className="rq-card-elevated rounded-xl p-4">
                <p className="text-xs font-semibold text-slate-900 dark:text-white mb-2">History</p>
                <ol className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {[...events].reverse().map((e, i) => <li key={i} className="text-xs"><span className="font-medium text-slate-800 dark:text-slate-100">{e.status}</span><span className="text-slate-500"> · {fmtWhen(e.at)}</span>{e.note && <p className="text-slate-500 dark:text-slate-400">{e.note}</p>}</li>)}
                </ol>
              </div>

              <div className="rq-card-elevated rounded-xl p-4">
                <p className="text-xs font-semibold text-slate-900 dark:text-white mb-1">Customer messages <span className="font-normal text-amber-600 dark:text-amber-400">· simulated</span></p>
                {d.messages?.length ? <ul className="space-y-2 max-h-40 overflow-y-auto pr-1">{[...d.messages].reverse().slice(0, 6).map((m) => <li key={m.id} className="text-xs"><span className="font-medium text-slate-800 dark:text-slate-100">{m.channel}: {m.subject}</span><span className="text-slate-500"> · {fmtWhen(m.at)}</span></li>)}</ul> : <p className="text-xs text-slate-500">No messages yet.</p>}
              </div>
            </div>
          </div>
          {['Failed', 'Returned'].includes(d.status) && d.failureReason && <p className="text-xs text-rose-600 dark:text-rose-400 flex items-center gap-1.5"><XCircle className="w-3.5 h-3.5" />Last failure: {d.failureReason}</p>}
        </div>
      </Modal>
      {sub === 'pod' && <PodDialog delivery={d} onClose={() => setSub(null)} />}
      {sub === 'fail' && <FailDialog delivery={d} onClose={() => setSub(null)} />}
      {sub === 'resched' && <RescheduleDialog delivery={d} onClose={() => setSub(null)} />}
      {sub === 'cancel' && <CancelDeliveryDialog delivery={d} onClose={() => setSub(null)} />}
      {sub === 'msg' && <SendMessageDialog delivery={d} onClose={() => setSub(null)} />}
    </>
  );
};
