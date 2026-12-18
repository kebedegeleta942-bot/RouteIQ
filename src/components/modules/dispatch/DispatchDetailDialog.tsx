import React, { useState } from 'react';
import { CheckCircle2, MapPin, Pause, Play, Printer, Repeat, Square, StickyNote, TimerReset, TrendingUp, XCircle } from 'lucide-react';
import { Modal } from '../../ui/Modal';
import { GhostButton, PrimaryButton } from '../../ui/Field';
import { useToast } from '../../ui/Toast';
import { useFleet } from '../../../store/fleetStore';
import { PRIORITY_TONE, needsApproval, when } from '../../../lib/dispatch';
import { DispatchPill } from './DispatchPills';
import { DispatchActionDialog, type DispatchAction } from './DispatchDialogs';
import { DispatchManifest } from './DispatchManifest';

export const DispatchDetailDialog: React.FC<{ dispatchId: string; onClose: () => void; onJumpToRoute: (routeId: string) => void }> = ({ dispatchId, onClose, onJumpToRoute }) => {
  const { state, actions, fmt } = useFleet();
  const toast = useToast();
  const [action, setAction] = useState<DispatchAction | null>(null);
  const [manifest, setManifest] = useState(false);
  const d = state.dispatches.find((x) => x.id === dispatchId);
  if (!d) return null;
  const route = state.routes.find((r) => r.id === d.routeId);
  const vehicle = state.vehicles.find((v) => v.id === d.vehicleId);
  const driver = state.drivers.find((x) => x.id === d.driverId);
  const hub = (id: string) => state.hubs.find((h) => h.id === id);
  const dels = d.deliveryIds.map((id) => state.deliveries.find((x) => x.id === id)).filter(Boolean);

  const run = (fn: () => { ok: boolean; error?: string }, ok: string) => { const r = fn(); r.ok ? toast('success', ok) : toast('error', r.error ?? 'Action failed.'); };
  const pending = d.status === 'Pending';
  const live = ['In Progress', 'Paused', 'Delayed'].includes(d.status);
  const canStart = ['Pending', 'Approved'].includes(d.status);
  const Btn: React.FC<{ icon: React.ElementType; label: string; onClick: () => void; primary?: boolean; danger?: boolean }> = ({ icon: Icon, label, onClick, primary, danger }) => (
    <button type="button" onClick={onClick} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${primary ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white' : danger ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20' : 'bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-300/70 dark:hover:bg-slate-700'}`}><Icon className="w-3.5 h-3.5" />{label}</button>
  );
  const info = (k: string, v: React.ReactNode) => (<div><p className="text-[11px] text-slate-500">{k}</p><p className="text-sm font-medium text-slate-900 dark:text-white">{v}</p></div>);

  return (
    <>
      <Modal title={d.reference} subtitle={`${hub(d.originHubId)?.city ?? ''} → ${hub(d.destinationHubId)?.city ?? ''} · ${d.id}`} onClose={onClose} width="xl"
        footer={<><GhostButton onClick={() => setManifest(true)}><Printer className="w-3.5 h-3.5 inline mr-1.5" />Trip manifest</GhostButton><GhostButton onClick={() => { onJumpToRoute(d.routeId); onClose(); }}><MapPin className="w-3.5 h-3.5 inline mr-1.5" />Track on map</GhostButton><PrimaryButton onClick={onClose}>Close</PrimaryButton></>}>
        <div className="space-y-5">
          <div className="flex items-center gap-3 flex-wrap">
            <DispatchPill s={d.status} /><span className={`text-xs ${PRIORITY_TONE[d.priority]}`}>{d.priority} priority</span>
            {needsApproval(d) && <span className="text-xs text-amber-500">Approval required before the trip can start</span>}
            {d.approvedBy && <span className="text-xs text-emerald-500">Approved by {d.approvedBy} · {when(d.approvedAt)}</span>}
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Dispatch actions">
            {pending && <Btn icon={CheckCircle2} label="Approve" onClick={() => setAction('approve')} primary={d.priority !== 'Standard'} />}
            {pending && <Btn icon={XCircle} label="Reject" onClick={() => setAction('reject')} danger />}
            {canStart && <Btn icon={Play} label="Start trip" onClick={() => run(() => actions.startTrip(d.id), `${d.reference} started (simulated tracking).`)} primary={d.status === 'Approved' || d.priority === 'Standard'} />}
            {d.status === 'In Progress' && <Btn icon={Pause} label="Pause" onClick={() => run(() => actions.pauseTrip(d.id), 'Trip paused.')} />}
            {d.status === 'Paused' && <Btn icon={Play} label="Resume" onClick={() => run(() => actions.resumeTrip(d.id), 'Trip resumed.')} />}
            {d.status === 'Delayed' && <Btn icon={Play} label="Back on schedule" onClick={() => run(() => actions.resumeTrip(d.id), 'Trip back on schedule.')} />}
            {live && <Btn icon={TrendingUp} label="Update progress" onClick={() => setAction('progress')} />}
            {live && d.status !== 'Delayed' && <Btn icon={TimerReset} label="Record delay" onClick={() => setAction('delay')} />}
            {(['Pending', 'Approved', 'Paused'].includes(d.status)) && <Btn icon={Repeat} label="Reassign" onClick={() => setAction('reassign')} />}
            {live && <Btn icon={Square} label="Complete trip" onClick={() => run(() => actions.completeTrip(d.id), `${d.reference} completed. Distance and duration are simulated.`)} primary />}
            {['Pending', 'Approved'].includes(d.status) && d.status !== 'Pending' && <Btn icon={XCircle} label="Cancel" onClick={() => setAction('cancel')} danger />}
            <Btn icon={StickyNote} label="Add note" onClick={() => setAction('note')} />
          </div>
          <div className="grid grid-cols-4 gap-4">
            {info('Vehicle', `${d.vehicleId}${vehicle ? ` · ${vehicle.makeModel}` : ''}`)}
            {info('Driver', driver?.name ?? d.driverId)}
            {info('Departure', when(d.scheduledDeparture))}
            {info('Expected arrival', when(d.expectedArrival))}
            {info('Started', when(d.startedAt))}
            {info('Completed', when(d.completedAt))}
            {info('Distance', d.actualDistanceKm ? `${fmt.km(d.actualDistanceKm)} actual · ${fmt.km(d.plannedDistanceKm)} planned` : `${fmt.km(d.plannedDistanceKm)} planned`)}
            {info('Progress', route ? `${route.progressPct}%` : '–')}
          </div>
          {(d.instructions || d.notes || d.delayReason || d.rejectionReason) && (
            <div className="rounded-lg bg-slate-100/70 dark:bg-slate-800/50 p-3 space-y-1 text-sm text-slate-700 dark:text-slate-300">
              {d.instructions && <p><b>Instructions:</b> {d.instructions}</p>}
              {d.notes && <p><b>Notes:</b> {d.notes}</p>}
              {d.delayReason && <p className="text-rose-500"><b>Delay:</b> {d.delayReason}</p>}
              {d.rejectionReason && <p><b>Cancelled / rejected:</b> {d.rejectionReason}</p>}
            </div>
          )}
          <div className="grid grid-cols-2 gap-5">
            <div>
              <p className="text-xs font-semibold text-slate-500 mb-2">Deliveries ({dels.length})</p>
              <ul className="space-y-1.5 max-h-56 overflow-y-auto">{dels.map((x) => x && <li key={x.id} className="rounded-lg border border-slate-200 dark:border-slate-700/60 px-3 py-2 text-xs"><span className="font-mono font-semibold text-slate-900 dark:text-white">{x.id}</span> · {x.customerName}<span className="block text-slate-500">{x.cargoSummary} · {Math.round(x.weightLbs / 2.20462).toLocaleString()} kg · {x.status}</span></li>)}</ul>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 mb-2">History</p>
              <ol className="space-y-1.5 max-h-56 overflow-y-auto border-l border-slate-300 dark:border-slate-700 pl-3">
                {[...(d.history ?? [{ at: d.createdAt, event: 'Created' }])].reverse().map((h, i) => <li key={i} className="text-xs"><span className="font-semibold text-slate-900 dark:text-white">{h.event}</span><span className="text-slate-500"> · {when(h.at)}</span>{h.note && <span className="block text-slate-500">{h.note}</span>}</li>)}
              </ol>
            </div>
          </div>
        </div>
      </Modal>
      {action && <DispatchActionDialog dispatch={d} action={action} onClose={() => setAction(null)} />}
      {manifest && <DispatchManifest dispatchId={d.id} onClose={() => setManifest(false)} />}
    </>
  );
};
