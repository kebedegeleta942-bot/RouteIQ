import React, { useMemo, useState } from 'react';
import { FilePlus2 } from 'lucide-react';
import { useFleet } from '../../../store/fleetStore';
import { useToast } from '../../ui/Toast';
import { Field, FormMessages, GhostButton, PrimaryButton, inputCls, selectCls, textareaCls } from '../../ui/Field';
import { HBar } from '../../charts/charts';
import { STATUS_TONE, vehicleRequirements } from '../../../lib/documents';
import { formatDateTime } from '../../../lib/format';
import type { InspectionRecord, VehicleLifecycle } from '../../../types/routeiq';
import { SourceBadge, StatusPill, useDocumentDialogs } from '../documents/DocumentDialogs';
import { IncidentDetailDialog, IncidentFormDialog, IncidentStatusPill, SeverityPill } from '../safety/IncidentDialogs';
import { incidentCostUsd } from '../../../lib/safety';

export type ExtraTab = 'compliance' | 'trips' | 'expenses' | 'specs' | 'lifecycle' | 'safety';

const LIFE_TONE: Record<VehicleLifecycle, string> = {
  Active: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  Inactive: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  Retired: 'bg-slate-500/20 text-slate-600 dark:text-slate-300',
};

export const ProfileExtraTab: React.FC<{ vehicleId: string; tab: ExtraTab }> = ({ vehicleId, tab }) => {
  const { state, actions, fmt } = useFleet();
  const toast = useToast();
  const dlg = useDocumentDialogs();
  const v = state.vehicles.find((x) => x.id === vehicleId);
  const [reason, setReason] = useState('');
  const [lifeErr, setLifeErr] = useState<string[]>([]);
  const [insp, setInsp] = useState({ date: new Date().toISOString().slice(0, 10), inspector: '', result: 'Passed' as InspectionRecord['result'], notes: '' });
  const [inspErr, setInspErr] = useState<string[]>([]);
  const [reportOpen, setReportOpen] = useState(false);
  const [openInc, setOpenInc] = useState<string | null>(null);

  const docs = useMemo(() => state.documents.filter((d) => d.vehicleId === vehicleId), [state.documents, vehicleId]);
  const reqs = useMemo(() => (v ? vehicleRequirements(v, state.documents, state.documentSettings) : []), [v, state.documents, state.documentSettings]);
  const trips = useMemo(() => state.routes.filter((r) => r.vehicleId === vehicleId).sort((a, b) => (b.departureAt ?? '').localeCompare(a.departureAt ?? '')), [state.routes, vehicleId]);
  const fuel = state.fuelTransactions.filter((t) => t.vehicleId === vehicleId);
  const maint = state.maintenanceOrders.filter((m) => m.vehicleId === vehicleId);
  if (!v) return null;
  const life = v.lifecycle ?? 'Active';

  if (tab === 'compliance') {
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-4 gap-3">
          {reqs.map((r) => (
            <button key={r.category} type="button" onClick={() => (r.doc ? dlg.openDetail(r.doc.id) : dlg.openAdd({ vehicleId }))} className="text-left rounded-lg border border-slate-200 dark:border-slate-700/70 p-3 hover:bg-slate-100/70 dark:hover:bg-slate-800/40">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{r.category}</p>
              <span className={`inline-block mt-1.5 px-2 py-0.5 rounded text-[10px] font-semibold ${r.state === 'Missing' ? 'bg-slate-500/15 text-slate-600 dark:text-slate-300' : STATUS_TONE[r.state]}`}>{r.state === 'Missing' ? 'Missing' : r.state}</span>
              {r.doc?.expiryDate && <p className="text-[11px] text-slate-500 mt-1">Expires {r.doc.expiryDate}</p>}
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between"><h4 className="text-xs font-semibold text-slate-900 dark:text-white">Documents ({docs.length})</h4><PrimaryButton className="inline-flex items-center gap-1.5 !py-1.5" onClick={() => dlg.openAdd({ vehicleId })}><FilePlus2 className="w-3.5 h-3.5" /><span>Add document</span></PrimaryButton></div>
        <ul className="divide-y divide-slate-200 dark:divide-slate-700/60">
          {docs.map((d) => <li key={d.id} className="py-2.5 flex items-center gap-3 text-xs cursor-pointer" onClick={() => dlg.openDetail(d.id)}><span className="font-medium text-slate-900 dark:text-white flex-1 truncate">{d.name}</span><span className="text-slate-500 w-36">{d.category}</span><span className="text-slate-500 w-24">{d.expiryDate ?? 'No expiry'}</span><StatusPill doc={d} /><SourceBadge doc={d} /></li>)}
          {docs.length === 0 && <li className="py-6 text-center text-xs text-slate-500">No documents on file for this vehicle.</li>}
        </ul>
        {dlg.node}
      </div>
    );
  }

  if (tab === 'safety') {
    const mine = state.incidents.filter((i) => i.vehicleId === vehicleId).sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
    const orderCost = (id: string) => { const m = state.maintenanceOrders.find((x) => x.id === id); return m ? m.finalCostUsd ?? m.estimatedCostUsd : 0; };
    const total = mine.reduce((s, i) => s + incidentCostUsd(i, orderCost), 0);
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-4 text-xs"><div><p className="text-slate-500">Incidents</p><p className="text-lg font-semibold text-slate-900 dark:text-white">{mine.length}</p></div><div><p className="text-slate-500">Open</p><p className="text-lg font-semibold text-slate-900 dark:text-white">{mine.filter((i) => !['Resolved', 'Closed'].includes(i.status)).length}</p></div><div><p className="text-slate-500">Recorded cost</p><p className="text-lg font-semibold text-slate-900 dark:text-white">{fmt.money(total)}</p></div>
          <PrimaryButton className="ml-auto" onClick={() => setReportOpen(true)}>Report incident</PrimaryButton></div>
        <ul className="divide-y divide-slate-200 dark:divide-slate-700/60">{mine.map((i) => <li key={i.id} className="py-2.5 flex items-center gap-3 text-xs cursor-pointer" onClick={() => setOpenInc(i.id)}><span className="font-semibold w-16 text-slate-900 dark:text-white">{i.id}</span><span className="flex-1 truncate text-slate-600 dark:text-slate-300">{i.category} · {i.description}</span><SeverityPill s={i.severity} /><IncidentStatusPill s={i.status} /></li>)}{mine.length === 0 && <li className="py-6 text-center text-xs text-slate-500">No incidents recorded for this vehicle.</li>}</ul>
        {reportOpen && <IncidentFormDialog presetVehicleId={vehicleId} source="Vehicle Management" onClose={() => setReportOpen(false)} onCreated={(id) => setOpenInc(id)} />}
        {openInc && !reportOpen && <IncidentDetailDialog incidentId={openInc} onClose={() => setOpenInc(null)} />}
      </div>
    );
  }

  if (tab === 'trips') {
    const done = trips.filter((t) => t.status === 'Completed');
    const totalMi = done.reduce((s, t) => s + (t.actualDistanceMiles ?? t.distanceMiles), 0);
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3 text-xs">
          <div className="rounded-lg border border-slate-200 dark:border-slate-700/70 p-3"><p className="text-slate-500">Trips</p><p className="text-lg font-semibold text-slate-900 dark:text-white">{trips.length}</p></div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-700/70 p-3"><p className="text-slate-500">Completed</p><p className="text-lg font-semibold text-slate-900 dark:text-white">{done.length}</p></div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-700/70 p-3"><p className="text-slate-500">Distance completed</p><p className="text-lg font-semibold text-slate-900 dark:text-white">{fmt.miles(totalMi)}</p></div>
        </div>
        <table className="w-full text-xs"><thead className="text-left text-slate-500"><tr>{['Trip', 'Corridor', 'Driver', 'Distance', 'Status'].map((h) => <th key={h} className="py-2 font-medium">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-700/60">
            {trips.slice(0, 15).map((t) => <tr key={t.id}><td className="py-2 font-medium text-slate-900 dark:text-white">{t.id}</td><td className="py-2 text-slate-600 dark:text-slate-300">{t.corridor}</td><td className="py-2 text-slate-600 dark:text-slate-300">{t.driverName}</td><td className="py-2 text-slate-600 dark:text-slate-300">{fmt.miles(t.actualDistanceMiles ?? t.distanceMiles)}</td><td className="py-2 text-slate-600 dark:text-slate-300">{t.status}</td></tr>)}
            {trips.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-slate-500">No trips recorded yet.</td></tr>}
          </tbody></table>
      </div>
    );
  }

  if (tab === 'expenses') {
    const fuelTotal = fuel.reduce((s, t) => s + t.totalCostUsd, 0);
    const maintTotal = maint.reduce((s, m) => s + (m.finalCostUsd ?? m.estimatedCostUsd), 0);
    const purchase = v.purchasePriceUsd ?? 0;
    const max = Math.max(fuelTotal, maintTotal, 1);
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3 text-xs">
          <div className="rounded-lg border border-slate-200 dark:border-slate-700/70 p-3"><p className="text-slate-500">Fuel and charging</p><p className="text-lg font-semibold text-slate-900 dark:text-white">{fmt.money(fuelTotal)}</p><p className="text-slate-500">{fuel.length} record(s)</p></div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-700/70 p-3"><p className="text-slate-500">Maintenance</p><p className="text-lg font-semibold text-slate-900 dark:text-white">{fmt.money(maintTotal)}</p><p className="text-slate-500">{maint.length} work order(s)</p></div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-700/70 p-3"><p className="text-slate-500">Operating cost to date</p><p className="text-lg font-semibold text-slate-900 dark:text-white">{fmt.money(fuelTotal + maintTotal)}</p><p className="text-slate-500">{purchase ? `Purchase price ${fmt.money(purchase)} not included` : 'No purchase price recorded'}</p></div>
        </div>
        <div className="space-y-3 max-w-xl"><HBar label="Fuel and charging" value={fuelTotal} max={max} color="#3B82F6" right={fmt.money(fuelTotal)} /><HBar label="Maintenance" value={maintTotal} max={max} color="#F59E0B" right={fmt.money(maintTotal)} /></div>
        <p className="text-[11px] text-slate-500">Totals come from this vehicle's fuel records and work orders. Insurance and registration fees are not tracked until Financial Management.</p>
      </div>
    );
  }

  if (tab === 'specs') {
    const rows: Array<[string, string]> = [
      ['Registration', v.registrationNumber], ['VIN / chassis', v.vin], ['Engine number', v.engineNumber ?? 'Not recorded'], ['Manufacturer', v.manufacturer], ['Model', v.makeModel], ['Year', String(v.year)],
      ['Category', v.category], ['Fuel type', v.fuelType], ['Transmission', v.transmission], ['Payload capacity', v.capacityKg ? `${v.capacityKg.toLocaleString()} kg` : 'Derived from category'],
      ['Odometer', fmt.miles(v.odometerMiles)], ['Home branch', v.homeHubCode], ['Purchase date', v.purchaseDate ?? 'Not recorded'], ['Purchase price', v.purchasePriceUsd ? fmt.money(v.purchasePriceUsd) : 'Not recorded'],
    ];
    return <dl className="grid grid-cols-2 gap-x-10 gap-y-2 text-xs">{rows.map(([k, val]) => <div key={k} className="flex justify-between border-b border-slate-200 dark:border-slate-700/60 py-1.5"><dt className="text-slate-500 dark:text-slate-400">{k}</dt><dd className="text-slate-900 dark:text-white font-medium text-right">{val}</dd></div>)}</dl>;
  }

  // lifecycle
  const change = (next: VehicleLifecycle) => {
    const res = actions.setVehicleLifecycle(v.id, next, reason);
    if (!res.ok) { setLifeErr(res.errors?.length ? res.errors : [res.error]); return; }
    setLifeErr([]); setReason(''); toast('success', `${v.id} is now ${next.toLowerCase()}.`);
  };
  const addInspection = () => {
    const res = actions.recordInspection({ vehicleId: v.id, date: insp.date, inspector: insp.inspector, result: insp.result, odometerKm: Math.round(v.odometerMiles * 1.609344), notes: insp.notes });
    if (!res.ok) { setInspErr(res.errors?.length ? res.errors : [res.error]); return; }
    setInspErr([]); setInsp((p) => ({ ...p, inspector: '', notes: '' })); toast('success', res.data!.result === 'Failed' ? 'Failed inspection recorded and a notification was raised.' : 'Inspection recorded.');
  };
  return (
    <div className="grid grid-cols-2 gap-8">
      <div className="space-y-4">
        <div className="flex items-center gap-3"><h4 className="text-xs font-semibold text-slate-900 dark:text-white">Lifecycle status</h4><span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${LIFE_TONE[life]}`}>{life}</span></div>
        {v.lifecycleReason && life !== 'Active' && <p className="text-xs text-slate-600 dark:text-slate-300">Reason: {v.lifecycleReason}{v.lifecycleAt ? ` · ${formatDateTime(v.lifecycleAt)}` : ''}</p>}
        <p className="text-[11px] text-slate-500">Inactive and retired vehicles cannot be dispatched and are left out of Available vehicles.</p>
        <FormMessages errors={lifeErr} />
        <Field label={life === 'Active' ? 'Reason (required to deactivate or retire)' : 'Reason / note'}><textarea rows={2} className={textareaCls} value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Lifecycle reason" /></Field>
        <div className="flex gap-2">
          {life !== 'Active' && <PrimaryButton onClick={() => change('Active')}>Reactivate</PrimaryButton>}
          {life === 'Active' && <GhostButton onClick={() => change('Inactive')}>Deactivate</GhostButton>}
          {life !== 'Retired' && <GhostButton onClick={() => change('Retired')}>Retire vehicle</GhostButton>}
        </div>
        <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1 pt-2"><p><span className="text-slate-500">Acquired:</span> {v.purchaseDate ?? 'not recorded'}</p><p><span className="text-slate-500">Assigned drivers so far:</span> {v.assignedDriversHistory.length}</p></div>
      </div>
      <div className="space-y-4">
        <h4 className="text-xs font-semibold text-slate-900 dark:text-white">Inspections ({v.inspections?.length ?? 0})</h4>
        <FormMessages errors={inspErr} />
        <div className="grid grid-cols-3 gap-3">
          <Field label="Date"><input type="date" className={inputCls} value={insp.date} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setInsp((p) => ({ ...p, date: e.target.value }))} aria-label="Inspection date" /></Field>
          <Field label="Inspector" required><input className={inputCls} value={insp.inspector} onChange={(e) => setInsp((p) => ({ ...p, inspector: e.target.value }))} aria-label="Inspector" /></Field>
          <Field label="Result"><select className={selectCls} value={insp.result} onChange={(e) => setInsp((p) => ({ ...p, result: e.target.value as InspectionRecord['result'] }))} aria-label="Inspection result">{['Passed', 'Passed with notes', 'Failed'].map((r) => <option key={r}>{r}</option>)}</select></Field>
        </div>
        <Field label="Notes"><input className={inputCls} value={insp.notes} onChange={(e) => setInsp((p) => ({ ...p, notes: e.target.value }))} aria-label="Inspection notes" /></Field>
        <PrimaryButton onClick={addInspection}>Record inspection</PrimaryButton>
        <ul className="divide-y divide-slate-200 dark:divide-slate-700/60 text-xs">
          {[...(v.inspections ?? [])].sort((a, b) => b.date.localeCompare(a.date)).map((i) => <li key={i.id} className="py-2 flex items-center gap-3"><span className="w-24 text-slate-500">{i.date}</span><span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${i.result === 'Failed' ? STATUS_TONE.Expired : i.result === 'Passed' ? STATUS_TONE.Valid : STATUS_TONE['Expiring Soon']}`}>{i.result}</span><span className="text-slate-600 dark:text-slate-300 flex-1 truncate">{i.inspector}{i.notes ? ` · ${i.notes}` : ''}</span></li>)}
        </ul>
      </div>
    </div>
  );
};
