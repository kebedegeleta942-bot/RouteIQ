import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, FileText, History, Trash2, Upload, ShieldCheck, ShieldOff, Bell, Replace } from 'lucide-react';
import { Modal } from '../../ui/Modal';
import { Field, FormMessages, GhostButton, PrimaryButton, inputCls, selectCls, textareaCls } from '../../ui/Field';
import { useToast } from '../../ui/Toast';
import { useFleet } from '../../../store/fleetStore';
import {
  ACCEPT_ATTR, DOCUMENT_CATEGORIES, DRIVER_CATEGORIES_DOCS, EXPIRING_CATEGORIES, MAX_FILE_KB, STATUS_TONE,
  VEHICLE_CATEGORIES_DOCS, daysUntil, documentStatus, readFileAsDocument,
} from '../../../lib/documents';
import type { ComplianceDocument, DocumentCategory, DocumentFile } from '../../../types/routeiq';
import { formatDateTime } from '../../../lib/format';

export const StatusPill: React.FC<{ doc: ComplianceDocument }> = ({ doc }) => {
  const { state } = useFleet();
  const st = documentStatus(doc, state.documentSettings);
  return <span className={`px-2 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap ${STATUS_TONE[st]}`}>{st}</span>;
};

export const SourceBadge: React.FC<{ doc: ComplianceDocument }> = ({ doc }) => (
  <span className={`px-2 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap ${doc.isDemo ? 'bg-slate-500/15 text-slate-600 dark:text-slate-300' : 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'}`}>
    {doc.isDemo ? 'Demo record' : 'Uploaded file'}
  </span>
);

/** Reusable file picker with validation messages. */
const FilePicker: React.FC<{ value?: DocumentFile; onChange: (f: DocumentFile | undefined) => void; label?: string }> = ({ value, onChange, label = 'Attach file' }) => {
  const ref = useRef<HTMLInputElement>(null);
  const [err, setErr] = useState('');
  return (
    <Field label={label} hint={`PDF, JPG, PNG or WebP, up to ${MAX_FILE_KB} KB. Files stay in this browser only.`} error={err}>
      <div className="flex items-center gap-2">
        <input
          ref={ref}
          type="file"
          accept={ACCEPT_ATTR}
          aria-label={label}
          className="block w-full text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:px-3 file:py-1.5 file:rounded-lg file:border-0 file:bg-slate-200 dark:file:bg-slate-700 file:text-xs file:font-medium"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const r = await readFileAsDocument(f);
            if (!r.ok) { setErr(r.error); onChange(undefined); e.target.value = ''; return; }
            setErr('');
            onChange(r.file);
          }}
        />
        {value && <button type="button" className="text-[11px] text-rose-500 whitespace-nowrap" onClick={() => { onChange(undefined); if (ref.current) ref.current.value = ''; }}>Remove</button>}
      </div>
      {value && <span className="block text-[11px] text-emerald-600 dark:text-emerald-400 mt-1">{value.name} · {value.sizeKb} KB</span>}
    </Field>
  );
};
export { FilePicker };

interface FormProps {
  /** Existing document to edit; omit to create. */
  doc?: ComplianceDocument;
  presetVehicleId?: string;
  presetDriverId?: string;
  onClose: () => void;
}

export const DocumentFormDialog: React.FC<FormProps> = ({ doc, presetVehicleId, presetDriverId, onClose }) => {
  const { state, actions } = useFleet();
  const toast = useToast();
  const today = new Date().toISOString().slice(0, 10);
  const initialOwner = doc ? (doc.vehicleId ? `v:${doc.vehicleId}` : doc.driverId ? `d:${doc.driverId}` : '') : presetVehicleId ? `v:${presetVehicleId}` : presetDriverId ? `d:${presetDriverId}` : '';
  const [owner, setOwner] = useState(initialOwner);
  const [name, setName] = useState(doc?.name ?? '');
  const [category, setCategory] = useState<DocumentCategory>(doc?.category ?? (presetDriverId ? 'Driving license' : 'Vehicle registration'));
  const [issueDate, setIssueDate] = useState(doc?.issueDate ?? today);
  const [expiryDate, setExpiryDate] = useState(doc?.expiryDate ?? '');
  const [authority, setAuthority] = useState(doc?.issuingAuthority ?? '');
  const [notes, setNotes] = useState(doc?.notes ?? '');
  const [file, setFile] = useState<DocumentFile | undefined>(undefined);
  const [errors, setErrors] = useState<string[]>([]);
  const isDriver = owner.startsWith('d:');
  const cats = isDriver ? DRIVER_CATEGORIES_DOCS : owner.startsWith('v:') ? VEHICLE_CATEGORIES_DOCS : DOCUMENT_CATEGORIES;
  useEffect(() => { if (!cats.includes(category)) setCategory(cats[0]); }, [owner]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = () => {
    const vehicleId = owner.startsWith('v:') ? owner.slice(2) : undefined;
    const driverId = owner.startsWith('d:') ? owner.slice(2) : undefined;
    const finalName = name.trim() || `${category}${vehicleId ? ` — ${vehicleId}` : driverId ? ` — ${state.drivers.find((d) => d.id === driverId)?.name ?? driverId}` : ''}`;
    const res = doc
      ? actions.updateDocument(doc.id, { name: finalName, category, issueDate, expiryDate: expiryDate || undefined, issuingAuthority: authority, notes: notes || undefined, vehicleId, driverId })
      : actions.addDocument({ name: finalName, category, vehicleId, driverId, issueDate, expiryDate: expiryDate || undefined, issuingAuthority: authority, notes: notes || undefined, file });
    if (!res.ok) { setErrors(res.errors?.length ? res.errors : [res.error ?? 'Could not save the document.']); return; }
    if (doc && file) actions.replaceDocumentFile(doc.id, file, expiryDate || undefined);
    toast('success', doc ? 'Document updated.' : 'Document added. It stays unverified until someone verifies it.');
    onClose();
  };

  return (
    <Modal title={doc ? 'Edit document' : 'Add document'} subtitle="Records and files stay in this browser. Nothing is sent to an authority." icon={<FileText className="w-4 h-4" />} onClose={onClose}
      footer={<><GhostButton onClick={onClose}>Cancel</GhostButton><PrimaryButton onClick={submit}>{doc ? 'Save changes' : 'Add document'}</PrimaryButton></>}>
      <div className="space-y-4">
        <FormMessages errors={errors} />
        <div className="grid grid-cols-2 gap-4">
          <Field label="Belongs to" required>
            <select className={selectCls} value={owner} onChange={(e) => setOwner(e.target.value)} aria-label="Belongs to">
              <option value="">Select vehicle or driver</option>
              <optgroup label="Vehicles">{state.vehicles.map((v) => <option key={v.id} value={`v:${v.id}`}>{v.id} · {v.registrationNumber}</option>)}</optgroup>
              <optgroup label="Drivers">{state.drivers.map((d) => <option key={d.id} value={`d:${d.id}`}>{d.name} · {d.id}</option>)}</optgroup>
            </select>
          </Field>
          <Field label="Category" required>
            <select className={selectCls} value={category} onChange={(e) => setCategory(e.target.value as DocumentCategory)} aria-label="Category">
              {cats.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Document name" hint="Optional. A name is generated if left empty."><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} aria-label="Document name" /></Field>
          <Field label="Issuing authority" required><input className={inputCls} value={authority} onChange={(e) => setAuthority(e.target.value)} placeholder="e.g. Addis Ababa Transport Authority" aria-label="Issuing authority" /></Field>
          <Field label="Issue date" required><input type="date" className={inputCls} value={issueDate} max={today} onChange={(e) => setIssueDate(e.target.value)} aria-label="Issue date" /></Field>
          <Field label={`Expiry date${EXPIRING_CATEGORIES.includes(category) ? '' : ' (optional)'}`} required={EXPIRING_CATEGORIES.includes(category)}>
            <input type="date" className={inputCls} value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} aria-label="Expiry date" />
          </Field>
        </div>
        <Field label="Notes"><textarea rows={2} className={textareaCls} value={notes} onChange={(e) => setNotes(e.target.value)} aria-label="Notes" /></Field>
        <FilePicker value={file} onChange={setFile} label={doc ? 'Replace file (optional)' : 'Attach file (optional)'} />
      </div>
    </Modal>
  );
};

/** Opens an uploaded file in a new tab using a blob URL (data URLs are blocked as top-level navigation). */
function dataUrlToBlobUrl(dataUrl: string): string | null {
  try {
    const [head, b64] = dataUrl.split(',');
    const mime = /data:(.*?);base64/.exec(head)?.[1] ?? 'application/octet-stream';
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return URL.createObjectURL(new Blob([bytes], { type: mime }));
  } catch { return null; }
}

export const DocumentDetailDialog: React.FC<{ docId: string; onClose: () => void; onEdit: (d: ComplianceDocument) => void }> = ({ docId, onClose, onEdit }) => {
  const { state, actions } = useFleet();
  const toast = useToast();
  const doc = state.documents.find((d) => d.id === docId);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const replaceRef = useRef<HTMLInputElement>(null);
  const [replaceErr, setReplaceErr] = useState('');
  const blobUrl = useMemo(() => (doc?.file?.dataUrl ? dataUrlToBlobUrl(doc.file.dataUrl) : null), [doc?.file?.dataUrl]);
  useEffect(() => () => { if (blobUrl) URL.revokeObjectURL(blobUrl); }, [blobUrl]);
  if (!doc) return null;
  const owner = doc.vehicleId ? `${doc.vehicleId} · ${state.vehicles.find((v) => v.id === doc.vehicleId)?.registrationNumber ?? ''}` : doc.driverId ? state.drivers.find((d) => d.id === doc.driverId)?.name ?? doc.driverId : 'Organization';
  const days = daysUntil(doc.expiryDate);
  const isImage = doc.file?.mime.startsWith('image/');

  const download = () => {
    if (!blobUrl || !doc.file) return;
    const a = document.createElement('a');
    a.href = blobUrl; a.download = doc.file.name; a.click();
  };

  return (
    <Modal title={doc.name} subtitle={`${doc.category} · ${owner}`} icon={<FileText className="w-4 h-4" />} width="xl" onClose={onClose}
      footer={confirmDelete ? (
        <>
          <span className="text-xs text-rose-600 dark:text-rose-300 mr-auto">Delete this document and its history? This cannot be undone.</span>
          <GhostButton onClick={() => setConfirmDelete(false)}>Keep</GhostButton>
          <button type="button" className="px-4 py-2 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-500 text-white" onClick={() => { actions.deleteDocument(doc.id); toast('success', 'Document deleted.'); onClose(); }}>Delete permanently</button>
        </>
      ) : (
        <>
          <button type="button" className="mr-auto flex items-center gap-1.5 text-xs text-rose-500 hover:text-rose-400" onClick={() => setConfirmDelete(true)}><Trash2 className="w-3.5 h-3.5" />Delete</button>
          <GhostButton onClick={() => onEdit(doc)}>Edit details</GhostButton>
          <PrimaryButton onClick={onClose}>Close</PrimaryButton>
        </>
      )}>
      <div className="grid grid-cols-5 gap-6">
        <div className="col-span-3 space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-700/70 bg-slate-100/60 dark:bg-slate-900/40 min-h-64 flex items-center justify-center overflow-hidden">
            {doc.file?.dataUrl && isImage && <img src={doc.file.dataUrl} alt={`Preview of ${doc.name}`} className="max-h-96 object-contain" />}
            {doc.file?.dataUrl && doc.file.mime === 'application/pdf' && blobUrl && <iframe title={`Preview of ${doc.name}`} src={blobUrl} className="w-full h-96" />}
            {!doc.file?.dataUrl && (
              <div className="text-center px-8 py-10">
                <FileText className="w-10 h-10 mx-auto text-slate-400 mb-3" />
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">{doc.isDemo ? 'Demo record — no file attached' : 'No file attached'}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{doc.isDemo ? 'Seeded sample data has metadata only. Replace it with an upload to preview or download a file.' : 'Use Replace file to attach one.'}</p>
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={!blobUrl} onClick={download} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-200/60 dark:hover:bg-slate-800"><Download className="w-3.5 h-3.5" />Download</button>
            <input ref={replaceRef} type="file" accept={ACCEPT_ATTR} className="hidden" aria-label="Replace file" onChange={async (e) => {
              const f = e.target.files?.[0]; if (!f) return;
              const r = await readFileAsDocument(f);
              e.target.value = '';
              if (!r.ok) { setReplaceErr(r.error); return; }
              setReplaceErr('');
              const res = actions.replaceDocumentFile(doc.id, r.file);
              toast(res.ok ? 'success' : 'error', res.ok ? 'File replaced. Verification was reset.' : res.error ?? 'Could not replace the file.');
            }} />
            <button type="button" onClick={() => replaceRef.current?.click()} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800"><Replace className="w-3.5 h-3.5" /><span>Replace file</span></button>
            {doc.expiryDate && <button type="button" onClick={() => { actions.sendDocumentReminder(doc.id); toast('info', 'Reminder logged. This is simulated; no email or SMS was sent.'); }} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800"><Bell className="w-3.5 h-3.5" />Send reminder</button>}
          </div>
          {replaceErr && <p className="text-[11px] text-rose-500">{replaceErr}</p>}
        </div>
        <div className="col-span-2 space-y-4">
          <div className="flex items-center gap-2"><StatusPill doc={doc} /><SourceBadge doc={doc} /></div>
          <dl className="text-xs space-y-2">
            {([
              ['Issued', doc.issueDate], ['Expires', doc.expiryDate ? `${doc.expiryDate}${days !== null ? ` (${days < 0 ? `${Math.abs(days)} d ago` : `in ${days} d`})` : ''}` : 'No expiry'],
              ['Authority', doc.issuingAuthority || '—'], ['File', doc.file ? `${doc.file.name} · ${doc.file.sizeKb} KB` : 'None'],
            ] as const).map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-slate-500 dark:text-slate-400">{k}</dt><dd className="text-slate-800 dark:text-slate-100 text-right">{v}</dd></div>)}
            {doc.notes && <div><dt className="text-slate-500 dark:text-slate-400">Notes</dt><dd className="text-slate-800 dark:text-slate-100 mt-0.5">{doc.notes}</dd></div>}
          </dl>
          <div className="rounded-lg border border-slate-200 dark:border-slate-700/70 p-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">{doc.verified ? <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" /> : <ShieldOff className="w-3.5 h-3.5 text-slate-400" />}{doc.verified ? 'Manually verified' : 'Not verified'}</p>
              <button type="button" onClick={() => { actions.verifyDocument(doc.id, !doc.verified); }} className="text-[11px] font-semibold text-blue-600 dark:text-cyan-400">{doc.verified ? 'Remove verification' : 'Mark as verified'}</button>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">{doc.verified ? `By ${doc.verifiedBy ?? 'a user'} on ${formatDateTime(doc.verifiedAt)}. ` : ''}This is a manual flag set by a person. RouteIQ does not check documents with any authority.</p>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5 mb-2"><History className="w-3.5 h-3.5" />History</p>
            <ul className="space-y-2 max-h-40 overflow-y-auto pr-1">
              {doc.history.length === 0 && <li className="text-[11px] text-slate-500">No history yet.</li>}
              {doc.history.map((h, i) => (
                <li key={i} className="text-[11px] text-slate-600 dark:text-slate-300 border-l-2 border-slate-300 dark:border-slate-600 pl-2.5">
                  <span className="font-medium text-slate-800 dark:text-slate-100">{h.action}</span> · {h.by} · {formatDateTime(h.at)}{h.note && <span className="block text-slate-500 dark:text-slate-400">{h.note}</span>}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </Modal>
  );
};

/** Shared state hook so any screen can open the add/edit/detail dialogs. */
export function useDocumentDialogs() {
  const [form, setForm] = useState<{ doc?: ComplianceDocument; vehicleId?: string; driverId?: string } | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const node = (
    <>
      {form && <DocumentFormDialog doc={form.doc} presetVehicleId={form.vehicleId} presetDriverId={form.driverId} onClose={() => setForm(null)} />}
      {detailId && !form && <DocumentDetailDialog docId={detailId} onClose={() => setDetailId(null)} onEdit={(d) => setForm({ doc: d })} />}
    </>
  );
  return { node, openAdd: (o?: { vehicleId?: string; driverId?: string }) => setForm({ vehicleId: o?.vehicleId, driverId: o?.driverId }), openDetail: setDetailId };
}
