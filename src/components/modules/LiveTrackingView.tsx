import React, { useEffect, useMemo, useState } from 'react';
import { Map as MapIcon, Route as RouteIcon, Shield, ShieldAlert, History } from 'lucide-react';
import { useFleet } from '../../store/fleetStore';
import { buildDeviations, buildSafetyEvents, buildTelemetry } from '../../lib/telemetry';
import { ModuleHeader } from '../ui/ModuleHeader';
import type { NavSection } from '../../types/routeiq';
import { DeviationTab } from './tracking/DeviationTab';
import { FleetTab } from './tracking/FleetTab';
import { GeofenceTab } from './tracking/GeofenceTab';
import { HistoryTab } from './tracking/HistoryTab';
import { SafetyTab } from './tracking/SafetyTab';

type TrackingTab = 'fleet' | 'history' | 'geofencing' | 'deviations' | 'safety';

interface LiveTrackingViewProps {
  /** Route chosen elsewhere in the app (e.g. from Command Overview); its vehicle gets selected. */
  focusRouteId: string | null;
  onNavigate: (section: NavSection) => void;
}

export const LiveTrackingView: React.FC<LiveTrackingViewProps> = ({ focusRouteId, onNavigate }) => {
  const { state } = useFleet();
  const [tab, setTab] = useState<TrackingTab>('fleet');
  const [tick, setTick] = useState(0);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);

  // Simulated telemetry refreshes every 30 s, matching the generator's time bucket.
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!focusRouteId) return;
    const r = state.routes.find((x) => x.id === focusRouteId);
    if (r) setSelectedVehicleId(r.vehicleId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRouteId]);

  const telemetry = useMemo(() => buildTelemetry(state), [state, tick]);
  const deviations = useMemo(() => buildDeviations(state).filter((d) => !state.ackedAlerts[`dev:${d.routeId}`]).length, [state]);
  const safetyOpen = useMemo(() => buildSafetyEvents(state, telemetry).filter((e) => e.severity === 'critical' && !state.ackedAlerts[e.id] && (e.type !== 'SOS (demo)' || state.sosDemos.some((s) => `sos:${s.id}` === e.id && s.status === 'Active'))).length, [state, telemetry]);

  const moving = telemetry.filter((t) => t.status === 'Moving').length;
  const tabs: Array<{ id: TrackingTab; label: string; icon: React.ElementType; badge?: number }> = [
    { id: 'fleet', label: 'Fleet Map', icon: MapIcon },
    { id: 'history', label: 'Trip History & Replay', icon: History },
    { id: 'geofencing', label: 'Geofencing', icon: Shield },
    { id: 'deviations', label: 'Route Deviations', icon: RouteIcon, badge: deviations },
    { id: 'safety', label: 'Safety Monitoring', icon: ShieldAlert, badge: safetyOpen },
  ];
  const props = { telemetry, selectedVehicleId, onSelectVehicle: setSelectedVehicleId, onNavigate };

  return (
    <div className="space-y-6 rq-fade-in">
      <ModuleHeader
        eyebrow="Live tracking · simulated"
        title="Fleet visibility center"
        description="Follow vehicles across Ethiopia, replay trips, manage geofences and watch deviations and safety events. Positions, speeds and events are simulated — no real GPS device is connected."
        image="/src/assets/images/home_cta_highway_1796933713717.jpg"
        stats={[
          { label: 'Tracked vehicles', value: String(telemetry.length) },
          { label: 'Moving now', value: String(moving) },
          { label: 'Geofences', value: String(state.geofences.length) },
          { label: 'Open deviations', value: String(deviations) },
        ]}
      />
      <div className="rq-card rounded-xl p-1.5 flex items-center gap-1 overflow-x-auto" role="tablist" aria-label="Live tracking sections">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button key={t.id} role="tab" aria-selected={active} type="button" onClick={() => setTab(t.id)} className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${active ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'}`}>
              <Icon className="w-3.5 h-3.5" /><span>{t.label}</span>
              {typeof t.badge === 'number' && t.badge > 0 && <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${active ? 'bg-white/20 text-white' : 'bg-rose-500/20 text-rose-500'}`}>{t.badge}</span>}
            </button>
          );
        })}
      </div>
      {tab === 'fleet' && <FleetTab {...props} />}
      {tab === 'history' && <HistoryTab {...props} />}
      {tab === 'geofencing' && <GeofenceTab {...props} />}
      {tab === 'deviations' && <DeviationTab {...props} />}
      {tab === 'safety' && <SafetyTab {...props} />}
    </div>
  );
};
