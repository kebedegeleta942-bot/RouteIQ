import React, { useMemo, useState } from 'react';
import { AlertTriangle, Bell, CheckCircle2, CircleSlash, FilePlus2 } from 'lucide-react';
import { useFleet } from '../../../store/fleetStore';
import { useToast } from '../../ui/Toast';
import { DonutChart } from '../../charts/charts';
import { PrimaryButton, selectCls } from '../../ui/Field';
import { STATUS_COLOR, STATUS_TONE, daysUntil, documentStatus, driverRequirements, isIncomplete, vehicleRequirements, type RequirementState } from '../../../lib/documents';
import type { DocumentStatus } from '../../../types/routeiq';
import { useDocumentDialogs } from './DocumentDialogs';

const STATES: DocumentStatus[] = ['Valid', 'Expiring Soon', 'Expired', 'Pending Verification'];

export const ComplianceDashboardTab: React.FC<{ onOpenVehicle: (id: string) => void }> = ({ onOpenVehicle }) => {
  const { state } = useFleet();
  const dlg = useDocumentDialogs();
  const data = useMemo(() => {
    const counts = Object.fromEntries(STATES.map((s) => [s, 0])) as Record<DocumentStatus, number>;
    state.documents.forEach((d) => { counts[documentStatus(d, state.documentSettings)] += 1; });
    const active = state.vehicles.filter((v) => (v.lifecycle ?? 'Active') !== 'Retired');
    const vRows = active.map((v) => ({ v, reqs: vehicleRequirements(v, state.documents, state.documentSettings) }));
    const compliantV = vRows.filter((r) => !isIncomplete(r.reqs)).length;
    const dRows = state.drivers.map((d) => ({ d, reqs: driverRequirements(d, state.documents, state.documentSettings) }));
    const compliantD = dRows.filter((r) => !isIncomplete(r.reqs)).length;
    const missing = vRows.reduce((n, r) => n + r.reqs.filter((x) => x.state === 'Missing').length, 0) + dRows.reduce((n, r) => n + r.reqs.filter((x) => x.state === 'Missing').length, 0);
    const worst = vRows.filter((r) => isIncomplete(r.reqs)).slice(0, 8);
    const upcoming = state.documents.map((d) => ({ d, days: daysUntil(d.expiryDate) })).filter((x) => x.days !== null && x.days >= 0).sort((a, b) => a.days! - b.days!).slice(0, 6);
    return { counts, vRows, compliantV, dRows, compliantD, missing, worst, upcoming };
  }, [state]);
  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 100);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-4">
        {[
          { l: 'Vehicle compliance', v: `${pct(data.compliantV, data.vRows.length)}%`, s: `${data.compliantV} of ${data.vRows.length} vehicles complete`, c: 'text-emerald-500' },
          { l: 'Driver compliance', v: `${pct(data.compliantD, data.dRows.length)}%`, s: `${data.compliantD} of ${data.dRows.length} drivers complete`, c: 'text-emerald-500' },
          { l: 'Missing required documents', v: String(data.missing), s: 'Across vehicles and drivers', c: data.missing ? 'text-amber-500' : 'text-emerald-500' },
          { l: 'Expired documents', v: String(data.counts.Expired), s: `${data.counts['Expiring Soon']} more expiring soon`, c: data.counts.Expired ? 'text-rose-500' : 'text-emerald-500' },
        ].map((k) => (
          <div key={k.l} className="rq-card rounded-xl p-4"><p className="text-[11px] text-slate-500 dark:text-slate-400">{k.l}</p><p className={`text-3xl font-semibold mt-1 ${k.c}`}>{k.v}</p><p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{k.s}</p></div>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-6">
        <div className="rq-card rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">Document status</h3>
          <div className="flex items-center gap-6">
            <DonutChart size={150} slices={STATES.map((s) => ({ label: s, value: data.counts[s], color: STATUS_COLOR[s] }))} centerLabel="documents" centerValue={String(state.documents.length)} />
            <ul className="space-y-2 text-xs">{STATES.map((s) => <li key={s} className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: STATUS_COLOR[s] }} /><span className="text-slate-600 dark:text-slate-300">{s}</span><span className="font-mono text-slate-900 dark:text-white ml-auto pl-3">{data.counts[s]}</span></li>)}</ul>
          </div>
        </div>
        <div className="rq-card rounded-xl p-5 col-span-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">Vehicles needing attention</h3>
          {data.worst.length === 0 ? <p className="text-xs text-slate-500">Every active vehicle has its required documents.</p> : (
            <ul className="divide-y divide-slate-200 dark:divide-slate-700/60">
              {data.worst.map(({ v, reqs }) => (
                <li key={v.id} className="py-2 flex items-center gap-3 text-xs">
                  <button type="button" className="font-semibold text-blue-600 dark:text-cyan-400 w-20 text-left" onClick={() => onOpenVehicle(v.id)}>{v.id}</button>
                  <span className="text-slate-600 dark:text-slate-300 w-28 truncate">{v.registrationNumber}</span>
                  <span className="flex flex-wrap gap-1.5 flex-1">{reqs.filter((r) => r.state === 'Missing' || r.state === 'Expired').map((r) => <span key={r.category} className={`px-2 py-0.5 rounded text-[10px] font-semibold ${r.state === 'Missing' ? 'bg-slate-500/15 text-slate-600 dark:text-slate-300' : STATUS_TONE.Expired}`}>{r.state === 'Missing' ? 'Missing' : 'Expired'}: {r.category}</span>)}</span>
                  <button type="button" className="text-[11px] font-semibold text-blue-600 dark:text-cyan-400 flex items-center gap-1" onClick={() => dlg.openAdd({ vehicleId: v.id })}><FilePlus2 className="w-3 h-3" />Add</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <div className="rq-card rounded-xl p-5">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">Next expiries</h3>
        <div className="grid grid-cols-3 gap-3">
          {data.upcoming.map(({ d, days }) => <button key={d.id} type="button" onClick={() => dlg.openDetail(d.id)} className="text-left rounded-lg border border-slate-200 dark:border-slate-700/70 p-3 hover:bg-slate-100/70 dark:hover:bg-slate-800/40"><p className="text-xs font-medium text-slate-900 dark:text-white truncate">{d.name}</p><p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{d.category} · in {days} day(s)</p></button>)}
        </div>
      </div>
      {dlg.node}
    </div>
  );
};

const CELL: Record<RequirementState, { icon: React.ElementType; cls: string; label: string }> = {
  Valid: { icon: CheckCircle2, cls: 'text-emerald-500', label: 'Valid' },
  'Expiring Soon': { icon: AlertTriangle, cls: 'text-amber-500', label: 'Expiring soon' },
  Expired: { icon: AlertTriangle, cls: 'text-rose-500', label: 'Expired' },
  'Pending Verification': { icon: CircleSlash, cls: 'text-blue-500', label: 'Unverified' },
  Missing: { icon: CircleSlash, cls: 'text-slate-400', label: 'Missing' },
};

export const ChecklistTab: React.FC<{ onOpenVehicle: (id: string) => void }> = ({ onOpenVehicle }) => {
  const { state } = useFleet();
  const dlg = useDocumentDialogs();
  const [mode, setMode] = useState<'vehicles' | 'drivers'>('vehicles');
  const [onlyIssues, setOnlyIssues] = useState(false);
  const cats = mode === 'vehicles' ? (['Vehicle registration', 'Insurance', 'Inspection certificate', 'Operational permit'] as const) : (['Driving license', 'Medical fitness'] as const);
  const rows = useMemo(() => {
    const list = mode === 'vehicles'
      ? state.vehicles.filter((v) => (v.lifecycle ?? 'Active') !== 'Retired').map((v) => ({ id: v.id, label: v.registrationNumber, sub: v.category, reqs: vehicleRequirements(v, state.documents, state.documentSettings), vehicleId: v.id, driverId: undefined as string | undefined }))
      : state.drivers.map((d) => ({ id: d.id, label: d.name, sub: d.id, reqs: driverRequirements(d, state.documents, state.documentSettings), vehicleId: undefined as string | undefined, driverId: d.id }));
    return onlyIssues ? list.filter((r) => isIncomplete(r.reqs) || r.reqs.some((x) => x.state !== 'Valid')) : list;
  }, [state, mode, onlyIssues]);

  return (
    <div className="space-y-4">
      <div className="rq-card rounded-xl p-4 flex items-center gap-3">
        <div className="flex rounded-lg bg-slate-200/70 dark:bg-slate-800 p-1">{(['vehicles', 'drivers'] as const).map((m) => <button key={m} type="button" onClick={() => setMode(m)} className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize ${mode === m ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}>{m}</button>)}</div>
        <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300"><input type="checkbox" checked={onlyIssues} onChange={(e) => setOnlyIssues(e.target.checked)} />Only show items that need attention</label>
        <p className="ml-auto text-[11px] text-slate-500 dark:text-slate-400">Required set follows vehicle class: permits apply to trucks and buses.</p>
      </div>
      <div className="rq-card rounded-xl overflow-hidden">
        <table className="w-full text-xs">
          <thead className="bg-slate-100 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-left"><tr><th className="px-4 py-2.5 font-medium">{mode === 'vehicles' ? 'Vehicle' : 'Driver'}</th>{cats.map((c) => <th key={c} className="px-4 py-2.5 font-medium">{c}</th>)}<th className="px-4 py-2.5" /></tr></thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-700/60">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-2.5"><button type="button" onClick={() => r.vehicleId && onOpenVehicle(r.vehicleId)} className="font-semibold text-slate-900 dark:text-white text-left">{r.label}</button><p className="text-[11px] text-slate-500 dark:text-slate-400">{r.id} · {r.sub}</p></td>
                {cats.map((c) => {
                  const row = r.reqs.find((x) => x.category === c);
                  if (!row) return <td key={c} className="px-4 py-2.5 text-slate-400">n/a</td>;
                  const cell = CELL[row.state]; const Icon = cell.icon;
                  return <td key={c} className="px-4 py-2.5"><button type="button" onClick={() => (row.doc ? dlg.openDetail(row.doc.id) : dlg.openAdd({ vehicleId: r.vehicleId, driverId: r.driverId }))} className={`flex items-center gap-1.5 ${cell.cls}`} title={row.doc ? 'Open document' : 'Add this document'}><Icon className="w-3.5 h-3.5" /><span>{cell.label}</span></button></td>;
                })}
                <td className="px-4 py-2.5 text-right"><button type="button" className="text-[11px] font-semibold text-blue-600 dark:text-cyan-400" onClick={() => dlg.openAdd({ vehicleId: r.vehicleId, driverId: r.driverId })}>Add document</button></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={cats.length + 2} className="px-4 py-10 text-center text-slate-500">Nothing needs attention.</td></tr>}
          </tbody>
        </table>
      </div>
      {dlg.node}
    </div>
  );
};

export const RemindersTab: React.FC = () => {
  const { state, actions } = useFleet();
  const toast = useToast();
  const dlg = useDocumentDialogs();
  const { reminderDays, includeInAlerts } = state.documentSettings;
  const due = useMemo(() => state.documents.map((d) => ({ d, days: daysUntil(d.expiryDate), st: documentStatus(d, state.documentSettings) })).filter((x) => x.days !== null && x.days <= Math.max(reminderDays, 60)).sort((a, b) => a.days! - b.days!), [state.documents, state.documentSettings, reminderDays]);
  return (
    <div className="grid grid-cols-3 gap-6">
      <div className="rq-card rounded-xl p-5 space-y-4 self-start">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Reminder rules</h3>
        <label className="block text-xs text-slate-700 dark:text-slate-300">Warn before expiry
          <select className={`${selectCls} mt-1.5`} value={reminderDays} onChange={(e) => actions.setDocumentSettings({ ...state.documentSettings, reminderDays: Number(e.target.value) })} aria-label="Reminder window">
            {[7, 14, 30, 45, 60, 90].map((n) => <option key={n} value={n}>{n} days</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300"><input type="checkbox" checked={includeInAlerts} onChange={(e) => actions.setDocumentSettings({ ...state.documentSettings, includeInAlerts: e.target.checked })} />Show document alerts in Command Overview</label>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">Reminders are in-app only. Sending one records it in the document history and adds a notification. No email or SMS is sent in this demo.</p>
      </div>
      <div className="rq-card rounded-xl overflow-hidden col-span-2">
        <table className="w-full text-xs">
          <thead className="bg-slate-100 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-left"><tr>{['Document', 'Expiry', 'Status', ''].map((h) => <th key={h} className="px-4 py-2.5 font-medium">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-700/60">
            {due.map(({ d, days, st }) => (
              <tr key={d.id}>
                <td className="px-4 py-2.5"><button type="button" onClick={() => dlg.openDetail(d.id)} className="font-medium text-slate-900 dark:text-white text-left">{d.name}</button><p className="text-[11px] text-slate-500">{d.category}</p></td>
                <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300 whitespace-nowrap">{d.expiryDate} · {days! < 0 ? `${Math.abs(days!)} d ago` : `${days} d`}</td>
                <td className="px-4 py-2.5"><span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${STATUS_TONE[st]}`}>{st}</span></td>
                <td className="px-4 py-2.5 text-right"><PrimaryButton className="!px-3 !py-1.5 inline-flex items-center gap-1.5" onClick={() => { actions.sendDocumentReminder(d.id); toast('info', 'Reminder logged (simulated, nothing was emailed).'); }}><Bell className="w-3 h-3" /><span>Remind</span></PrimaryButton></td>
              </tr>
            ))}
            {due.length === 0 && <tr><td colSpan={4} className="px-4 py-10 text-center text-slate-500">No documents expire within {Math.max(reminderDays, 60)} days.</td></tr>}
          </tbody>
        </table>
      </div>
      {dlg.node}
    </div>
  );
};
