import React, { useMemo, useState } from 'react';
import { AlertOctagon, FilePlus2, Pencil, Phone } from 'lucide-react';
import { useFleet } from '../../../store/fleetStore';
import { useToast } from '../../ui/Toast';
import { Field, FormMessages, GhostButton, PrimaryButton, textareaCls } from '../../ui/Field';
import { STATUS_TONE } from '../../../lib/documents';
import { AVAIL_TONE, driverAvailability, initials } from '../../../lib/safety';
import { buildSafetyEvents, buildTelemetry } from '../../../lib/telemetry';
import { formatDateTime } from '../../../lib/format';
import { SourceBadge, StatusPill, useDocumentDialogs } from '../documents/DocumentDialogs';
import { IncidentDetailDialog, IncidentFormDialog, IncidentStatusPill, SeverityPill } from '../safety/IncidentDialogs';
import { driverPerf, efficiencyText } from './perf';
import { DriverFormDialog } from './DriverFormDialog';
import type { FleetDriver } from '../../../types/routeiq';

type PTab = 'profile' | 'documents' | 'performance' | 'safety' | 'training' | 'assignments';
const TABS: Array<[PTab, string]> = [['profile', 'Profile'], ['documents', 'Documents'], ['performance', 'Performance'], ['safety', 'Safety'], ['training', 'Training'], ['assignments', 'Assignments']];

export const Avatar: React.FC<{ d: FleetDriver; size?: number }> = ({ d, size = 44 }) => d.photoUrl
  ? <img src={d.photoUrl} alt={`${d.name} photo`} style={{ width: size, height: size }} className="rounded-full object-cover shrink-0" />
  : <span style={{ width: size, height: size }} aria-hidden className="rounded-full bg-gradient-to-br from-blue-600 to-cyan-600 text-white font-semibold flex items-center justify-center shrink-0 text-sm">{initials(d.name)}</span>;

export const DriverProfilePanel: React.FC<{ driverId: string; onOpenVehicle?: (id: string) => void }> = ({ driverId, onOpenVehicle }) => {
  const { state, actions, fmt } = useFleet();
  const toast = useToast();
  const dlg = useDocumentDialogs();
  const [tab, setTab] = useState<PTab>('profile');
  const [edit, setEdit] = useState(false);
  const [report, setReport] = useState(false);
  const [openInc, setOpenInc] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [errs, setErrs] = useState<string[]>([]);
  const d = state.drivers.find((x) => x.id === driverId);
  const events = useMemo(() => buildSafetyEvents(state, buildTelemetry(state)), [state]);
  if (!d) return null;
  const perf = driverPerf(state, d, events);
  const avail = driverAvailability(d, state.leaves);
  const docs = state.documents.filter((x) => x.driverId === d.id);
  const trainings = state.training.filter((t) => t.driverId === d.id);
  const incidents = state.incidents.filter((i) => i.driverId === d.id).sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  const vehicle = d.assignedVehicleId ? state.vehicles.find((v) => v.id === d.assignedVehicleId) : undefined;
  const history = state.dispatches.filter((x) => x.driverId === d.id).sort((a, b) => b.scheduledDeparture.localeCompare(a.scheduledDeparture)).slice(0, 8);
  const metric = fmt.distanceLabel === 'km';
  const emp = d.employment ?? 'Active';

  const setEmp = (next: 'Active' | 'On Leave' | 'Inactive') => {
    const r = actions.setDriverEmployment(d.id, next, reason);
    if (!r.ok) { setErrs(r.errors?.length ? r.errors : [r.error]); return; }
    setErrs([]); setReason(''); toast('success', `${d.name} is now ${next.toLowerCase()}.`);
  };
  const Row: React.FC<{ k: string; v: React.ReactNode }> = ({ k, v }) => <div className="flex justify-between gap-3 py-1.5 border-b border-slate-200/70 dark:border-slate-700/50 text-xs"><dt className="text-slate-500 dark:text-slate-400">{k}</dt><dd className="text-slate-900 dark:text-white font-medium text-right">{v}</dd></div>;

  return (
    <div className="rq-card rounded-xl p-5 space-y-4">
      <div className="flex items-start gap-3">
        <Avatar d={d} size={52} />
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[11px] text-slate-500">{d.id} · {d.jobTitle ?? 'Driver'}</p>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white truncate">{d.name}</h3>
          <p className="text-xs text-slate-500 flex items-center gap-1.5"><Phone className="w-3 h-3" />{d.phone}</p>
        </div>
        <div className="flex flex-col items-end gap-2"><span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${AVAIL_TONE[avail]}`}>{avail}</span>
          <button type="button" onClick={() => setEdit(true)} className="text-[11px] font-semibold text-blue-600 dark:text-cyan-400 flex items-center gap-1"><Pencil className="w-3 h-3" />Edit</button></div>
      </div>
      <div className="flex flex-wrap gap-1 border-b border-slate-200 dark:border-slate-700/70 pb-2" role="tablist" aria-label="Driver profile sections">
        {TABS.map(([id, label]) => <button key={id} role="tab" aria-selected={tab === id} type="button" onClick={() => setTab(id)} className={`px-2.5 py-1 text-[11px] font-semibold rounded-md ${tab === id ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800'}`}>{label}</button>)}
      </div>

      {tab === 'profile' && (
        <div className="space-y-3">
          <dl>
            <Row k="License" v={`${d.licenseNumber ?? '—'} · ${d.licenseClass}`} />
            <Row k="License expiry" v={d.licenseExpiry ?? 'No record'} />
            <Row k="Endorsements" v={d.endorsements} />
            <Row k="Employment" v={`${d.employmentType ?? '—'} · hired ${d.hireDate ?? '—'}`} />
            <Row k="Home branch" v={d.homeHubCode} />
            <Row k="Assigned vehicle" v={vehicle ? <button type="button" className="text-blue-600 dark:text-cyan-400" onClick={() => onOpenVehicle?.(vehicle.id)}>{vehicle.id} · {vehicle.registrationNumber}</button> : 'None'} />
            <Row k="Email" v={d.email ?? '—'} />
            <Row k="Address" v={d.address ?? '—'} />
            <Row k="Emergency contact" v={d.emergencyContactName ? `${d.emergencyContactName} · ${d.emergencyContactPhone ?? ''}` : '—'} />
            <Row k="HOS clock left" v={`${d.hosRemainingHours} h / 11 h (simulated)`} />
          </dl>
          <div className="rounded-lg border border-slate-200 dark:border-slate-700/70 p-3 space-y-2">
            <p className="text-xs font-semibold text-slate-900 dark:text-white">Employment status: {emp}{d.employmentReason ? ` — ${d.employmentReason}` : ''}</p>
            <FormMessages errors={errs} />
            <Field label={emp === 'Active' ? 'Reason (required to set on leave or inactive)' : 'Reason / note'}><textarea rows={2} className={textareaCls} value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Employment reason" /></Field>
            <div className="flex gap-2 flex-wrap">
              {emp !== 'Active' && <PrimaryButton onClick={() => setEmp('Active')}>Reactivate</PrimaryButton>}
              {emp === 'Active' && <GhostButton onClick={() => setEmp('On Leave')}>Set on leave</GhostButton>}
              {emp !== 'Inactive' && <GhostButton onClick={() => setEmp('Inactive')}>Mark inactive</GhostButton>}
            </div>
            <p className="text-[11px] text-slate-500">Drivers on leave or inactive cannot be dispatched. Marking inactive unassigns their vehicle.</p>
          </div>
        </div>
      )}

      {tab === 'documents' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between"><p className="text-xs font-semibold text-slate-900 dark:text-white">Documents ({docs.length})</p><PrimaryButton className="inline-flex items-center gap-1.5 !py-1.5" onClick={() => dlg.openAdd({ driverId: d.id })}><FilePlus2 className="w-3.5 h-3.5" /><span>Add document</span></PrimaryButton></div>
          <ul className="divide-y divide-slate-200 dark:divide-slate-700/60">
            {docs.map((x) => <li key={x.id} className="py-2 flex items-center gap-2 text-xs cursor-pointer" onClick={() => dlg.openDetail(x.id)}><span className="flex-1 truncate font-medium text-slate-900 dark:text-white">{x.category}</span><span className="text-slate-500">{x.expiryDate ?? 'No expiry'}</span><StatusPill doc={x} /><SourceBadge doc={x} /></li>)}
            {docs.length === 0 && <li className="py-6 text-center text-xs text-slate-500">No documents on file.</li>}
          </ul>
          <p className="text-[11px] text-slate-500">License, medical fitness, training certificates and employment documents live here. The license expiry above follows the license document.</p>
          {dlg.node}
        </div>
      )}

      {tab === 'performance' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            {[['Completed trips', perf.trips], ['Completed deliveries', perf.deliveries], ['On-time delivery', `${perf.onTimePct}%`], ['Driving score', perf.score], ['Safety incidents', perf.incidents], ['Overspeeding*', perf.overspeed], ['Harsh braking*', perf.harsh], ['Fuel efficiency', efficiencyText(perf.mpg, metric)]].map(([k, v]) => (
              <div key={String(k)} className="rounded-lg rq-card-elevated p-3"><p className="text-slate-500">{k}</p><p className="font-semibold text-slate-900 dark:text-white mt-0.5">{v}</p></div>
            ))}
            <div className="rounded-lg rq-card-elevated p-3 col-span-2"><p className="text-slate-500">Customer feedback</p><p className="font-semibold text-slate-900 dark:text-white mt-0.5">{perf.feedbackAvg === null ? 'No feedback yet' : `${perf.feedbackAvg} / 5 from ${perf.feedbackCount} deliveries`}</p></div>
          </div>
          <ul className="space-y-1.5 max-h-32 overflow-y-auto">{state.driverFeedback.filter((f) => f.driverId === d.id).slice(0, 4).map((f) => <li key={f.id} className="text-[11px] text-slate-600 dark:text-slate-300">{'★'.repeat(f.rating)}<span className="text-slate-400">{'★'.repeat(5 - f.rating)}</span> {f.comment} <span className="text-slate-400">— {f.customerName}</span></li>)}</ul>
          <p className="text-[11px] text-slate-500">* Simulated telematics for the last 3 days. Feedback records are demo samples.</p>
        </div>
      )}

      {tab === 'safety' && (
        <div className="space-y-3">
          <div className="flex items-center gap-3"><p className="text-3xl font-semibold text-slate-900 dark:text-white">{perf.safety.score}</p><p className="text-[11px] text-slate-500">Safety score<br />baseline {perf.safety.baseline}, −{perf.safety.penalty} from incidents (90 d)</p>
            <PrimaryButton className="ml-auto inline-flex items-center gap-1.5 !py-1.5" onClick={() => setReport(true)}><AlertOctagon className="w-3.5 h-3.5" /><span>Report incident</span></PrimaryButton></div>
          <p className="text-xs font-semibold text-slate-900 dark:text-white">Accident and incident history ({incidents.length})</p>
          <ul className="divide-y divide-slate-200 dark:divide-slate-700/60 max-h-44 overflow-y-auto">
            {incidents.map((i) => <li key={i.id} className="py-2 flex items-center gap-2 text-xs cursor-pointer" onClick={() => setOpenInc(i.id)}><span className="font-semibold text-slate-900 dark:text-white w-16">{i.id}</span><span className="flex-1 truncate text-slate-600 dark:text-slate-300">{i.category}</span><SeverityPill s={i.severity} /><IncidentStatusPill s={i.status} /></li>)}
            {incidents.length === 0 && <li className="py-4 text-center text-xs text-slate-500">No incidents recorded.</li>}
          </ul>
          <p className="text-xs font-semibold text-slate-900 dark:text-white">Recommendations</p>
          <ul className="space-y-1.5">{perf.safety.recommendations.map((r) => <li key={r.title} className="text-[11px]"><span className="font-semibold text-slate-900 dark:text-white">{r.title}</span><span className="block text-slate-500">{r.reason}</span></li>)}{perf.safety.recommendations.length === 0 && <li className="text-[11px] text-slate-500">Nothing to recommend right now.</li>}</ul>
          {report && <IncidentFormDialog presetDriverId={d.id} presetVehicleId={d.assignedVehicleId ?? undefined} onClose={() => setReport(false)} onCreated={(id) => setOpenInc(id)} />}
          {openInc && !report && <IncidentDetailDialog incidentId={openInc} onClose={() => setOpenInc(null)} onOpenVehicle={onOpenVehicle} />}
        </div>
      )}

      {tab === 'training' && (
        <ul className="divide-y divide-slate-200 dark:divide-slate-700/60">
          {trainings.map((t) => <li key={t.id} className="py-2 text-xs"><p className="font-medium text-slate-900 dark:text-white">{t.title}</p><p className="text-slate-500">{t.category} · {t.provider} · completed {t.completedAt}{t.expiresAt ? ` · expires ${t.expiresAt}` : ''}{t.isDemo ? ' · demo record' : ''}</p></li>)}
          {trainings.length === 0 && <li className="py-6 text-center text-xs text-slate-500">No training recorded. Add records in the Training tab of Driver Management.</li>}
        </ul>
      )}

      {tab === 'assignments' && (
        <div className="space-y-3 text-xs">
          <p className="text-slate-600 dark:text-slate-300">Current vehicle: <b>{vehicle ? `${vehicle.id} · ${vehicle.registrationNumber}` : 'none'}</b>. Previous vehicles: {state.vehicles.filter((v) => v.assignedDriversHistory.includes(d.name) && v.id !== vehicle?.id).map((v) => v.id).join(', ') || 'none recorded'}.</p>
          <p className="font-semibold text-slate-900 dark:text-white">Recent dispatches</p>
          <ul className="divide-y divide-slate-200 dark:divide-slate-700/60">{history.map((x) => <li key={x.id} className="py-1.5 flex gap-2"><span className="font-medium w-20 text-slate-900 dark:text-white">{x.reference}</span><span className="text-slate-500 flex-1">{x.vehicleId} · {formatDateTime(x.scheduledDeparture)}</span><span className="text-slate-600 dark:text-slate-300">{x.status}</span></li>)}{history.length === 0 && <li className="py-4 text-center text-slate-500">No dispatches yet.</li>}</ul>
        </div>
      )}
      {edit && <DriverFormDialog driver={d} onClose={() => setEdit(false)} />}
    </div>
  );
};
