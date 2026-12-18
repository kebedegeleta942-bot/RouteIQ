import React, { useMemo, useState } from 'react';
import { ClipboardList, History, LayoutGrid, Radio } from 'lucide-react';
import { useFleet } from '../../store/fleetStore';
import { ModuleHeader } from '../ui/ModuleHeader';
import { dispatchKpis } from '../../lib/dispatch';
import { PlanningBoard } from './dispatch/PlanningBoard';
import { ActiveTripsTab, AllDispatchesTab, HistoryTab } from './dispatch/DispatchTabs';
import { DispatchDetailDialog } from './dispatch/DispatchDetailDialog';

type Tab = 'planning' | 'dispatches' | 'active' | 'history';

export const DispatchManagementView: React.FC<{ searchQuery: string; onJumpToRoute: (routeId: string) => void }> = ({ searchQuery, onJumpToRoute }) => {
  const { state } = useFleet();
  const [tab, setTab] = useState<Tab>('planning');
  const [openId, setOpenId] = useState<string | null>(null);
  const k = useMemo(() => dispatchKpis(state.dispatches, state.vehicles, state.drivers, state.leaves), [state.dispatches, state.vehicles, state.drivers, state.leaves]);
  const tabs: Array<{ id: Tab; label: string; icon: React.ElementType; badge?: number }> = [
    { id: 'planning', label: 'Planning Board', icon: LayoutGrid },
    { id: 'dispatches', label: 'Dispatches', icon: ClipboardList, badge: k.awaitingApproval },
    { id: 'active', label: 'Active Trips', icon: Radio, badge: k.active + k.delayed },
    { id: 'history', label: 'History', icon: History },
  ];
  const kpis: Array<[string, string | number, string?]> = [
    ['Total dispatches', k.total], ['Pending', k.pending], ['Awaiting approval', k.awaitingApproval, k.awaitingApproval ? 'text-amber-500' : ''], ['Active trips', k.active],
    ['Delayed', k.delayed, k.delayed ? 'text-rose-500' : ''], ['Completed', k.completed], ['Available vehicles', k.availableVehicles], ['Available drivers', k.availableDrivers],
  ];
  return (
    <div className="space-y-6 rq-fade-in">
      <ModuleHeader eyebrow="Dispatch management" title="Plan, approve and run every trip" description="Match unassigned deliveries to available vehicles and drivers, approve high-priority trips, follow them on the road, reassign when plans change and print the trip manifest. Trip progress and distances are simulated; no live telematics is connected."
        image="/src/assets/images/home_cta_highway_1796933713717.jpg" stats={[['Active', k.active], ['Pending', k.pending], ['Vehicles free', k.availableVehicles], ['Drivers free', k.availableDrivers]].map(([label, value]) => ({ label: String(label), value: String(value) }))} />
      <div className="grid grid-cols-4 gap-3">
        {kpis.map(([l, v, tone]) => <div key={l} className="rq-card rounded-xl px-3.5 py-3"><p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{l}</p><p className={`text-xl font-semibold mt-0.5 ${tone || 'text-slate-900 dark:text-white'}`}>{v}</p></div>)}
      </div>
      <div className="rq-card rounded-xl p-1.5 flex items-center gap-1 overflow-x-auto" role="tablist" aria-label="Dispatch management sections">
        {tabs.map((t) => { const Icon = t.icon; const active = tab === t.id; return (
          <button key={t.id} role="tab" aria-selected={active} type="button" onClick={() => setTab(t.id)} className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${active ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'}`}>
            <Icon className="w-3.5 h-3.5" /><span>{t.label}</span>{!!t.badge && <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${active ? 'bg-white/20 text-white' : 'bg-rose-500/20 text-rose-500'}`}>{t.badge}</span>}
          </button>); })}
      </div>
      {tab === 'planning' && <PlanningBoard search={searchQuery} onCreated={setOpenId} onOpen={setOpenId} />}
      {tab === 'dispatches' && <AllDispatchesTab search={searchQuery} onOpen={setOpenId} onNew={() => setTab('planning')} />}
      {tab === 'active' && <ActiveTripsTab search={searchQuery} onOpen={setOpenId} />}
      {tab === 'history' && <HistoryTab search={searchQuery} onOpen={setOpenId} />}
      {openId && <DispatchDetailDialog dispatchId={openId} onClose={() => setOpenId(null)} onJumpToRoute={onJumpToRoute} />}
    </div>
  );
};
