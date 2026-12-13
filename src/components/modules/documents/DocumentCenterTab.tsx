import React, { useMemo, useState } from 'react';
import { FilePlus2, Search } from 'lucide-react';
import { useFleet } from '../../../store/fleetStore';
import { PrimaryButton, inputCls, selectCls } from '../../ui/Field';
import { DOCUMENT_CATEGORIES, daysUntil, documentStatus } from '../../../lib/documents';
import type { DocumentStatus } from '../../../types/routeiq';
import { SourceBadge, StatusPill, useDocumentDialogs } from './DocumentDialogs';

export const DocumentCenterTab: React.FC<{ search?: string; initialKind?: 'All' | 'Vehicle' | 'Driver' }> = ({ search = '', initialKind = 'All' }) => {
  const { state } = useFleet();
  const dlg = useDocumentDialogs();
  const [q, setQ] = useState(search);
  const [cat, setCat] = useState('All');
  const [status, setStatus] = useState<'All' | DocumentStatus>('All');
  const [kind, setKind] = useState<'All' | 'Vehicle' | 'Driver'>(initialKind);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return state.documents
      .map((d) => {
        const v = d.vehicleId ? state.vehicles.find((x) => x.id === d.vehicleId) : undefined;
        const dr = d.driverId ? state.drivers.find((x) => x.id === d.driverId) : undefined;
        return { d, owner: v ? `${v.id} · ${v.registrationNumber}` : dr ? dr.name : 'Organization', st: documentStatus(d, state.documentSettings), days: daysUntil(d.expiryDate) };
      })
      .filter((r) => (cat === 'All' || r.d.category === cat) && (status === 'All' || r.st === status) && (kind === 'All' || (kind === 'Vehicle' ? r.d.vehicleId : r.d.driverId)) && (!needle || `${r.d.name} ${r.owner} ${r.d.issuingAuthority}`.toLowerCase().includes(needle)))
      .sort((a, b) => (a.days ?? 99999) - (b.days ?? 99999));
  }, [state.documents, state.vehicles, state.drivers, state.documentSettings, q, cat, status, kind]);

  return (
    <div className="space-y-4">
      <div className="rq-card rounded-xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-56">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by document, vehicle, driver or authority" aria-label="Search documents" className={`${inputCls} pl-8`} />
        </div>
        <select className={`${selectCls} !w-44`} value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} aria-label="Owner type"><option value="All">All owners</option><option>Vehicle</option><option>Driver</option></select>
        <select className={`${selectCls} !w-48`} value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category filter"><option value="All">All categories</option>{DOCUMENT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
        <select className={`${selectCls} !w-48`} value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label="Status filter"><option value="All">All statuses</option>{(['Valid', 'Expiring Soon', 'Expired', 'Pending Verification'] as const).map((s) => <option key={s}>{s}</option>)}</select>
        <PrimaryButton onClick={() => dlg.openAdd()} className="flex items-center gap-1.5"><FilePlus2 className="w-3.5 h-3.5" /><span>Add document</span></PrimaryButton>
      </div>

      <div className="rq-card rounded-xl overflow-hidden">
        <table className="w-full text-xs">
          <thead className="bg-slate-100 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-left">
            <tr>{['Document', 'Belongs to', 'Category', 'Expiry', 'Status', 'Source', ''].map((h) => <th key={h} className="px-4 py-2.5 font-medium">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-700/60">
            {rows.map(({ d, owner, days }) => (
              <tr key={d.id} className="hover:bg-slate-100/70 dark:hover:bg-slate-800/40 cursor-pointer" onClick={() => dlg.openDetail(d.id)}>
                <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-white max-w-64 truncate">{d.name}</td>
                <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">{owner}</td>
                <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">{d.category}</td>
                <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300 whitespace-nowrap">{d.expiryDate ? `${d.expiryDate}${days !== null ? ` · ${days < 0 ? `${Math.abs(days)} d ago` : `${days} d`}` : ''}` : '—'}</td>
                <td className="px-4 py-2.5"><StatusPill doc={d} /></td>
                <td className="px-4 py-2.5"><SourceBadge doc={d} /></td>
                <td className="px-4 py-2.5 text-right"><button type="button" className="text-[11px] font-semibold text-blue-600 dark:text-cyan-400" onClick={(e) => { e.stopPropagation(); dlg.openDetail(d.id); }}>Open</button></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-500">No documents match these filters.</td></tr>}
          </tbody>
        </table>
        <div className="px-4 py-2 text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-700/60">{rows.length} of {state.documents.length} documents · seeded records are demo metadata; uploaded files stay in this browser</div>
      </div>
      {dlg.node}
    </div>
  );
};
