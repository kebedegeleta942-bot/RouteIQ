import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, CalendarDays, FileText, GraduationCap, ShieldAlert, Users } from 'lucide-react';
import { useFleet } from '../../store/fleetStore';
import { ModuleHeader } from '../ui/ModuleHeader';
import { driverAvailability, isOpen } from '../../lib/safety';
import { buildSafetyEvents, buildTelemetry } from '../../lib/telemetry';
import { driverPerf } from './drivers/perf';
import { PerformanceTab, RosterTab, ScheduleTab, TrainingTab } from './drivers/DriverTabs';
import { DocumentCenterTab } from './documents/DocumentCenterTab';
import { SafetyHub } from './safety/SafetyHub';

type DriverTab = 'drivers' | 'performance' | 'schedule' | 'training' | 'documents' | 'safety';

export const DriverManagementView: React.FC<{ searchQuery: string; onOpenVehicle?: (id: string) => void }> = ({ searchQuery, onOpenVehicle }) => {
  const { state } = useFleet();
  const [tab, setTab] = useState<DriverTab>('drivers');
  const [selectedId, setSelectedId] = useState(state.drivers[0]?.id ?? '');
  const open = (id: string) => { setSelectedId(id); setTab('drivers'); };
  useEffect(() => { if (!state.drivers.some((d) => d.id === selectedId) && state.drivers[0]) setSelectedId(state.drivers[0].id); }, [state.drivers, selectedId]);

  const k = useMemo(() => {
    const av = state.drivers.map((d) => driverAvailability(d, state.leaves));
    const events = buildSafetyEvents(state, buildTelemetry(state));
    const scores = state.drivers.map((d) => driverPerf(state, d, events).score);
    return {
      total: state.drivers.length, active: state.drivers.filter((d) => (d.employment ?? 'Active') === 'Active').length, available: av.filter((a) => a === 'Available').length, onTrip: av.filter((a) => a === 'On trip').length,
      leave: av.filter((a) => a === 'On leave').length, inactive: av.filter((a) => a === 'Inactive').length, avg: scores.length ? scores.reduce((s, x) => s + x, 0) / scores.length : 0,
      alerts: state.incidents.filter((i) => isOpen(i) && (i.severity === 'High' || i.severity === 'Critical')).length,
    };
  }, [state]);

  const tabs: Array<{ id: DriverTab; label: string; icon: React.ElementType; badge?: number }> = [
    { id: 'drivers', label: 'Drivers', icon: Users }, { id: 'performance', label: 'Performance', icon: BarChart3 }, { id: 'schedule', label: 'Schedule & Availability', icon: CalendarDays },
    { id: 'training', label: 'Training', icon: GraduationCap }, { id: 'documents', label: 'Documents', icon: FileText },
    { id: 'safety', label: 'Safety & Incidents', icon: ShieldAlert, badge: k.alerts },
  ];
  const kpis: Array<[string, string | number]> = [['Total drivers', k.total], ['Active', k.active], ['Available', k.available], ['On trips', k.onTrip], ['On leave', k.leave], ['Inactive', k.inactive], ['Avg performance', k.avg.toFixed(1)], ['Safety alerts', k.alerts]];

  return (
    <div className="space-y-6 rq-fade-in">
      <ModuleHeader eyebrow="Driver management" title="Drivers, performance and safety" description="Profiles, licenses and training, scheduling, performance and the safety and incident workflow. Telematics-style figures such as overspeeding are simulated, not from real devices."
        image="/src/assets/images/home_hero_fleet_1796933711127.jpg" stats={kpis.slice(0, 4).map(([label, value]) => ({ label, value: String(value) }))} />
      <div className="grid grid-cols-8 gap-3">
        {kpis.map(([l, v]) => <div key={l} className="rq-card rounded-xl px-3.5 py-3"><p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{l}</p><p className={`text-xl font-semibold mt-0.5 ${l === 'Safety alerts' && Number(v) > 0 ? 'text-rose-500' : 'text-slate-900 dark:text-white'}`}>{v}</p></div>)}
      </div>
      <div className="rq-card rounded-xl p-1.5 flex items-center gap-1 overflow-x-auto" role="tablist" aria-label="Driver management sections">
        {tabs.map((t) => { const Icon = t.icon; const active = tab === t.id; return (
          <button key={t.id} role="tab" aria-selected={active} type="button" onClick={() => setTab(t.id)} className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${active ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'}`}>
            <Icon className="w-3.5 h-3.5" /><span>{t.label}</span>{!!t.badge && <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${active ? 'bg-white/20 text-white' : 'bg-rose-500/20 text-rose-500'}`}>{t.badge}</span>}
          </button>); })}
      </div>
      {tab === 'drivers' && <RosterTab search={searchQuery} selectedId={selectedId} onSelect={setSelectedId} onOpenVehicle={onOpenVehicle} />}
      {tab === 'performance' && <PerformanceTab onSelect={open} />}
      {tab === 'schedule' && <ScheduleTab onSelect={open} />}
      {tab === 'training' && <TrainingTab onSelect={open} />}
      {tab === 'documents' && <DocumentCenterTab search={searchQuery} initialKind="Driver" />}
      {tab === 'safety' && <SafetyHub onOpenVehicle={onOpenVehicle} onOpenDriver={open} />}
    </div>
  );
};
