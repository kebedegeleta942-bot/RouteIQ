import React, { useMemo, useState } from 'react';
import { Fuel, MapPinned, Package, RotateCcw, Send, Truck, UserPlus, Wrench } from 'lucide-react';
import { FreightRoute, NavSection, RouteStatus, TimeframeOption } from '../../types/routeiq';
import { DispatchTable } from '../DispatchTable';
import { RouteInspectorPanel } from '../RouteInspectorPanel';
import { RouteMapCanvas } from '../RouteMapCanvas';
import { useFleet } from '../../store/fleetStore';
import { TIMEFRAME_DAYS, computeKpis, costsInWindow, kmInWindow, liveOperations } from '../../store/selectors';
import { ModuleHeader } from '../ui/ModuleHeader';
import { Modal } from '../ui/Modal';
import { GhostButton, PrimaryButton } from '../ui/Field';
import { useToast } from '../ui/Toast';
import { AlertsPanel, FinancialPanel, FleetHealthPanel, KpiCard, LiveOpsStrip, SchedulePanel } from './overview/OverviewPanels';
import { QuickActionKey, QuickActionModal } from './overview/QuickActionForms';

interface CommandOverviewViewProps {
  /** Routes after the global region/search filter. */
  routes: FreightRoute[];
  timeframe: TimeframeOption;
  selectedRoute: FreightRoute | null;
  selectedHubId: string | null;
  onSelectRoute: (id: string) => void;
  onSelectHub: (id: string) => void;
  onUpdateRouteStatus: (id: string, status: RouteStatus) => void;
  onNavigate: (section: NavSection) => void;
}

const QUICK_ACTIONS: Array<{ key: QuickActionKey; label: string; icon: React.ElementType; color: string }> = [
  { key: 'vehicle', label: 'Register vehicle', icon: Truck, color: '#3B82F6' },
  { key: 'driver', label: 'Add driver', icon: UserPlus, color: '#8B5CF6' },
  { key: 'delivery', label: 'Create delivery', icon: Package, color: '#06B6D4' },
  { key: 'dispatch', label: 'Create dispatch', icon: Send, color: '#10B981' },
  { key: 'route', label: 'Plan route', icon: MapPinned, color: '#3B82F6' },
  { key: 'fuel', label: 'Record fuel purchase', icon: Fuel, color: '#F59E0B' },
  { key: 'maintenance', label: 'Create maintenance request', icon: Wrench, color: '#EF4444' },
];

export const CommandOverviewView: React.FC<CommandOverviewViewProps> = ({
  routes, timeframe, selectedRoute, selectedHubId, onSelectRoute, onSelectHub, onUpdateRouteStatus, onNavigate,
}) => {
  const { state, actions } = useFleet();
  const toast = useToast();
  const [quick, setQuick] = useState<QuickActionKey | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const kpis = useMemo(() => computeKpis(state, timeframe), [state, timeframe]);
  const financial = useMemo(() => {
    const now = Date.now();
    const w = { now, from: now - TIMEFRAME_DAYS[timeframe] * 86_400_000, to: now };
    const c = costsInWindow(state, w);
    const km = kmInWindow(state, w);
    return { totals: c, costPerKmUsd: km > 0 ? c.total / km : 0 };
  }, [state, timeframe]);

  const activeRoutes = useMemo(() => routes.filter((r) => r.status !== 'Completed'), [routes]);
  const ops = liveOperations(state);

  return (
    <div className="space-y-6 rq-fade-in">
      <ModuleHeader
        eyebrow="Command overview"
        title="Operational control center"
        description="One live picture of vehicles, drivers, deliveries, costs and alerts. Every number comes from the shared fleet state, so actions here update all modules."
        image="/src/assets/images/home_hero_fleet_1796933711127.jpg"
        stats={[
          { label: 'Vehicles', value: String(state.vehicles.length) },
          { label: 'Active trips', value: String(ops.activeTrips) },
          { label: 'In transit', value: String(ops.moving) },
          { label: 'Hubs', value: String(state.hubs.length) },
        ]}
      >
        <button type="button" onClick={() => setConfirmReset(true)} className="inline-flex items-center gap-1.5 text-[11px] font-medium px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/20 transition-colors">
          <RotateCcw className="w-3.5 h-3.5" />Reset demo data
        </button>
      </ModuleHeader>

      {/* F. Quick actions */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 mr-1">Quick actions</span>
        {QUICK_ACTIONS.map((a) => (
          <button key={a.key} type="button" onClick={() => setQuick(a.key)} className="inline-flex items-center gap-2 text-xs font-medium px-3 py-2 rounded-lg rq-card-elevated text-slate-800 dark:text-slate-100 hover:border-blue-500/60 hover:-translate-y-px transition-all">
            <a.icon className="w-3.5 h-3.5" style={{ color: a.color }} />{a.label}
          </button>
        ))}
      </div>

      {/* A. KPIs (two bands of seven) */}
      <section aria-label="Key performance indicators" className="space-y-3">
        <div className="grid grid-cols-7 gap-3">{kpis.slice(0, 7).map((k) => <KpiCard key={k.key} kpi={k} onNavigate={onNavigate} />)}</div>
        <div className="grid grid-cols-7 gap-3">{kpis.slice(7).map((k) => <KpiCard key={k.key} kpi={k} onNavigate={onNavigate} />)}</div>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">Comparison is against the previous {timeframe === 'Today' ? '24 hours' : timeframe.toLowerCase()}. Fleet-state history is a simulated baseline; costs and deliveries use recorded transactions.</p>
      </section>

      {/* C. Live operations */}
      <section className="space-y-3" aria-label="Live operations">
        <LiveOpsStrip onNavigate={onNavigate} />
        <div className="grid grid-cols-12 gap-6 items-stretch">
          <div className="col-span-9">
            <RouteMapCanvas hubs={state.hubs} routes={routes} selectedRouteId={selectedRoute?.id ?? null} onSelectRoute={onSelectRoute} selectedHubId={selectedHubId} onSelectHub={onSelectHub} heightClass="h-[520px]" />
          </div>
          <div className="col-span-3"><RouteInspectorPanel route={selectedRoute} onUpdateStatus={onUpdateRouteStatus} onFocusNetworkView={() => onNavigate('live-tracking')} /></div>
        </div>
      </section>

      {/* B + D */}
      <div className="grid grid-cols-12 gap-6 items-stretch">
        <div className="col-span-5"><FleetHealthPanel onNavigate={onNavigate} /></div>
        <div className="col-span-7"><FinancialPanel timeframe={timeframe} costPerKmUsd={financial.costPerKmUsd} totals={financial.totals} /></div>
      </div>

      {/* E. Alerts */}
      <AlertsPanel onNavigate={onNavigate} />

      {/* F. Schedule */}
      <SchedulePanel onSelectRoute={onSelectRoute} selectedRouteId={selectedRoute?.id ?? null} />

      <DispatchTable routes={activeRoutes} selectedRouteId={selectedRoute?.id ?? null} onSelectRoute={onSelectRoute} onUpdateStatus={onUpdateRouteStatus} compact />

      <QuickActionModal action={quick} onClose={() => setQuick(null)} />
      {confirmReset && (
        <Modal width="md" title="Reset demo data?" subtitle="Restores the original Ethiopian sample fleet." onClose={() => setConfirmReset(false)}
          footer={<><GhostButton onClick={() => setConfirmReset(false)}>Keep current data</GhostButton><PrimaryButton className="!from-rose-600 !to-rose-500" onClick={() => { actions.resetDemo(); setConfirmReset(false); toast('success', 'Demo data restored.'); }}>Reset</PrimaryButton></>}>
          <p className="text-sm text-slate-600 dark:text-slate-300">Everything you created or changed in this browser (vehicles, dispatches, fuel records…) will be replaced with the seeded sample data.</p>
        </Modal>
      )}
    </div>
  );
};
