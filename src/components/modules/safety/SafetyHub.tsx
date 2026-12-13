import React, { useMemo, useState } from 'react';
import { AlertOctagon, ShieldAlert } from 'lucide-react';
import { useFleet } from '../../../store/fleetStore';
import { DonutChart, HBar, StackedBars } from '../../charts/charts';
import { PrimaryButton, inputCls, selectCls } from '../../ui/Field';
import { INCIDENT_CATEGORIES, SEVERITIES, SEVERITY_COLOR, driverSafetyProfile, incidentCostUsd, isOpen, STATUSES } from '../../../lib/safety';
import { buildSafetyEvents, buildTelemetry } from '../../../lib/telemetry';
import { formatDateTime } from '../../../lib/format';
import { IncidentDetailDialog, IncidentFormDialog, IncidentStatusPill, SeverityPill } from './IncidentDialogs';

type Sub = 'dashboard' | 'incidents' | 'drivers' | 'analytics';
const CAT_COLORS = ['#3B82F6', '#F59E0B', '#8B5CF6', '#EF4444', '#06B6D4', '#10B981', '#F97316', '#94A3B8'];

export const SafetyHub: React.FC<{ onOpenVehicle?: (id: string) => void; onOpenDriver?: (id: string) => void; initialDriverId?: string }> = ({ onOpenVehicle, onOpenDriver, initialDriverId }) => {
  const { state, fmt } = useFleet();
  const [sub, setSub] = useState<Sub>('dashboard');
  const [report, setReport] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('All');
  const [sev, setSev] = useState('All');
  const [status, setStatus] = useState('All');
  const [driverId, setDriverId] = useState(initialDriverId ?? 'All');
  const [vehicleId, setVehicleId] = useState('All');

  const inc = state.incidents;
  const orderCost = (id: string) => { const m = state.maintenanceOrders.find((x) => x.id === id); return m ? m.finalCostUsd ?? m.estimatedCostUsd : 0; };
  const events = useMemo(() => buildSafetyEvents(state, buildTelemetry(state)), [state]);
  const stats = useMemo(() => {
    const open = inc.filter(isOpen);
    const monthAgo = Date.now() - 30 * 86_400_000;
    return {
      total: inc.length, accidents: inc.filter((i) => i.category === 'Road accident').length, damage: inc.filter((i) => ['Vehicle damage', 'Property damage'].includes(i.category)).length,
      violations: inc.filter((i) => i.category === 'Driver safety violation').length, open: open.length, resolved: inc.filter((i) => i.status === 'Resolved' || i.status === 'Closed').length,
      critical: open.filter((i) => i.severity === 'Critical' || i.severity === 'High').length, last30: inc.filter((i) => new Date(i.occurredAt).getTime() >= monthAgo).length,
      cost: inc.reduce((s, i) => s + incidentCostUsd(i, orderCost), 0),
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inc, state.maintenanceOrders]);

  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    return inc.filter((i) => (cat === 'All' || i.category === cat) && (sev === 'All' || i.severity === sev) && (status === 'All' || (status === 'Open' ? isOpen(i) : i.status === status)) && (driverId === 'All' || i.driverId === driverId) && (vehicleId === 'All' || i.vehicleId === vehicleId)
      && (!n || `${i.id} ${i.description} ${i.location} ${i.vehicleId ?? ''} ${i.driverId ?? ''}`.toLowerCase().includes(n)));
  }, [inc, q, cat, sev, status, driverId, vehicleId]);

  const byMonth = useMemo(() => {
    const out: Array<Record<string, number | string>> = [];
    for (let m = 5; m >= 0; m--) {
      const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - m);
      const key = d.toISOString().slice(0, 7);
      const row: Record<string, number | string> = { label: d.toLocaleDateString(undefined, { month: 'short' }) };
      SEVERITIES.forEach((s) => { row[s] = inc.filter((i) => i.occurredAt.slice(0, 7) === key && i.severity === s).length; });
      out.push(row);
    }
    return out;
  }, [inc]);

  const driverRows = useMemo(() => state.drivers.map((d) => ({ d, p: driverSafetyProfile(d, inc, events, state.training, state.documents, state.documentSettings) })).sort((a, b) => a.p.score - b.p.score), [state.drivers, inc, events, state.training, state.documents, state.documentSettings]);

  const counts = (keyFn: (i: typeof inc[number]) => string | undefined) => {
    const m = new Map<string, number>();
    inc.forEach((i) => { const k = keyFn(i); if (k) m.set(k, (m.get(k) ?? 0) + 1); });
    return Array.from(m.entries()).sort((a, b) => b[1] - a[1]);
  };
  const subs: Array<[Sub, string]> = [['dashboard', 'Safety dashboard'], ['incidents', 'Incidents'], ['drivers', 'Driver safety'], ['analytics', 'Analytics']];

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <div className="flex rounded-lg bg-slate-200/70 dark:bg-slate-800 p-1" role="tablist" aria-label="Safety sections">
          {subs.map(([id, label]) => <button key={id} role="tab" aria-selected={sub === id} type="button" onClick={() => setSub(id)} className={`px-3.5 py-1.5 text-xs font-medium rounded-md ${sub === id ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}>{label}</button>)}
        </div>
        <PrimaryButton className="ml-auto inline-flex items-center gap-1.5" onClick={() => setReport(true)}><AlertOctagon className="w-3.5 h-3.5" /><span>Report incident</span></PrimaryButton>
      </div>

      {sub === 'dashboard' && (
        <div className="space-y-5">
          <div className="grid grid-cols-4 gap-4">
            {[
              ['Total incidents', stats.total, `${stats.last30} in the last 30 days`], ['Accidents', stats.accidents, 'Road accidents'], ['Damage reports', stats.damage, 'Vehicle and property'], ['Driver violations', stats.violations, 'Safety rule breaches'],
              ['Open investigations', stats.open, 'Not yet resolved'], ['Resolved or closed', stats.resolved, `${Math.round((stats.resolved / Math.max(1, stats.total)) * 100)}% of all`], ['High and critical open', stats.critical, 'Need attention now'], ['Recorded cost', fmt.money(stats.cost), 'Work orders counted once'],
            ].map(([l, v, s]) => (
              <div key={String(l)} className="rq-card rounded-xl p-4"><p className="text-[11px] text-slate-500 dark:text-slate-400">{l}</p><p className={`text-2xl font-semibold mt-1 ${l === 'High and critical open' && Number(v) > 0 ? 'text-rose-500' : 'text-slate-900 dark:text-white'}`}>{v}</p><p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{s}</p></div>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-5">
            <div className="rq-card rounded-xl p-5 col-span-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">Incident trend by severity (6 months)</h3>
              <StackedBars data={byMonth} labelKey="label" series={SEVERITIES.map((s) => ({ key: s, label: s, color: SEVERITY_COLOR[s] }))} format={(n) => String(n)} />
            </div>
            <div className="rq-card rounded-xl p-5">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">Safety alerts</h3>
              <ul className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                {inc.filter((i) => isOpen(i) && (i.severity === 'Critical' || i.severity === 'High')).slice(0, 6).map((i) => (
                  <li key={i.id}><button type="button" onClick={() => setOpenId(i.id)} className="w-full text-left flex items-start gap-2"><ShieldAlert className="w-4 h-4 mt-0.5 text-rose-500 shrink-0" /><span className="text-xs"><span className="font-semibold text-slate-900 dark:text-white">{i.id} · {i.category}</span><span className="block text-slate-500">{i.vehicleId} · {i.status}</span></span></button></li>
                ))}
                {stats.critical === 0 && <li className="text-xs text-slate-500">No open high or critical incidents.</li>}
              </ul>
              <p className="text-[11px] text-slate-500 mt-3 border-t border-slate-200 dark:border-slate-700/60 pt-2">{events.length} simulated telematics events in the last 3 days (see Live Tracking).</p>
            </div>
          </div>
        </div>
      )}

      {sub === 'incidents' && (
        <div className="space-y-4">
          <div className="rq-card rounded-xl p-4 flex flex-wrap items-center gap-3">
            <input className={`${inputCls} !w-64`} placeholder="Search incidents" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search incidents" />
            <select className={`${selectCls} !w-44`} value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category filter"><option value="All">All categories</option>{INCIDENT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
            <select className={`${selectCls} !w-36`} value={sev} onChange={(e) => setSev(e.target.value)} aria-label="Severity filter"><option value="All">All severities</option>{SEVERITIES.map((c) => <option key={c}>{c}</option>)}</select>
            <select className={`${selectCls} !w-40`} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status filter"><option value="All">All statuses</option><option>Open</option>{STATUSES.map((c) => <option key={c}>{c}</option>)}</select>
            <select className={`${selectCls} !w-44`} value={driverId} onChange={(e) => setDriverId(e.target.value)} aria-label="Driver filter"><option value="All">All drivers</option>{state.drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
            <select className={`${selectCls} !w-36`} value={vehicleId} onChange={(e) => setVehicleId(e.target.value)} aria-label="Vehicle filter"><option value="All">All vehicles</option>{state.vehicles.map((v) => <option key={v.id}>{v.id}</option>)}</select>
          </div>
          <div className="rq-card rounded-xl overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-slate-100 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-left"><tr>{['Incident', 'Category', 'When', 'Vehicle', 'Driver', 'Severity', 'Status', 'Cost'].map((h) => <th key={h} className="px-4 py-2.5 font-medium">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-700/60">
                {list.map((i) => (
                  <tr key={i.id} className="hover:bg-slate-100/70 dark:hover:bg-slate-800/40 cursor-pointer" onClick={() => setOpenId(i.id)}>
                    <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-white">{i.id}</td>
                    <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">{i.category}</td>
                    <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300 whitespace-nowrap">{formatDateTime(i.occurredAt)}</td>
                    <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">{i.vehicleId ?? '—'}</td>
                    <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">{state.drivers.find((d) => d.id === i.driverId)?.name ?? '—'}</td>
                    <td className="px-4 py-2.5"><SeverityPill s={i.severity} /></td>
                    <td className="px-4 py-2.5"><IncidentStatusPill s={i.status} /></td>
                    <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">{incidentCostUsd(i, orderCost) ? fmt.money(incidentCostUsd(i, orderCost)) : '—'}</td>
                  </tr>
                ))}
                {list.length === 0 && <tr><td colSpan={8} className="px-4 py-10 text-center text-slate-500">No incidents match these filters.</td></tr>}
              </tbody>
            </table>
            <div className="px-4 py-2 text-[11px] text-slate-500 border-t border-slate-200 dark:border-slate-700/60">{list.length} of {inc.length} incidents · filter by driver or vehicle to see their accident history</div>
          </div>
        </div>
      )}

      {sub === 'drivers' && (
        <div className="rq-card rounded-xl overflow-hidden">
          <table className="w-full text-xs">
            <thead className="bg-slate-100 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-left"><tr>{['Driver', 'Safety score', 'Incidents (90 d)', 'Accidents', 'Violations', 'Overspeeding*', 'Harsh braking*', 'Training recommended'].map((h) => <th key={h} className="px-4 py-2.5 font-medium">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700/60">
              {driverRows.map(({ d, p }) => (
                <tr key={d.id} className="hover:bg-slate-100/70 dark:hover:bg-slate-800/40 cursor-pointer" onClick={() => onOpenDriver?.(d.id)}>
                  <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-white">{d.name}<span className="block text-[11px] text-slate-500 font-normal">{d.id}</span></td>
                  <td className="px-4 py-2.5"><span className={`font-mono font-semibold ${p.score < 75 ? 'text-rose-500' : p.score < 88 ? 'text-amber-500' : 'text-emerald-500'}`}>{p.score}</span><span className="text-[11px] text-slate-500"> (base {p.baseline}, −{p.penalty})</span></td>
                  <td className="px-4 py-2.5">{p.incidents.filter((i) => Date.now() - new Date(i.occurredAt).getTime() <= 90 * 86_400_000).length}</td>
                  <td className="px-4 py-2.5">{p.accidents}</td><td className="px-4 py-2.5">{p.violations}</td><td className="px-4 py-2.5">{p.overspeed}</td><td className="px-4 py-2.5">{p.harsh}</td>
                  <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300 max-w-56 truncate">{p.recommendations[0]?.title ?? 'None'}{p.recommendations.length > 1 ? ` +${p.recommendations.length - 1}` : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="px-4 py-2 text-[11px] text-slate-500 border-t border-slate-200 dark:border-slate-700/60">* Overspeeding and harsh-braking counts are simulated telematics for the last 3 days, not data from a real device. The score is the seeded baseline minus incident penalties.</p>
        </div>
      )}

      {sub === 'analytics' && (
        <div className="grid grid-cols-2 gap-5">
          <div className="rq-card rounded-xl p-5"><h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">Incidents by category</h3>
            <div className="flex items-center gap-6"><DonutChart size={150} centerLabel="incidents" centerValue={String(inc.length)} slices={INCIDENT_CATEGORIES.map((c, i) => ({ label: c, value: inc.filter((x) => x.category === c).length, color: CAT_COLORS[i] }))} />
              <ul className="space-y-1.5 text-xs">{INCIDENT_CATEGORIES.map((c, i) => <li key={c} className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: CAT_COLORS[i] }} /><span className="text-slate-600 dark:text-slate-300">{c}</span><span className="ml-auto pl-3 font-mono text-slate-900 dark:text-white">{inc.filter((x) => x.category === c).length}</span></li>)}</ul></div></div>
          <div className="rq-card rounded-xl p-5"><h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">Incidents by severity</h3>
            <div className="space-y-3">{SEVERITIES.map((s) => <HBar key={s} label={s} value={inc.filter((x) => x.severity === s).length} max={Math.max(1, ...SEVERITIES.map((z) => inc.filter((x) => x.severity === z).length))} color={SEVERITY_COLOR[s]} right={String(inc.filter((x) => x.severity === s).length)} />)}</div></div>
          <div className="rq-card rounded-xl p-5"><h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">Incidents by driver (top 6)</h3>
            <div className="space-y-3">{counts((i) => i.driverId).slice(0, 6).map(([id, n], _i, a) => <HBar key={id} label={state.drivers.find((d) => d.id === id)?.name ?? id} value={n} max={a[0][1]} color="#3B82F6" right={String(n)} />)}</div></div>
          <div className="rq-card rounded-xl p-5"><h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">Incidents by vehicle (top 6)</h3>
            <div className="space-y-3">{counts((i) => i.vehicleId).slice(0, 6).map(([id, n], _i, a) => <HBar key={id} label={id} value={n} max={a[0][1]} color="#8B5CF6" right={String(n)} />)}</div></div>
          <div className="rq-card rounded-xl p-5 col-span-2"><h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">Resolved versus unresolved</h3>
            <div className="flex items-center gap-10"><DonutChart size={130} centerLabel="resolved" centerValue={`${Math.round((stats.resolved / Math.max(1, stats.total)) * 100)}%`} slices={[{ label: 'Resolved or closed', value: stats.resolved, color: '#10B981' }, { label: 'Unresolved', value: stats.open, color: '#F59E0B' }]} />
              <div className="text-xs space-y-1.5"><p className="text-slate-600 dark:text-slate-300"><span className="inline-block w-2.5 h-2.5 rounded-sm bg-emerald-500 mr-2" />Resolved or closed: <b>{stats.resolved}</b></p><p className="text-slate-600 dark:text-slate-300"><span className="inline-block w-2.5 h-2.5 rounded-sm bg-amber-500 mr-2" />Unresolved: <b>{stats.open}</b></p></div></div></div>
        </div>
      )}

      {report && <IncidentFormDialog onClose={() => setReport(false)} onCreated={(id) => { setSub('incidents'); setOpenId(id); }} />}
      {openId && !report && <IncidentDetailDialog incidentId={openId} onClose={() => setOpenId(null)} onOpenVehicle={(id) => { setOpenId(null); onOpenVehicle?.(id); }} onOpenDriver={(id) => { setOpenId(null); onOpenDriver?.(id); }} />}
    </div>
  );
};
