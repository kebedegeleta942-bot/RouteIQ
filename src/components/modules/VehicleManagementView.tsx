import React, { useEffect, useMemo, useState } from 'react';
import { CalendarClock, ClipboardCheck, FolderOpen, Gauge, Truck } from 'lucide-react';
import { useFleet } from '../../store/fleetStore';
import { documentStatus, driverRequirements, isIncomplete, vehicleRequirements } from '../../lib/documents';
import { ModuleHeader } from '../ui/ModuleHeader';
import { VehicleCatalogView } from './VehicleCatalogView';
import { DocumentCenterTab } from './documents/DocumentCenterTab';
import { ChecklistTab, ComplianceDashboardTab, RemindersTab } from './documents/ComplianceTabs';
import { RegisterVehicleDialog } from './vehicle/RegisterVehicleDialog';

type VehicleTab = 'registry' | 'documents' | 'compliance' | 'checklists' | 'reminders';
type CatalogProps = React.ComponentProps<typeof VehicleCatalogView>;

export const VehicleManagementView: React.FC<Omit<CatalogProps, 'onRequestRegister'>> = (props) => {
  const { state } = useFleet();
  const [tab, setTab] = useState<VehicleTab>('registry');
  const [registerOpen, setRegisterOpen] = useState(false);
  const [focusVehicleId, setFocusVehicleId] = useState<string | null>(null);

  // A vehicle chosen from Command Overview, search or the checklists opens in the registry.
  useEffect(() => { if (props.initialVehicleId) setTab('registry'); }, [props.initialVehicleId]);

  const openVehicle = (id: string) => { setFocusVehicleId(id); setTab('registry'); };
  const stats = useMemo(() => {
    const docStates = state.documents.map((d) => documentStatus(d, state.documentSettings));
    const incomplete = state.vehicles.filter((v) => (v.lifecycle ?? 'Active') !== 'Retired' && isIncomplete(vehicleRequirements(v, state.documents, state.documentSettings))).length;
    const incompleteDrivers = state.drivers.filter((d) => isIncomplete(driverRequirements(d, state.documents, state.documentSettings))).length;
    return { expired: docStates.filter((s) => s === 'Expired').length, expiring: docStates.filter((s) => s === 'Expiring Soon').length, pending: docStates.filter((s) => s === 'Pending Verification').length, incomplete, incompleteDrivers };
  }, [state]);

  const tabs: Array<{ id: VehicleTab; label: string; icon: React.ElementType; badge?: number }> = [
    { id: 'registry', label: 'Vehicle Registry', icon: Truck },
    { id: 'documents', label: 'Document Center', icon: FolderOpen, badge: stats.expired },
    { id: 'compliance', label: 'Compliance Dashboard', icon: Gauge },
    { id: 'checklists', label: 'Compliance Checklists', icon: ClipboardCheck, badge: stats.incomplete },
    { id: 'reminders', label: 'Expiry & Reminders', icon: CalendarClock, badge: stats.expiring },
  ];

  return (
    <div className="space-y-6 rq-fade-in">
      <ModuleHeader
        eyebrow="Vehicle management"
        title="Vehicles, documents and compliance"
        description="Register vehicles, follow their lifecycle and keep registration, insurance, inspection and permit documents current. Verification here is a manual flag, not a check with any authority."
        image="/src/assets/images/fleet_heavy_truck_1796929855196.jpg"
        stats={[
          { label: 'Vehicles', value: String(state.vehicles.length) },
          { label: 'Documents', value: String(state.documents.length) },
          { label: 'Expired', value: String(stats.expired) },
          { label: 'Vehicles incomplete', value: String(stats.incomplete) },
        ]}
      />
      <div className="rq-card rounded-xl p-1.5 flex items-center gap-1 overflow-x-auto" role="tablist" aria-label="Vehicle management sections">
        {tabs.map((t) => {
          const Icon = t.icon; const active = tab === t.id;
          return (
            <button key={t.id} role="tab" aria-selected={active} type="button" onClick={() => setTab(t.id)} className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${active ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'}`}>
              <Icon className="w-3.5 h-3.5" /><span>{t.label}</span>
              {typeof t.badge === 'number' && t.badge > 0 && <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${active ? 'bg-white/20 text-white' : 'bg-rose-500/20 text-rose-500'}`}>{t.badge}</span>}
            </button>
          );
        })}
      </div>

      {tab === 'registry' && (
        <VehicleCatalogView
          {...props}
          initialVehicleId={focusVehicleId ?? props.initialVehicleId}
          onConsumeInitialSelection={() => { setFocusVehicleId(null); props.onConsumeInitialSelection?.(); }}
          onRequestRegister={() => setRegisterOpen(true)}
        />
      )}
      {tab === 'documents' && <DocumentCenterTab search={props.searchQuery} />}
      {tab === 'compliance' && <ComplianceDashboardTab onOpenVehicle={openVehicle} />}
      {tab === 'checklists' && <ChecklistTab onOpenVehicle={openVehicle} />}
      {tab === 'reminders' && <RemindersTab />}
      {registerOpen && <RegisterVehicleDialog onClose={() => setRegisterOpen(false)} onRegistered={openVehicle} />}
    </div>
  );
};
