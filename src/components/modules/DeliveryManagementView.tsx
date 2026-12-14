import React, { useMemo, useState } from 'react';
import { Building2, FileSignature, MessageSquare, Package, PenLine, ShieldAlert, Star } from 'lucide-react';
import { useFleet } from '../../store/fleetStore';
import { ModuleHeader } from '../ui/ModuleHeader';
import { deliveryKpis } from '../../lib/delivery';
import { AgreementsTab, CustomersTab, FeedbackTab } from './delivery/CustomerTabs';
import { CommsTab, DeliveriesTab, ExceptionsTab, PodTab } from './delivery/DeliveryTabs';
import { DeliveryDetailDialog } from './delivery/DeliveryDetailDialog';
import { DeliveryWizard } from './delivery/DeliveryWizard';

type Tab = 'deliveries' | 'exceptions' | 'pod' | 'comms' | 'customers' | 'agreements' | 'feedback';

export const DeliveryManagementView: React.FC<{ searchQuery: string; onJumpToRoute: (routeId: string) => void }> = ({ searchQuery, onJumpToRoute }) => {
  const { state } = useFleet();
  const [tab, setTab] = useState<Tab>('deliveries');
  const [openId, setOpenId] = useState<string | null>(null);
  const [wizard, setWizard] = useState(false);
  const k = useMemo(() => deliveryKpis(state.deliveries), [state.deliveries]);
  const podMissing = state.deliveries.filter((d) => d.status === 'Delivered' && !d.pod).length;
  const openFeedback = state.customerFeedback.filter((f) => f.resolution === 'Open').length;
  const tabs: Array<{ id: Tab; label: string; icon: React.ElementType; badge?: number }> = [
    { id: 'deliveries', label: 'Deliveries', icon: Package }, { id: 'exceptions', label: 'Exceptions', icon: ShieldAlert, badge: k.failed ? state.deliveries.filter((d) => d.status === 'Failed').length : 0 },
    { id: 'pod', label: 'Proof of Delivery', icon: PenLine, badge: podMissing }, { id: 'comms', label: 'Communications', icon: MessageSquare },
    { id: 'customers', label: 'Customers', icon: Building2 }, { id: 'agreements', label: 'Service Agreements', icon: FileSignature }, { id: 'feedback', label: 'Feedback', icon: Star, badge: openFeedback },
  ];
  const kpis: Array<[string, string | number, string?]> = [['Total', k.total], ['Pending', k.pending], ['Assigned', k.assigned], ['Picked up', k.pickedUp], ['In transit', k.inTransit], ['Completed', k.completed], ['Delayed', k.delayed, k.delayed ? 'text-amber-500' : ''], ['Cancelled', k.cancelled], ['Failed', k.failed, k.failed ? 'text-rose-500' : ''], ['On-time rate', `${k.onTime}%`]];
  return (
    <div className="space-y-6 rq-fade-in">
      <ModuleHeader eyebrow="Delivery management" title="From request to proof of delivery" description="Create deliveries, follow each one through its lifecycle, capture proof of delivery and manage customers and service agreements. Customer messages are simulated; no email or SMS provider is connected."
        image="/src/assets/images/home_cargo_box_1796933711951.jpg" stats={[['Deliveries', k.total], ['In transit', k.inTransit], ['Completed', k.completed], ['On-time', `${k.onTime}%`]].map(([label, value]) => ({ label: String(label), value: String(value) }))} />
      <div className="grid grid-cols-5 gap-3">
        {kpis.map(([l, v, tone]) => <div key={l} className="rq-card rounded-xl px-3.5 py-3"><p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{l}</p><p className={`text-xl font-semibold mt-0.5 ${tone || 'text-slate-900 dark:text-white'}`}>{v}</p></div>)}
      </div>
      <div className="rq-card rounded-xl p-1.5 flex items-center gap-1 overflow-x-auto" role="tablist" aria-label="Delivery management sections">
        {tabs.map((t) => { const Icon = t.icon; const active = tab === t.id; return (
          <button key={t.id} role="tab" aria-selected={active} type="button" onClick={() => setTab(t.id)} className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${active ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'}`}>
            <Icon className="w-3.5 h-3.5" /><span>{t.label}</span>{!!t.badge && <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${active ? 'bg-white/20 text-white' : 'bg-rose-500/20 text-rose-500'}`}>{t.badge}</span>}
          </button>); })}
      </div>
      {tab === 'deliveries' && <DeliveriesTab search={searchQuery} onOpen={setOpenId} onNew={() => setWizard(true)} />}
      {tab === 'exceptions' && <ExceptionsTab search={searchQuery} onOpen={setOpenId} />}
      {tab === 'pod' && <PodTab search={searchQuery} onOpen={setOpenId} />}
      {tab === 'comms' && <CommsTab search={searchQuery} onOpen={setOpenId} />}
      {tab === 'customers' && <CustomersTab search={searchQuery} onOpenDelivery={setOpenId} />}
      {tab === 'agreements' && <AgreementsTab search={searchQuery} />}
      {tab === 'feedback' && <FeedbackTab search={searchQuery} onOpenDelivery={setOpenId} />}
      {openId && <DeliveryDetailDialog deliveryId={openId} onClose={() => setOpenId(null)} onJumpToRoute={onJumpToRoute} />}
      {wizard && <DeliveryWizard onClose={() => setWizard(false)} onCreated={(d) => setOpenId(d.id)} />}
    </div>
  );
};
