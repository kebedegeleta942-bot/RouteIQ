import React, { useMemo, useRef, useState } from 'react';
import { AlertOctagon, Check, ImagePlus, Link2, Plus } from 'lucide-react';
import { Modal } from '../../ui/Modal';
import { Field, FormMessages, GhostButton, PrimaryButton, inputCls, selectCls, textareaCls } from '../../ui/Field';
import { useToast } from '../../ui/Toast';
import { useFleet } from '../../../store/fleetStore';
import { readFileAsDocument, ACCEPT_ATTR } from '../../../lib/documents';
import { INCIDENT_CATEGORIES, NEXT_STATUS, SEVERITIES, SEVERITY_TONE, STATUSES, STATUS_TONE_INC, incidentCostUsd } from '../../../lib/safety';
import { formatDateTime, toLocalInput } from '../../../lib/format';
import type { DocumentFile, Incident, IncidentCategory, IncidentSeverity, IncidentStatus } from '../../../types/routeiq';

export const SeverityPill: React.FC<{ s: IncidentSeverity }> = ({ s }) => <span className={`px-2 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap ${SEVERITY_TONE[s]}`}>{s}</span>;
export const IncidentStatusPill: React.FC<{ s: IncidentStatus }> = ({ s }) => <span className={`px-2 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap ${STATUS_TONE_INC[s]}`}>{s}</span>;

/** Multi-file evidence picker (images and PDFs, same limits as documents). */
const EvidencePicker: React.FC<{ files: DocumentFile[]; onChange: (f: DocumentFile[]) => void }> = ({ files, onChange }) => {
  const ref = useRef<HTMLInputElement>(null);
  const [err, setErr] = useState('');
  return (
    <Field label="Photographic evidence (optional)" hint="JPG, PNG, WebP or PDF, up to 1500 KB each. Stored in this browser only." error={err}>
      <input ref={ref} type="file" multiple accept={ACCEPT_ATTR} aria-label="Evidence files" className="block w-full text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:px-3 file:py-1.5 file:rounded-lg file:border-0 file:bg-slate-200 dark:file:bg-slate-700 file:text-xs"
        onChange={async (e) => {
          const list = Array.from(e.target.files ?? []);
          const added: DocumentFile[] = [];
          for (const f of list) {
            const r = await readFileAsDocument(f);
            if (!r.ok) { setErr(r.error); continue; }
            setErr(''); added.push(r.file);
          }
          if (added.length) onChange([...files, ...added]);
          e.target.value = '';
        }} />
      {files.length > 0 && <div className="flex flex-wrap gap-2 mt-2">{files.map((f, i) => (
        <span key={i} className="flex items-center gap-1.5 text-[11px] px-2 py-1 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-200">{f.name}<button type="button" aria-label={`Remove ${f.name}`} className="text-rose-500" onClick={() => onChange(files.filter((_, k) => k !== i))}>×</button></span>
      ))}</div>}
    </Field>
  );
};

interface FormProps {
  presetVehicleId?: string;
  presetDriverId?: string;
  presetRouteId?: string;
  source?: Incident['source'];
  presetCategory?: IncidentCategory;
  presetDescription?: string;
  presetLocation?: string;
  onClose: () => void;
  onCreated?: (id: string) => void;
}

export const IncidentFormDialog: React.FC<FormProps> = ({ presetVehicleId, presetDriverId, presetRouteId, source, presetCategory, presetDescription, presetLocation, onClose, onCreated }) => {
  const { state, actions, fmt } = useFleet();
  const toast = useToast();
  const [f, setF] = useState({
    category: presetCategory ?? ('Road accident' as IncidentCategory), severity: 'Medium' as IncidentSeverity, occurredAt: toLocalInput(new Date()), location: presetLocation ?? '',
    vehicleId: presetVehicleId ?? '', driverId: presetDriverId ?? '', routeId: presetRouteId ?? '', deliveryId: '', description: presetDescription ?? '', cost: '', workOrderId: '',
  });
  const [evidence, setEvidence] = useState<DocumentFile[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));
  const veh = state.vehicles.find((v) => v.id === f.vehicleId);
  const orders = useMemo(() => state.maintenanceOrders.filter((m) => !f.vehicleId || m.vehicleId === f.vehicleId).slice(0, 40), [state.maintenanceOrders, f.vehicleId]);
  const trips = useMemo(() => state.routes.filter((r) => (!f.vehicleId || r.vehicleId === f.vehicleId)).slice(0, 40), [state.routes, f.vehicleId]);
  const deliveries = useMemo(() => state.deliveries.filter((d) => !f.routeId || d.routeId === f.routeId).slice(0, 60), [state.deliveries, f.routeId]);

  const submit = () => {
    const res = actions.reportIncident({
      category: f.category, severity: f.severity, occurredAt: f.occurredAt, location: f.location, vehicleId: f.vehicleId || undefined, driverId: f.driverId || undefined,
      routeId: f.routeId || undefined, deliveryId: f.deliveryId || undefined, description: f.description, source,
      estimatedCostUsd: f.cost ? Number(f.cost) / (fmt.currency === 'ETB' ? 140 : 1) : undefined, linkedWorkOrderId: f.workOrderId || undefined, evidence,
    });
    if (!res.ok) { setErrors(res.errors?.length ? res.errors : [res.error]); return; }
    toast('success', `${res.data!.id} reported. ${res.data!.severity === 'High' || res.data!.severity === 'Critical' ? 'A safety alert was raised.' : ''}`);
    onCreated?.(res.data!.id);
    onClose();
  };

  return (
    <Modal title="Report incident" subtitle="Link the report to a vehicle, driver and trip so it appears in their histories." icon={<AlertOctagon className="w-4 h-4" />} width="xl" onClose={onClose}
      footer={<><GhostButton onClick={onClose}>Cancel</GhostButton><PrimaryButton onClick={submit}>Submit report</PrimaryButton></>}>
      <div className="space-y-4">
        <FormMessages errors={errors} />
        <div className="grid grid-cols-3 gap-4">
          <Field label="Category" required><select className={selectCls} value={f.category} onChange={(e) => set('category', e.target.value as IncidentCategory)} aria-label="Incident category">{INCIDENT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Severity" required><select className={selectCls} value={f.severity} onChange={(e) => set('severity', e.target.value as IncidentSeverity)} aria-label="Severity">{SEVERITIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Date and time" required><input type="datetime-local" max={toLocalInput(new Date())} className={inputCls} value={f.occurredAt} onChange={(e) => set('occurredAt', e.target.value)} aria-label="Incident time" /></Field>
          <Field label="Vehicle"><select className={selectCls} value={f.vehicleId} onChange={(e) => { const v = state.vehicles.find((x) => x.id === e.target.value); setF((p) => ({ ...p, vehicleId: e.target.value, driverId: p.driverId || v?.driverId || '', routeId: '', workOrderId: '' })); }} aria-label="Related vehicle"><option value="">None</option>{state.vehicles.map((v) => <option key={v.id} value={v.id}>{v.id} · {v.registrationNumber}</option>)}</select></Field>
          <Field label="Driver"><select className={selectCls} value={f.driverId} onChange={(e) => set('driverId', e.target.value)} aria-label="Related driver"><option value="">None</option>{state.drivers.map((d) => <option key={d.id} value={d.id}>{d.name} · {d.id}</option>)}</select></Field>
          <Field label="Location" required><input className={inputCls} value={f.location} onChange={(e) => set('location', e.target.value)} placeholder="e.g. A1 Highway near Modjo" aria-label="Incident location" /></Field>
          <Field label="Related trip"><select className={selectCls} value={f.routeId} onChange={(e) => set('routeId', e.target.value)} aria-label="Related trip"><option value="">None</option>{trips.map((r) => <option key={r.id} value={r.id}>{r.id} · {r.corridor.split(' · ')[0]}</option>)}</select></Field>
          <Field label="Related delivery"><select className={selectCls} value={f.deliveryId} onChange={(e) => set('deliveryId', e.target.value)} aria-label="Related delivery"><option value="">None</option>{deliveries.map((d) => <option key={d.id} value={d.id}>{d.id} · {d.customerName}</option>)}</select></Field>
          <Field label="Reported by"><input className={inputCls} value={state.userProfile.fullName} readOnly aria-label="Reported by" /></Field>
        </div>
        <Field label="Description" required hint="What happened, who was involved and any injuries or damage."><textarea rows={3} className={textareaCls} value={f.description} onChange={(e) => set('description', e.target.value)} aria-label="Incident description" /></Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label={`Estimated cost (${fmt.currency})`} hint={f.workOrderId ? 'Disabled: the linked work order supplies the repair cost.' : 'Optional. Leave empty if a work order will carry the cost.'}><input type="number" min={0} disabled={!!f.workOrderId} className={`${inputCls} disabled:opacity-50`} value={f.cost} onChange={(e) => set('cost', e.target.value)} aria-label="Estimated cost" /></Field>
          <Field label="Linked work order" hint="Link a repair so its cost is counted once."><select className={selectCls} value={f.workOrderId} onChange={(e) => setF((p) => ({ ...p, workOrderId: e.target.value, cost: e.target.value ? '' : p.cost }))} aria-label="Linked work order"><option value="">None</option>{orders.map((m) => <option key={m.id} value={m.id}>{m.id} · {m.vehicleId} · {m.serviceType}</option>)}</select></Field>
        </div>
        <EvidencePicker files={evidence} onChange={setEvidence} />
        {veh && <p className="text-[11px] text-slate-500 dark:text-slate-400">Vehicle: {veh.makeModel} · {veh.registrationNumber}</p>}
      </div>
    </Modal>
  );
};

export const IncidentDetailDialog: React.FC<{ incidentId: string; onClose: () => void; onOpenVehicle?: (id: string) => void; onOpenDriver?: (id: string) => void }> = ({ incidentId, onClose, onOpenVehicle, onOpenDriver }) => {
  const { state, actions, fmt } = useFleet();
  const toast = useToast();
  const inc = state.incidents.find((i) => i.id === incidentId);
  const [errors, setErrors] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [findings, setFindings] = useState(inc?.findings ?? '');
  const [resolution, setResolution] = useState(inc?.resolution ?? '');
  const [reason, setReason] = useState('');
  const [act, setAct] = useState({ description: '', owner: '', dueDate: '' });
  const [preview, setPreview] = useState<DocumentFile | null>(null);
  const evRef = useRef<HTMLInputElement>(null);
  if (!inc) return null;
  const vehicle = inc.vehicleId ? state.vehicles.find((v) => v.id === inc.vehicleId) : undefined;
  const driver = inc.driverId ? state.drivers.find((d) => d.id === inc.driverId) : undefined;
  const order = inc.linkedWorkOrderId ? state.maintenanceOrders.find((m) => m.id === inc.linkedWorkOrderId) : undefined;
  const cost = incidentCostUsd(inc, (id) => { const m = state.maintenanceOrders.find((x) => x.id === id); return m ? m.finalCostUsd ?? m.estimatedCostUsd : 0; });
  const locked = inc.status === 'Closed';
  const run = (r: { ok: boolean; error?: string; errors?: string[] }, msg?: string) => {
    if (!r.ok) { setErrors(r.errors?.length ? r.errors : [r.error ?? 'Could not complete that.']); return false; }
    setErrors([]); if (msg) toast('success', msg); return true;
  };
  const stepIdx = STATUSES.indexOf(inc.status);

  return (
    <Modal title={`${inc.id} · ${inc.category}`} subtitle={`${formatDateTime(inc.occurredAt)} · ${inc.location}`} icon={<AlertOctagon className="w-4 h-4" />} width="xl" onClose={onClose}
      footer={<><span className="mr-auto text-[11px] text-slate-500">{inc.isDemo ? 'Demo record' : `Reported by ${inc.reportedBy}`}</span><PrimaryButton onClick={onClose}>Close</PrimaryButton></>}>
      <div className="space-y-5">
        <div className="flex items-center gap-1.5 flex-wrap" aria-label="Investigation progress">
          {STATUSES.map((s, i) => (
            <React.Fragment key={s}>
              <span className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${i < stepIdx ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : i === stepIdx ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white' : 'bg-slate-200/70 dark:bg-slate-800 text-slate-500'}`}>{i < stepIdx && <Check className="w-3 h-3" />}{s}</span>
              {i < STATUSES.length - 1 && <span className="w-4 h-px bg-slate-300 dark:bg-slate-700" />}
            </React.Fragment>
          ))}
          <span className="ml-auto flex items-center gap-2"><SeverityPill s={inc.severity} /></span>
        </div>
        <FormMessages errors={errors} />
        <div className="grid grid-cols-5 gap-6">
          <div className="col-span-3 space-y-5">
            <p className="text-sm text-slate-800 dark:text-slate-100">{inc.description}</p>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg border border-slate-200 dark:border-slate-700/70 p-3"><p className="text-slate-500">Vehicle</p>{vehicle ? <button type="button" className="font-semibold text-blue-600 dark:text-cyan-400 flex items-center gap-1" onClick={() => onOpenVehicle?.(vehicle.id)}><Link2 className="w-3 h-3" />{vehicle.id} · {vehicle.registrationNumber}</button> : <p className="text-slate-700 dark:text-slate-200">None</p>}</div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-700/70 p-3"><p className="text-slate-500">Driver</p>{driver ? <button type="button" className="font-semibold text-blue-600 dark:text-cyan-400 flex items-center gap-1" onClick={() => onOpenDriver?.(driver.id)}><Link2 className="w-3 h-3" />{driver.name}</button> : <p className="text-slate-700 dark:text-slate-200">None</p>}</div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-700/70 p-3"><p className="text-slate-500">Trip / delivery</p><p className="text-slate-800 dark:text-slate-100">{[inc.routeId, inc.deliveryId].filter(Boolean).join(' · ') || 'None'}</p></div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-700/70 p-3"><p className="text-slate-500">Cost</p><p className="text-slate-800 dark:text-slate-100 font-semibold">{cost ? fmt.money(cost) : 'Not recorded'}</p><p className="text-[11px] text-slate-500">{order ? `From work order ${order.id} (not counted twice)` : 'Estimate on this incident'}</p></div>
            </div>

            <section>
              <h4 className="text-xs font-semibold text-slate-900 dark:text-white mb-2">Evidence ({inc.evidence.length})</h4>
              <div className="flex flex-wrap gap-2">
                {inc.evidence.map((f, i) => f.mime.startsWith('image/') && f.dataUrl
                  ? <button key={i} type="button" onClick={() => setPreview(f)} aria-label={`View ${f.name}`}><img src={f.dataUrl} alt={f.name} className="h-16 w-16 object-cover rounded-lg border border-slate-300 dark:border-slate-600" /></button>
                  : <span key={i} className="text-[11px] px-2 py-1 rounded bg-slate-200/70 dark:bg-slate-800">{f.name}</span>)}
                {!locked && <>
                  <input ref={evRef} type="file" accept={ACCEPT_ATTR} className="hidden" aria-label="Attach evidence" onChange={async (e) => { const file = e.target.files?.[0]; e.target.value = ''; if (!file) return; const r = await readFileAsDocument(file); if (!r.ok) { setErrors([r.error]); return; } run(actions.addIncidentEvidence(inc.id, r.file), 'Evidence attached.'); }} />
                  <button type="button" onClick={() => evRef.current?.click()} className="h-16 px-3 rounded-lg border border-dashed border-slate-400 dark:border-slate-600 text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1.5"><ImagePlus className="w-4 h-4" />Attach</button>
                </>}
                {inc.evidence.length === 0 && locked && <p className="text-xs text-slate-500">No evidence attached.</p>}
              </div>
              {preview?.dataUrl && <div className="mt-3 relative"><img src={preview.dataUrl} alt={preview.name} className="max-h-64 rounded-lg" /><button type="button" className="absolute top-1 right-1 px-2 py-0.5 rounded bg-slate-900/70 text-white text-[11px]" onClick={() => setPreview(null)}>Hide</button></div>}
            </section>

            <section className="space-y-2">
              <h4 className="text-xs font-semibold text-slate-900 dark:text-white">Corrective actions ({inc.actions.length})</h4>
              <ul className="space-y-1.5">
                {inc.actions.map((a) => (
                  <li key={a.id} className="flex items-center gap-2 text-xs">
                    <input type="checkbox" checked={a.done} disabled={locked} onChange={() => run(actions.toggleCorrectiveAction(inc.id, a.id))} aria-label={`Mark done: ${a.description}`} />
                    <span className={`flex-1 ${a.done ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-100'}`}>{a.description}</span>
                    <span className="text-slate-500">{a.owner} · due {a.dueDate}</span>
                  </li>
                ))}
                {inc.actions.length === 0 && <li className="text-xs text-slate-500">None defined yet.</li>}
              </ul>
              {!locked && (
                <div className="grid grid-cols-6 gap-2 items-end">
                  <input className={`${inputCls} col-span-3`} placeholder="Corrective action" value={act.description} onChange={(e) => setAct({ ...act, description: e.target.value })} aria-label="Corrective action description" />
                  <input className={`${inputCls} col-span-1`} placeholder="Owner" value={act.owner} onChange={(e) => setAct({ ...act, owner: e.target.value })} aria-label="Action owner" />
                  <input type="date" className={`${inputCls} col-span-1`} value={act.dueDate} onChange={(e) => setAct({ ...act, dueDate: e.target.value })} aria-label="Action due date" />
                  <button type="button" className="h-9 rounded-lg bg-slate-200 dark:bg-slate-700 text-xs font-semibold flex items-center justify-center gap-1" onClick={() => { if (run(actions.addCorrectiveAction(inc.id, act))) setAct({ description: '', owner: '', dueDate: '' }); }}><Plus className="w-3 h-3" />Add</button>
                </div>
              )}
            </section>
          </div>

          <div className="col-span-2 space-y-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-700/70 p-4 space-y-3">
              <h4 className="text-xs font-semibold text-slate-900 dark:text-white">Investigation</h4>
              <Field label="Investigator">
                <select className={selectCls} disabled={locked} value={inc.investigator ?? ''} onChange={(e) => run(actions.updateIncident(inc.id, { investigator: e.target.value || undefined }), 'Investigator updated.')} aria-label="Investigator">
                  <option value="">Unassigned</option>
                  {Array.from(new Set([...state.hubs.map((h) => h.manager), state.userProfile.fullName, ...(inc.investigator ? [inc.investigator] : [])])).map((n) => <option key={n}>{n}</option>)}
                </select>
              </Field>
              <Field label="Findings"><textarea rows={3} disabled={locked} className={textareaCls} value={findings} onChange={(e) => setFindings(e.target.value)} aria-label="Findings" /></Field>
              {!locked && <GhostButton onClick={() => run(actions.updateIncident(inc.id, { findings }), 'Findings saved.')}>Save findings</GhostButton>}
              <Field label="Resolution details"><textarea rows={2} disabled={locked} className={textareaCls} value={resolution} onChange={(e) => setResolution(e.target.value)} aria-label="Resolution details" /></Field>
              {!locked && <GhostButton onClick={() => run(actions.updateIncident(inc.id, { resolution }), 'Resolution saved.')}>Save resolution</GhostButton>}
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-700/70 p-4 space-y-2">
              <h4 className="text-xs font-semibold text-slate-900 dark:text-white">Move to</h4>
              {(inc.status === 'Resolved' || inc.status === 'Closed') && <input className={inputCls} placeholder="Reason for reopening" value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Reopen reason" />}
              <div className="flex flex-wrap gap-2">
                {NEXT_STATUS[inc.status].map((to) => (
                  <button key={to} type="button" onClick={() => run(actions.advanceIncident(inc.id, to, to === 'Investigation' && (inc.status === 'Resolved' || inc.status === 'Closed') ? reason : undefined), `Moved to ${to}.`)} className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${to === 'Closed' || to === 'Resolved' ? 'bg-emerald-600 text-white' : 'border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200'}`}>{inc.status === 'Resolved' || inc.status === 'Closed' ? (to === 'Investigation' ? 'Reopen' : `Close incident`) : to === 'Resolved' ? 'Mark resolved' : to}</button>
                ))}
              </div>
              <p className="text-[11px] text-slate-500">Rules: an investigator is needed to investigate, findings and an action to request action, and a resolution with all actions done to resolve or close.</p>
            </div>
            <div>
              <h4 className="text-xs font-semibold text-slate-900 dark:text-white mb-2">History and notes</h4>
              {!locked && <div className="flex gap-2 mb-2"><input className={inputCls} placeholder="Add an investigation note" value={note} onChange={(e) => setNote(e.target.value)} aria-label="Investigation note" /><button type="button" className="px-3 rounded-lg bg-slate-200 dark:bg-slate-700 text-xs font-semibold" onClick={() => { if (run(actions.addIncidentNote(inc.id, note))) setNote(''); }}>Add</button></div>}
              <ul className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {[...inc.notes].reverse().map((n) => <li key={n.id} className="text-[11px] border-l-2 border-slate-300 dark:border-slate-600 pl-2.5"><span className={`font-semibold ${n.kind === 'Finding' ? 'text-violet-600 dark:text-violet-300' : 'text-slate-800 dark:text-slate-100'}`}>{n.kind}</span> · {n.by} · {formatDateTime(n.at)}<span className="block text-slate-600 dark:text-slate-300">{n.text}</span></li>)}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};
