import React, { useState } from 'react';
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Bell, CalendarClock, CheckCircle2, ChevronRight, FileWarning, Fuel, Minus, Pause, Play, Route as RouteIcon, ShieldAlert, Wrench, XCircle, FastForward, Clock3, Zap } from 'lucide-react';
import { useFleet } from '../../../store/fleetStore';
import { formatDateTime } from '../../../lib/format';
import { DonutChart, HBar, Sparkline, StackedBars } from '../../charts/charts';
import type { AlertGroup, Kpi } from '../../../store/selectors';
import { buildOperationalAlerts, costTrend, fleetHealth, liveOperations, todaysSchedule } from '../../../store/selectors';
import type { HealthTier } from '../../../store/rules';
import type { Dispatch, NavSection, TimeframeOption } from '../../../types/routeiq';
import { Modal } from '../../ui/Modal';
import { Field, GhostButton, PrimaryButton, inputCls } from '../../ui/Field';
import { useToast } from '../../ui/Toast';

const ACCENT: Record<Kpi['accent'], string> = {
  blue: '#3B82F6', cyan: '#06B6D4', purple: '#8B5CF6', emerald: '#10B981', amber: '#F59E0B', rose: '#EF4444',
};

/* ---------------------------- KPI cards ---------------------------- */
export const KpiCard: React.FC<{ kpi: Kpi; onNavigate: (s: NavSection) => void }> = ({ kpi, onNavigate }) => {
  const { fmt } = useFleet();
  const color = ACCENT[kpi.accent];
  const value = kpi.format === 'money' ? fmt.money(kpi.value, { compact: true }) : kpi.format === 'percent' ? `${kpi.value}%` : kpi.value.toLocaleString();
  const ch = kpi.changePct;
  const Arrow = ch === null || Math.abs(ch) < 0.05 ? Minus : ch > 0 ? ArrowUpRight : ArrowDownRight;
  const toneCls = kpi.tone === 'good' ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10' : kpi.tone === 'bad' ? 'text-rose-600 dark:text-rose-400 bg-rose-500/10' : 'text-slate-500 dark:text-slate-400 bg-slate-500/10';
  const prev = kpi.previous === null ? null : kpi.format === 'money' ? fmt.money(kpi.previous, { compact: true }) : kpi.format === 'percent' ? `${kpi.previous}%` : kpi.previous.toLocaleString();
  return (
    <button type="button" onClick={() => onNavigate(kpi.href)} className="group text-left rq-card rounded-xl p-4 relative overflow-hidden transition-all hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-blue-500" aria-label={`${kpi.label}: ${value}. Open ${kpi.href}`}>
      <span className="absolute left-0 top-0 h-full w-[3px]" style={{ background: color }} />
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 leading-tight">{kpi.label}</span>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
      </div>
      <div className="flex items-end justify-between mt-2">
        <span className="font-mono tabular-nums text-[26px] leading-none font-bold text-slate-900 dark:text-white">{value}</span>
        <span className={`inline-flex items-center gap-0.5 text-[11px] font-semibold px-1.5 py-0.5 rounded-md ${toneCls}`} title={prev ? `Previous period: ${prev}` : 'No comparison available'}>
          <Arrow className="w-3 h-3" />
          {ch === null ? 'n/a' : `${Math.abs(ch).toFixed(1)}%`}
        </span>
      </div>
      <div className="mt-2"><Sparkline values={kpi.series} color={color} /></div>
      <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-1 truncate">{kpi.hint}{prev ? ` · prev ${prev}` : ''}</p>
    </button>
  );
};

/* ---------------------------- Fleet health ---------------------------- */
const TIER_COLOR: Record<HealthTier, string> = { Excellent: '#10B981', Good: '#3B82F6', 'Requires inspection': '#F59E0B', 'Under maintenance': '#8B5CF6', Critical: '#EF4444' };

export const FleetHealthPanel: React.FC<{ onNavigate: (s: NavSection) => void }> = ({ onNavigate }) => {
  const { state } = useFleet();
  const { order, counts, byTier } = fleetHealth(state.vehicles);
  const [tier, setTier] = useState<HealthTier | null>(null);
  const shown = tier ? byTier[tier] : byTier.Critical.length ? byTier.Critical : byTier['Requires inspection'];
  const shownLabel = tier ?? (byTier.Critical.length ? 'Critical' : 'Requires inspection');
  return (
    <section className="rq-card rounded-xl p-5 h-full">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">Fleet health</h3>
        <button type="button" onClick={() => onNavigate('vehicles')} className="text-xs text-blue-600 dark:text-cyan-400 hover:underline">Vehicle registry</button>
      </div>
      <div className="flex items-center gap-5">
        <DonutChart size={160} slices={order.map((t) => ({ label: t, value: counts[t], color: TIER_COLOR[t] }))} centerLabel="vehicles" centerValue={String(state.vehicles.length)} onSliceClick={(l) => setTier(l as HealthTier)} />
        <ul className="flex-1 space-y-1.5">
          {order.map((t) => (
            <li key={t}>
              <button type="button" onClick={() => setTier(t === tier ? null : t)} className={`w-full flex items-center justify-between rounded-md px-2 py-1 text-xs transition-colors ${tier === t ? 'bg-slate-200/70 dark:bg-slate-700/50' : 'hover:bg-slate-100 dark:hover:bg-slate-800/60'}`}>
                <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: TIER_COLOR[t] }} />{t}</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">{counts[t]}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-700/70">
        <p className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">{shownLabel} · {shown.length}</p>
        <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
          {shown.slice(0, 8).map((v) => (
            <div key={v.id} className="flex items-center justify-between text-xs">
              <span className="text-slate-800 dark:text-slate-200"><span className="font-mono font-semibold">{v.id}</span> · {v.manufacturer} {v.makeModel}</span>
              <span className="text-slate-500 dark:text-slate-400">{v.status}</span>
            </div>
          ))}
          {shown.length === 0 && <p className="text-xs text-slate-500">No vehicles in this tier.</p>}
        </div>
        <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-2">Tiers come from manually recorded component conditions and work orders — not live diagnostics.</p>
      </div>
    </section>
  );
};

/* ---------------------------- Live operations ---------------------------- */
export const LiveOpsStrip: React.FC<{ onNavigate: (s: NavSection) => void }> = ({ onNavigate }) => {
  const { state } = useFleet();
  const ops = liveOperations(state);
  const items: Array<{ label: string; value: number; section: NavSection; color: string }> = [
    { label: 'Active trips', value: ops.activeTrips, section: 'dispatch', color: '#3B82F6' },
    { label: 'Vehicles moving', value: ops.moving, section: 'live-tracking', color: '#06B6D4' },
    { label: 'Idle vehicles', value: ops.idle, section: 'vehicles', color: '#94A3B8' },
    { label: 'Delayed deliveries', value: ops.delayedDeliveries, section: 'deliveries', color: '#F59E0B' },
    { label: 'Nearing destination', value: ops.approaching.length, section: 'live-tracking', color: '#10B981' },
    { label: 'Drivers on duty', value: ops.driversOnDuty, section: 'drivers', color: '#8B5CF6' },
  ];
  return (
    <div className="grid grid-cols-6 gap-3">
      {items.map((i) => (
        <button key={i.label} type="button" onClick={() => onNavigate(i.section)} className="rq-card-elevated rounded-lg px-3 py-2.5 text-left hover:border-blue-500/50 transition-colors">
          <div className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full" style={{ background: i.color }} /><span className="text-[11px] text-slate-600 dark:text-slate-300">{i.label}</span></div>
          <p className="font-mono tabular-nums text-xl font-bold text-slate-900 dark:text-white mt-0.5">{i.value}</p>
        </button>
      ))}
    </div>
  );
};

/* ---------------------------- Financial snapshot ---------------------------- */
export const FinancialPanel: React.FC<{ timeframe: TimeframeOption; costPerKmUsd: number; totals: { fuel: number; electricity: number; maintenance: number; total: number } }> = ({ timeframe, costPerKmUsd, totals }) => {
  const { state, fmt } = useFleet();
  const data = costTrend(state, timeframe).map((d) => ({ ...d, fuel: fmt.convertMoney(d.fuel), electricity: fmt.convertMoney(d.electricity), maintenance: fmt.convertMoney(d.maintenance) }));
  const max = Math.max(totals.fuel, totals.electricity, totals.maintenance, 1);
  return (
    <section className="rq-card rounded-xl p-5 h-full">
      <div className="flex items-center justify-between mb-1">
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">Financial snapshot</h3>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">{timeframe === 'Today' ? 'Last 24 hours' : `Last ${timeframe.toLowerCase()}`}</span>
      </div>
      <div className="flex items-end gap-6 mb-4">
        <div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Total operating cost</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">{fmt.money(totals.total)}</p>
        </div>
        <div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Average cost per {fmt.distanceUnit === 'kilometers' ? 'km' : 'mile'}</p>
          <p className="font-mono tabular-nums text-lg font-semibold text-cyan-600 dark:text-cyan-400">{costPerKmUsd > 0 ? fmt.costPerKm(costPerKmUsd) : 'n/a'}</p>
        </div>
      </div>
      <div className="space-y-2.5 mb-4">
        <HBar label="Fuel" value={totals.fuel} max={max} color="#F59E0B" right={fmt.money(totals.fuel)} />
        <HBar label="Electricity & charging" value={totals.electricity} max={max} color="#06B6D4" right={fmt.money(totals.electricity)} />
        <HBar label="Maintenance" value={totals.maintenance} max={max} color="#8B5CF6" right={fmt.money(totals.maintenance)} />
      </div>
      <StackedBars data={data} labelKey="label" format={(n) => `${fmt.moneySymbol}${Math.round(n).toLocaleString()}`} series={[{ key: 'fuel', label: 'Fuel', color: '#F59E0B' }, { key: 'electricity', label: 'Electricity', color: '#06B6D4' }, { key: 'maintenance', label: 'Maintenance', color: '#8B5CF6' }]} height={150} />
      <div className="flex items-center gap-4 mt-1 text-[11px] text-slate-500 dark:text-slate-400">
        {[['Fuel', '#F59E0B'], ['Electricity', '#06B6D4'], ['Maintenance', '#8B5CF6']].map(([l, c]) => <span key={l} className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-sm" style={{ background: c }} />{l}</span>)}
      </div>
    </section>
  );
};

/* ---------------------------- Alerts & activity ---------------------------- */
const TABS: Array<{ key: AlertGroup | 'activity'; label: string; icon: React.ElementType }> = [
  { key: 'critical', label: 'Critical', icon: AlertTriangle },
  { key: 'maintenance', label: 'Maintenance', icon: Wrench },
  { key: 'documents', label: 'Documents', icon: FileWarning },
  { key: 'safety', label: 'Safety', icon: ShieldAlert },
  { key: 'deviation', label: 'Deviations', icon: RouteIcon },
  { key: 'energy', label: 'Fuel & battery', icon: Fuel },
  { key: 'activity', label: 'Activity', icon: Bell },
];
const SEV_CLS = { critical: 'bg-rose-500', warning: 'bg-amber-500', info: 'bg-blue-500' } as const;

export const AlertsPanel: React.FC<{ onNavigate: (s: NavSection) => void }> = ({ onNavigate }) => {
  const { state } = useFleet();
  const alerts = React.useMemo(() => buildOperationalAlerts(state), [state]);
  const [tab, setTab] = useState<AlertGroup | 'activity'>('critical');
  const count = (g: AlertGroup) => alerts.filter((a) => a.group === g).length;
  const list = tab === 'activity' ? [] : alerts.filter((a) => a.group === tab);
  const unread = state.notifications.filter((n) => !n.read);
  return (
    <section className="rq-card rounded-xl p-5 h-full flex flex-col">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">Alerts &amp; activity</h3>
        <button type="button" onClick={() => onNavigate('notifications')} className="text-xs text-blue-600 dark:text-cyan-400 hover:underline">{unread.length} unread notifications</button>
      </div>
      <div className="flex flex-wrap gap-1.5 mb-3" role="tablist">
        {TABS.map((t) => {
          const n = t.key === 'activity' ? state.activities.length : count(t.key);
          const Icon = t.icon;
          return (
            <button key={t.key} role="tab" aria-selected={tab === t.key} type="button" onClick={() => setTab(t.key)} className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-full border transition-colors ${tab === t.key ? 'bg-blue-600 border-blue-600 text-white' : 'rq-card-elevated text-slate-600 dark:text-slate-300 hover:border-blue-500/40'}`}>
              <Icon className="w-3 h-3" />{t.label}<span className="font-mono opacity-80">{n}</span>
            </button>
          );
        })}
      </div>
      <div className="flex-1 overflow-y-auto max-h-[330px] pr-1 space-y-1.5">
        {tab === 'activity'
          ? state.activities.slice(0, 20).map((a) => (
              <div key={a.id} className="rq-card-elevated rounded-lg px-3 py-2">
                <div className="flex items-center justify-between"><p className="text-xs font-semibold text-slate-900 dark:text-white">{a.title}</p><span className="text-[10.5px] font-mono text-slate-500">{a.category}</span></div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{a.detail}</p>
                <p className="text-[10.5px] text-slate-400 mt-0.5">{formatDateTime(a.timestamp)}</p>
              </div>
            ))
          : list.slice(0, 30).map((a) => (
              <button key={a.id} type="button" onClick={() => onNavigate(a.section)} className="w-full text-left rq-card-elevated rounded-lg px-3 py-2 flex items-start gap-2.5 hover:border-blue-500/40 transition-colors">
                <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${SEV_CLS[a.severity]}`} />
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-slate-900 dark:text-white truncate">{a.title}</span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">{a.detail}</span>
                </span>
                {a.meta && <span className="text-[10.5px] font-mono text-slate-500 shrink-0">{a.meta}</span>}
              </button>
            ))}
        {tab !== 'activity' && list.length === 0 && (
          <div className="py-8 text-center"><CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto mb-2" /><p className="text-xs text-slate-500 dark:text-slate-400">Nothing needs attention in this category.</p></div>
        )}
      </div>
    </section>
  );
};

/* ---------------------------- Today's schedule ---------------------------- */
const STATUS_CLS: Record<Dispatch['status'], string> = {
  Pending: 'bg-slate-500/15 text-slate-600 dark:text-slate-300',
  Approved: 'bg-blue-500/15 text-blue-600 dark:text-blue-300',
  'In Progress': 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300',
  Paused: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  Delayed: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
  Completed: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  Cancelled: 'bg-slate-500/15 text-slate-500',
};

export const SchedulePanel: React.FC<{ onSelectRoute: (id: string) => void; selectedRouteId: string | null }> = ({ onSelectRoute, selectedRouteId }) => {
  const { state, actions } = useFleet();
  const toast = useToast();
  const [dialog, setDialog] = useState<{ kind: 'delay' | 'cancel'; dispatch: Dispatch } | null>(null);
  const [reason, setReason] = useState('');
  const [showAll, setShowAll] = useState(false);
  // Dispatches awaiting a decision come first, then active trips, each in departure order.
  const rows = React.useMemo(() => {
    const rank = (d: Dispatch) => (d.status === 'Pending' ? 0 : d.status === 'Approved' ? 1 : 2);
    return todaysSchedule(state).sort((a, b) => rank(a) - rank(b) || a.scheduledDeparture.localeCompare(b.scheduledDeparture));
  }, [state]);
  const hub = (id: string) => state.hubs.find((h) => h.id === id)?.city ?? id;
  const driver = (id: string) => state.drivers.find((d) => d.id === id)?.name ?? id;

  const run = (r: ReturnType<typeof actions.approveDispatch>, ok: string) => (r.ok ? toast('success', ok) : toast('error', r.error));
  const btn = 'inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md rq-card-elevated hover:border-blue-500/50 text-slate-700 dark:text-slate-200 transition-colors';

  return (
    <section className="rq-card rounded-xl p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2"><CalendarClock className="w-4 h-4 text-blue-500" /><h3 className="text-base font-semibold text-slate-900 dark:text-white">Today's schedule</h3></div>
        <span className="text-xs font-mono text-slate-500 dark:text-slate-400">{rows.length} dispatches · today &amp; tomorrow plus active trips</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <th className="pb-2 font-medium">Dispatch</th><th className="pb-2 font-medium">Route</th><th className="pb-2 font-medium">Vehicle · driver</th><th className="pb-2 font-medium">Departure</th><th className="pb-2 font-medium">Progress</th><th className="pb-2 font-medium">Status</th><th className="pb-2 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/60">
            {(showAll ? rows : rows.slice(0, 10)).map((d) => {
              const route = state.routes.find((r) => r.id === d.routeId);
              const active = route?.id === selectedRouteId;
              return (
                <tr key={d.id} className={`${active ? 'bg-blue-500/10' : 'hover:bg-slate-100/60 dark:hover:bg-slate-800/40'} transition-colors`}>
                  <td className="py-2 pr-2"><button type="button" onClick={() => route && onSelectRoute(route.id)} className="font-mono font-semibold text-slate-900 dark:text-white hover:underline">{d.reference}</button><span className="block text-[10.5px] text-slate-500">{d.priority} · {d.deliveryIds.length} deliver{d.deliveryIds.length === 1 ? 'y' : 'ies'}</span></td>
                  <td className="py-2 pr-2 text-slate-700 dark:text-slate-300">{hub(d.originHubId)} → {hub(d.destinationHubId)}<span className="block text-[10.5px] text-slate-500">{d.plannedDistanceKm.toFixed(0)} km planned</span></td>
                  <td className="py-2 pr-2 text-slate-700 dark:text-slate-300"><span className="font-mono">{d.vehicleId}</span><span className="block text-[10.5px] text-slate-500">{driver(d.driverId)}</span></td>
                  <td className="py-2 pr-2 font-mono tabular-nums text-slate-700 dark:text-slate-300">{formatDateTime(d.scheduledDeparture)}</td>
                  <td className="py-2 pr-2 w-28"><div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"><div className="h-full bg-blue-500 transition-all" style={{ width: `${route?.progressPct ?? 0}%` }} /></div><span className="font-mono text-[10.5px] text-slate-500">{route?.progressPct ?? 0}%</span></td>
                  <td className="py-2 pr-2"><span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${STATUS_CLS[d.status]}`}>{d.status}</span></td>
                  <td className="py-2">
                    <div className="flex items-center justify-end gap-1 flex-wrap">
                      {d.status === 'Pending' && <button className={btn} onClick={() => run(actions.approveDispatch(d.id), `${d.reference} approved.`)}><CheckCircle2 className="w-3 h-3" />Approve</button>}
                      {d.status === 'Approved' && <button className={btn} onClick={() => run(actions.startTrip(d.id), `${d.reference} started. It now shows in Live Tracking.`)}><Play className="w-3 h-3" />Start</button>}
                      {(d.status === 'In Progress' || d.status === 'Delayed') && (
                        <>
                          <button className={btn} onClick={() => run(actions.advanceTrip(d.id, Math.min(99, (route?.progressPct ?? 0) + 15)), `${d.reference} advanced (simulated progress).`)}><FastForward className="w-3 h-3" />+15%</button>
                          <button className={btn} onClick={() => run(actions.pauseTrip(d.id), `${d.reference} paused.`)}><Pause className="w-3 h-3" />Pause</button>
                          <button className={btn} onClick={() => { setReason(''); setDialog({ kind: 'delay', dispatch: d }); }}><Clock3 className="w-3 h-3" />Delay</button>
                          <button className={btn} onClick={() => run(actions.completeTrip(d.id), `${d.reference} completed. Deliveries, mileage and KPIs updated.`)}><Zap className="w-3 h-3" />Complete</button>
                        </>
                      )}
                      {d.status === 'Paused' && <button className={btn} onClick={() => run(actions.resumeTrip(d.id), `${d.reference} resumed.`)}><Play className="w-3 h-3" />Resume</button>}
                      {(d.status === 'Pending' || d.status === 'Approved') && <button className={`${btn} !text-rose-600 dark:!text-rose-400`} onClick={() => setDialog({ kind: 'cancel', dispatch: d })}><XCircle className="w-3 h-3" />Cancel</button>}
                    </div>
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && <tr><td colSpan={7} className="py-10 text-center text-slate-500 dark:text-slate-400">No dispatches scheduled. Use “Create dispatch” to plan one.</td></tr>}
          </tbody>
        </table>
      </div>

      {rows.length > 10 && (
        <button type="button" onClick={() => setShowAll((v) => !v)} className="mt-3 text-xs text-blue-600 dark:text-cyan-400 hover:underline">
          {showAll ? 'Show fewer' : `Show all ${rows.length} dispatches`}
        </button>
      )}

      {dialog?.kind === 'delay' && (
        <Modal width="md" title={`Record delay — ${dialog.dispatch.reference}`} onClose={() => setDialog(null)} footer={<><GhostButton onClick={() => setDialog(null)}>Cancel</GhostButton><PrimaryButton disabled={!reason.trim()} onClick={() => { run(actions.recordDelay(dialog.dispatch.id, reason.trim()), 'Delay recorded. Delivery statuses and alerts updated.'); setDialog(null); }}>Record delay</PrimaryButton></>}>
          <Field label="Reason for delay" required><input autoFocus className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Road closure near Awash, breakdown, customs…" /></Field>
        </Modal>
      )}
      {dialog?.kind === 'cancel' && (
        <Modal width="md" title={`Cancel ${dialog.dispatch.reference}?`} subtitle="Linked deliveries return to the unassigned list." onClose={() => setDialog(null)} footer={<><GhostButton onClick={() => setDialog(null)}>Keep dispatch</GhostButton><PrimaryButton className="!from-rose-600 !to-rose-500" onClick={() => { run(actions.cancelDispatch(dialog.dispatch.id), `${dialog.dispatch.reference} cancelled.`); setDialog(null); }}>Cancel dispatch</PrimaryButton></>}>
          <p className="text-sm text-slate-600 dark:text-slate-300">The vehicle and driver are released. This cannot be undone.</p>
        </Modal>
      )}
    </section>
  );
};
