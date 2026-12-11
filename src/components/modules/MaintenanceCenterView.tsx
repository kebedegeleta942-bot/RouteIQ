import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Cog,
  DollarSign,
  Eye,
  Gauge,
  ImagePlus,
  Plus,
  ShieldAlert,
  Thermometer,
  Trash2,
  Truck,
  Wrench,
  X,
} from 'lucide-react';
import {
  FleetVehicle,
  MaintenanceCategory,
  MaintenanceOrder,
  MaintenancePriority,
  RepairStatus,
  RepairTicket,
  VehicleConditionMap,
} from '../../types/routeiq';
import { MaintenanceComponentVisual } from '../FleetVisuals';

interface CategorySpec {
  category: MaintenanceCategory;
  shortName: string;
  conditionKey: keyof VehicleConditionMap;
  accent: string;
  icon: React.ComponentType<{ className?: string }>;
  subServices: string[];
}

const MAINTENANCE_CATEGORIES: CategorySpec[] = [
  {
    category: 'Engine Maintenance',
    shortName: 'Engine',
    conditionKey: 'engine',
    accent: 'text-blue-500',
    icon: Cog,
    subServices: [
      'Engine diagnostics',
      'Oil replacement',
      'Filter replacements',
      'Performance checks',
    ],
  },
  {
    category: 'Tire Maintenance',
    shortName: 'Tires',
    conditionKey: 'tires',
    accent: 'text-cyan-500',
    icon: Gauge,
    subServices: [
      'Tire rotation',
      'Balancing & alignment',
      'Tire pressure check',
      'Tread condition audit',
    ],
  },
  {
    category: 'Brake System',
    shortName: 'Brakes',
    conditionKey: 'brakes',
    accent: 'text-rose-500',
    icon: ShieldAlert,
    subServices: [
      'Brake pad replacement',
      'Brake disc inspection',
      'Brake fluid replacement',
    ],
  },
  {
    category: 'Transmission & Gearbox',
    shortName: 'Transmission',
    conditionKey: 'transmission',
    accent: 'text-violet-500',
    icon: Wrench,
    subServices: [
      'Gearbox inspection',
      'Transmission fluid replacement',
      'Clutch & shift calibration',
    ],
  },
  {
    category: 'Electrical System',
    shortName: 'Electrical',
    conditionKey: 'battery',
    accent: 'text-amber-500',
    icon: BatteryCharging,
    subServices: [
      'Battery check',
      'Alternator inspection',
      'Wiring & lighting maintenance',
    ],
  },
  {
    category: 'Cooling System',
    shortName: 'Cooling',
    conditionKey: 'cooling',
    accent: 'text-teal-500',
    icon: Thermometer,
    subServices: [
      'Radiator inspection',
      'Coolant replacement',
      'Water pump check',
    ],
  },
  {
    category: 'Suspension & Steering',
    shortName: 'Suspension',
    conditionKey: 'suspension',
    accent: 'text-emerald-500',
    icon: Truck,
    subServices: [
      'Shock absorbers',
      'Steering alignment',
      'Suspension linkage audit',
    ],
  },
];

const REPAIR_STATUS_FLOW: RepairStatus[] = [
  'Reported',
  'Inspection',
  'Awaiting Parts',
  'In Progress',
  'Completed',
  'Cancelled',
];

function getPriorityStyle(priority: MaintenancePriority) {
  switch (priority) {
    case 'Critical':
      return 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30';
    case 'Overdue':
      return 'bg-orange-500/15 text-orange-600 dark:text-orange-400 border border-orange-500/30';
    case 'Completed':
      return 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30';
    case 'Scheduled':
    default:
      return 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30';
  }
}

function getRepairStatusStyle(status: RepairStatus) {
  switch (status) {
    case 'Completed':
      return 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30';
    case 'In Progress':
      return 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30';
    case 'Awaiting Parts':
      return 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30';
    case 'Inspection':
      return 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30';
    case 'Cancelled':
      return 'bg-slate-500/15 text-slate-500 dark:text-slate-400 border border-slate-500/30';
    case 'Reported':
    default:
      return 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30';
  }
}

function validateAndReadImage(
  file: File,
  onSuccess: (dataUrl: string) => void,
  onError: (msg: string) => void
) {
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type)) {
    onError('Invalid file format. Please choose a JPG, PNG, or WebP image.');
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    onError('Image exceeds 5 MB limit.');
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    if (typeof reader.result === 'string') {
      onSuccess(reader.result);
    }
  };
  reader.onerror = () => onError('Unable to read image file.');
  reader.readAsDataURL(file);
}

interface MaintenanceCenterViewProps {
  orders: MaintenanceOrder[];
  vehicles: FleetVehicle[];
  repairTickets: RepairTicket[];
  onCompleteOrder: (
    id: string,
    payload: {
      finalCostUsd: number;
      completedDate: string;
      beforeImageUrl?: string;
      afterImageUrl?: string;
      markSystemHealthy: boolean;
    }
  ) => void;
  onAddOrder: (order: MaintenanceOrder) => void;
  onCreateRepairTicket: (ticket: RepairTicket) => void;
  onUpdateRepairTicket: (ticket: RepairTicket, markSystemHealthy?: boolean) => void;
}

export const MaintenanceCenterView: React.FC<MaintenanceCenterViewProps> = ({
  orders,
  vehicles,
  repairTickets,
  onCompleteOrder,
  onAddOrder,
  onCreateRepairTicket,
  onUpdateRepairTicket,
}) => {
  const [activeTab, setActiveTab] = useState<'categories' | 'repairs' | 'schedule'>('categories');
  const [selectedCategory, setSelectedCategory] = useState<'All' | MaintenanceCategory>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | MaintenancePriority>('All');

  // Service detail modal
  const [selectedOrder, setSelectedOrder] = useState<MaintenanceOrder | null>(null);
  const [completeFinalCost, setCompleteFinalCost] = useState<number>(0);
  const [completeDate, setCompleteDate] = useState<string>('2026-12-10');
  const [beforeImg, setBeforeImg] = useState<string | undefined>(undefined);
  const [afterImg, setAfterImg] = useState<string | undefined>(undefined);
  const [markHealthyOnComplete, setMarkHealthyOnComplete] = useState(true);
  const [detailImgError, setDetailImgError] = useState<string | null>(null);
  const beforeInputRef = useRef<HTMLInputElement | null>(null);
  const afterInputRef = useRef<HTMLInputElement | null>(null);

  // Schedule new maintenance modal
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [schedVehicleId, setSchedVehicleId] = useState(vehicles[0]?.id ?? 'TRK-882');
  const [schedCategory, setSchedCategory] = useState<MaintenanceCategory>('Engine Maintenance');
  const [schedServiceType, setSchedServiceType] = useState('Oil & Filter Preventive Service');
  const [schedDescription, setSchedDescription] = useState(
    'Scheduled interval preventive maintenance inspection and fluid replacement.'
  );
  const [schedProblem, setSchedProblem] = useState('Routine mileage threshold reached.');
  const [schedRepair, setSchedRepair] = useState('Inspect assembly, replace wear items, and road-test.');
  const [schedParts, setSchedParts] = useState('Filter Kit, Synthetic Fluid');
  const [schedDate, setSchedDate] = useState('2026-12-18');
  const [schedNextDate, setSchedNextDate] = useState('2027-06-18');
  const [schedCost, setSchedCost] = useState(680);
  const [schedTech, setSchedTech] = useState('R. Alvarez');
  const [schedPriority, setSchedPriority] = useState<MaintenancePriority>('Scheduled');

  // New Repair Ticket modal
  const [showRepairModal, setShowRepairModal] = useState(false);
  const [repVehicleId, setRepVehicleId] = useState(vehicles[0]?.id ?? 'TRK-882');
  const [repComponent, setRepComponent] = useState<MaintenanceCategory>('Brake System');
  const [repProblem, setRepProblem] = useState('');
  const [repPriority, setRepPriority] = useState<RepairTicket['priority']>('High');
  const [repTech, setRepTech] = useState('J. Morales');
  const [repParts, setRepParts] = useState('Replacement Assembly, Hardware Kit');
  const [repEstCost, setRepEstCost] = useState(950);
  const [repDamagedImg, setRepDamagedImg] = useState<string | undefined>(undefined);
  const [repImgErr, setRepImgErr] = useState<string | null>(null);
  const repDamagedRef = useRef<HTMLInputElement | null>(null);

  // Complete Repair Ticket modal
  const [completingTicket, setCompletingTicket] = useState<RepairTicket | null>(null);
  const [ticketFinalCost, setTicketFinalCost] = useState(0);
  const [ticketRepairedImg, setTicketRepairedImg] = useState<string | undefined>(undefined);
  const [ticketHealthy, setTicketHealthy] = useState(true);
  const ticketRepairedRef = useRef<HTMLInputElement | null>(null);

  // Selected category metadata
  const activeCategorySpec =
    selectedCategory === 'All'
      ? null
      : MAINTENANCE_CATEGORIES.find((c) => c.category === selectedCategory) || null;

  // Dashboard metrics
  const totalRecords = orders.length + repairTickets.length;
  const scheduledServices = orders.filter((o) => o.priority === 'Scheduled').length;
  const completedRepairs =
    orders.filter((o) => o.priority === 'Completed').length +
    repairTickets.filter((r) => r.status === 'Completed').length;
  const overdueCount = orders.filter(
    (o) => o.priority === 'Overdue' || o.priority === 'Critical'
  ).length;
  const totalMaintCost =
    orders.reduce((s, o) => s + (o.finalCostUsd ?? o.estimatedCostUsd), 0) +
    repairTickets.reduce((s, r) => s + (r.finalCostUsd ?? r.estimatedCostUsd), 0);
  const vehiclesNeedingAttention = vehicles.filter((v) =>
    Object.values(v.conditions).some((c) => c === 'Needs attention' || c === 'Critical')
  );

  // Category spend chart data
  const categorySpendData = useMemo(() => {
    const map = new Map<MaintenanceCategory, number>();
    MAINTENANCE_CATEGORIES.forEach((c) => map.set(c.category, 0));
    orders.forEach((o) => {
      map.set(
        o.category,
        (map.get(o.category) ?? 0) + (o.finalCostUsd ?? o.estimatedCostUsd)
      );
    });
    repairTickets.forEach((r) => {
      map.set(
        r.component,
        (map.get(r.component) ?? 0) + (r.finalCostUsd ?? r.estimatedCostUsd)
      );
    });
    const maxVal = Math.max(1, ...Array.from(map.values()));
    return MAINTENANCE_CATEGORIES.map((c) => ({
      name: c.shortName,
      fullName: c.category,
      cost: map.get(c.category) ?? 0,
      pct: Math.round(((map.get(c.category) ?? 0) / maxVal) * 100),
    }));
  }, [orders, repairTickets]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (selectedCategory !== 'All' && o.category !== selectedCategory) return false;
      if (statusFilter !== 'All' && o.priority !== statusFilter) return false;
      return true;
    });
  }, [orders, selectedCategory, statusFilter]);

  const filteredRepairs = useMemo(() => {
    return repairTickets.filter(
      (r) => selectedCategory === 'All' || r.component === selectedCategory
    );
  }, [repairTickets, selectedCategory]);

  const openServiceDetails = (order: MaintenanceOrder) => {
    setSelectedOrder(order);
    setCompleteFinalCost(order.finalCostUsd ?? order.estimatedCostUsd);
    setCompleteDate(order.completedDate ?? '2026-12-10');
    setBeforeImg(order.beforeImageUrl);
    setAfterImg(order.afterImageUrl);
    setDetailImgError(null);
  };

  const handleScheduleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = vehicles.find((item) => item.id === schedVehicleId);
    onAddOrder({
      id: `MNT-${3108 + orders.length}`,
      vehicleId: schedVehicleId,
      vehicleModel: v ? `${v.manufacturer} ${v.makeModel}` : 'Fleet Vehicle',
      registrationNumber: v?.registrationNumber ?? 'US-0000',
      category: schedCategory,
      serviceType: schedServiceType.trim() || 'Scheduled Service',
      description: schedDescription.trim() || 'Preventive maintenance inspection.',
      identifiedProblem: schedProblem.trim() || 'Scheduled service interval.',
      recommendedRepair: schedRepair.trim() || 'Perform standard maintenance checklist.',
      requiredParts: schedParts
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean),
      hubCode: v?.homeHubCode ?? 'CHI-01',
      scheduledDate: schedDate,
      nextServiceDate: schedNextDate,
      odometerAtService: v?.odometerMiles ?? 100000,
      estimatedCostUsd: Number(schedCost) || 500,
      priority: schedPriority,
      technician: schedTech.trim() || 'R. Alvarez',
    });
    setShowScheduleModal(false);
  };

  const handleRepairSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = vehicles.find((item) => item.id === repVehicleId);
    onCreateRepairTicket({
      id: `RPR-${504 + repairTickets.length}`,
      vehicleId: repVehicleId,
      vehicleModel: v ? `${v.manufacturer} ${v.makeModel}` : 'Fleet Vehicle',
      component: repComponent,
      problemDescription:
        repProblem.trim() || `Reported ${repComponent.toLowerCase()} fault requiring workshop review.`,
      priority: repPriority,
      status: 'Reported',
      technician: repTech.trim() || 'J. Morales',
      requiredParts: repParts
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean),
      estimatedCostUsd: Number(repEstCost) || 750,
      reportedDate: '2026-12-10',
      damagedImageUrl: repDamagedImg,
    });
    setRepProblem('');
    setRepDamagedImg(undefined);
    setShowRepairModal(false);
  };

  return (
    <div className="space-y-6">
      {/* 6-KPI Maintenance Dashboard Strip */}
      <div className="grid grid-cols-6 gap-4">
        <div className="rq-kpi-blue rounded-xl p-4">
          <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 block">
            Total Records
          </span>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white mt-1">
            {totalRecords}
          </p>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {orders.length} PM · {repairTickets.length} repairs
          </span>
        </div>

        <div className="rq-kpi-cyan rounded-xl p-4">
          <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 block">
            Scheduled Services
          </span>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white mt-1">
            {scheduledServices}
          </p>
          <span className="text-[11px] text-cyan-700 dark:text-cyan-400">
            Upcoming PM slots
          </span>
        </div>

        <div className="rq-kpi-emerald rounded-xl p-4">
          <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 block">
            Completed Repairs
          </span>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white mt-1">
            {completedRepairs}
          </p>
          <span className="text-[11px] text-emerald-700 dark:text-emerald-400">
            Signed off &amp; verified
          </span>
        </div>

        <div className="rq-kpi-amber rounded-xl p-4">
          <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 block">
            Overdue / Critical
          </span>
          <p className="font-mono tabular-nums text-2xl font-bold text-rose-600 dark:text-rose-400 mt-1">
            {overdueCount}
          </p>
          <span className="text-[11px] text-rose-600 dark:text-rose-400">
            Immediate bay priority
          </span>
        </div>

        <div className="rq-kpi-purple rounded-xl p-4">
          <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 block">
            Total Service Cost
          </span>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white mt-1">
            ${totalMaintCost.toLocaleString()}
          </p>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Est. &amp; finalized spend
          </span>
        </div>

        <div className="rq-card rounded-xl p-4">
          <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 block">
            Units Needing Attention
          </span>
          <p className="font-mono tabular-nums text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
            {vehiclesNeedingAttention.length}
          </p>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Flagged system indicators
          </span>
        </div>
      </div>

      {/* Maintenance Analytics Row */}
      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-7 rq-card rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Maintenance &amp; Repair Cost by Component Category
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Combined preventive service &amp; active repair allocation across 7 vehicle systems
              </p>
            </div>
            <DollarSign className="w-4 h-4 text-cyan-500" />
          </div>
          <div className="space-y-2.5">
            {categorySpendData.map((row) => (
              <div key={row.fullName} className="grid grid-cols-12 items-center gap-3 text-xs">
                <span className="col-span-3 font-medium text-slate-700 dark:text-slate-200 truncate">
                  {row.name}
                </span>
                <div className="col-span-7 h-2.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-400"
                    style={{ width: `${Math.max(4, row.pct)}%` }}
                  />
                </div>
                <span className="col-span-2 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                  ${row.cost.toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="col-span-5 rq-card rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Vehicles Requiring Immediate Attention
              </h3>
              <AlertTriangle className="w-4 h-4 text-amber-500" />
            </div>
            <div className="space-y-2.5">
              {vehiclesNeedingAttention.slice(0, 4).map((v) => {
                const flagged = Object.entries(v.conditions)
                  .filter(([, val]) => val !== 'Healthy')
                  .map(([k, val]) => `${k}: ${val}`);
                return (
                  <div
                    key={v.id}
                    className="p-3 rounded-lg rq-card-elevated flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        <span className="font-mono text-blue-500 mr-1.5">{v.id}</span>
                        {v.makeModel}
                      </p>
                      <p className="text-[11px] text-amber-600 dark:text-amber-400 truncate mt-0.5">
                        {flagged.join(' · ')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setRepVehicleId(v.id);
                        setShowRepairModal(true);
                      }}
                      className="px-2.5 py-1 text-[11px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 rounded-md shrink-0 hover:bg-amber-500/25"
                    >
                      Log Repair
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Main Maintenance Sub-Navigation & Action Buttons */}
      <div className="rq-card rounded-xl px-5 py-3.5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 rq-card-elevated p-1 rounded-lg">
          <button
            type="button"
            onClick={() => setActiveTab('categories')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              activeTab === 'categories'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>Service Categories &amp; Records</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('repairs')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              activeTab === 'repairs'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>Repair Workflow ({repairTickets.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('schedule')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              activeTab === 'schedule'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Schedule &amp; Reminders</span>
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowRepairModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg rq-card-elevated text-xs font-semibold text-amber-600 dark:text-amber-400 hover:border-amber-500/50 transition-colors"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Report Repair Issue</span>
          </button>
          <button
            type="button"
            onClick={() => setShowScheduleModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white text-xs font-semibold transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Schedule Maintenance</span>
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: VISUAL MAINTENANCE CATEGORIES & SERVICE RECORDS                */}
      {/* ===================================================================== */}
      {activeTab === 'categories' && (
        <div className="space-y-6">
          {/* 7 Visual Maintenance Category Cards */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Visual Maintenance Systems (7 Categories)
              </h3>
              {selectedCategory !== 'All' && (
                <button
                  type="button"
                  onClick={() => setSelectedCategory('All')}
                  className="text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                >
                  Show All Categories
                </button>
              )}
            </div>

            <div className="grid grid-cols-7 gap-3">
              {MAINTENANCE_CATEGORIES.map((spec) => {
                const active = selectedCategory === spec.category;
                const count = orders.filter((o) => o.category === spec.category).length;
                const Icon = spec.icon;
                return (
                  <button
                    key={spec.category}
                    type="button"
                    onClick={() =>
                      setSelectedCategory(active ? 'All' : spec.category)
                    }
                    className={`rq-card rounded-xl overflow-hidden text-left transition-all ${
                      active
                        ? 'ring-2 ring-blue-500 border-blue-500'
                        : 'hover:border-blue-500/50'
                    }`}
                  >
                    <div className="h-24 relative overflow-hidden border-b border-slate-200 dark:border-slate-700">
                      <MaintenanceComponentVisual
                        category={spec.category}
                        alt={spec.category}
                        className="w-full h-full"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent" />
                      <span className="absolute bottom-1.5 right-2 font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-950/80 text-white">
                        {count}
                      </span>
                    </div>
                    <div className="p-2.5">
                      <div className="flex items-center gap-1.5">
                        <Icon className={`w-3.5 h-3.5 shrink-0 ${spec.accent}`} />
                        <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {spec.shortName}
                        </span>
                      </div>
                      <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                        {spec.subServices.slice(0, 2).join(' · ')}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Focused Category Overview Banner (when one of the 7 is selected) */}
          {activeCategorySpec && (
            <div className="rq-card rounded-xl p-5 grid grid-cols-12 gap-6 items-center">
              <div className="col-span-4 h-40 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
                <MaintenanceComponentVisual
                  category={activeCategorySpec.category}
                  alt={activeCategorySpec.category}
                  className="w-full h-full"
                />
              </div>
              <div className="col-span-8 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {activeCategorySpec.category} · Service Scope
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      setSchedCategory(activeCategorySpec.category);
                      setSchedServiceType(activeCategorySpec.subServices[0]);
                      setShowScheduleModal(true);
                    }}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700"
                  >
                    + New {activeCategorySpec.shortName} Work Order
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-2.5">
                  {activeCategorySpec.subServices.map((sub) => (
                    <div key={sub} className="p-2.5 rounded-lg rq-card-elevated text-xs font-medium text-slate-800 dark:text-slate-200">
                      {sub}
                    </div>
                  ))}
                </div>
                {activeCategorySpec.category === 'Tire Maintenance' && (
                  <div className="p-3 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-between text-xs">
                    <span className="font-medium text-cyan-800 dark:text-cyan-300">
                      Fleet Tire Condition &amp; Pressure Overview: Target 105 PSI steer / 100 PSI drive ·{' '}
                      {vehicles.filter((v) => v.conditions.tires !== 'Healthy').length} units flagged for tread or rotation check.
                    </span>
                    <span className="font-mono font-bold text-cyan-600 dark:text-cyan-400">
                      TPMS Audit Active
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Service Records Table */}
          <div className="rq-card rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <div className="flex items-center gap-1 rq-card-elevated p-1 rounded-lg">
                {(['All', 'Critical', 'Overdue', 'Scheduled', 'Completed'] as const).map(
                  (p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setStatusFilter(p)}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                        statusFilter === p
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {p}
                    </button>
                  )
                )}
              </div>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                {filteredOrders.length} maintenance records
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100/80 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-500 dark:text-slate-300">
                    <th className="py-3 px-4">Order &amp; Category</th>
                    <th className="py-3 px-4">Vehicle</th>
                    <th className="py-3 px-4">Service Description</th>
                    <th className="py-3 px-4">Technician &amp; Hub</th>
                    <th className="py-3 px-4">Service / Next Date</th>
                    <th className="py-3 px-4 text-right">Cost</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                  {filteredOrders.map((order) => (
                    <tr
                      key={order.id}
                      onClick={() => openServiceDetails(order)}
                      className="cursor-pointer hover:bg-slate-100/60 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="font-mono font-bold text-slate-900 dark:text-white block">
                          {order.id}
                        </span>
                        <span className="text-[11px] text-cyan-600 dark:text-cyan-400 font-medium">
                          {order.category}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-mono font-semibold text-slate-900 dark:text-white block">
                          {order.vehicleId} · {order.registrationNumber}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {order.vehicleModel}
                        </span>
                      </td>
                      <td className="py-3 px-4 max-w-xs">
                        <p className="font-medium text-slate-900 dark:text-white truncate">
                          {order.serviceType}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {order.identifiedProblem}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300">
                        <span className="font-medium block">{order.technician}</span>
                        <span className="font-mono text-slate-500 dark:text-slate-400">
                          {order.hubCode}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        <span className="block">{order.scheduledDate}</span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          Next: {order.nextServiceDate}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                        ${(order.finalCostUsd ?? order.estimatedCostUsd).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold px-2 py-0.5 rounded-md ${getPriorityStyle(
                            order.priority
                          )}`}
                        >
                          {order.priority}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openServiceDetails(order);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-blue-600/15 text-blue-600 dark:text-cyan-400 hover:bg-blue-600/25 rounded-md"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Inspect</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: DEDICATED REPAIR WORKFLOW                                      */}
      {/* ===================================================================== */}
      {activeTab === 'repairs' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-5">
            {filteredRepairs.map((ticket) => (
              <div key={ticket.id} className="rq-card rounded-xl overflow-hidden flex flex-col justify-between">
                <div className="grid grid-cols-12">
                  <div className="col-span-4 h-48 border-r border-slate-200 dark:border-slate-700 relative">
                    <MaintenanceComponentVisual
                      category={ticket.component}
                      customImageUrl={ticket.repairedImageUrl || ticket.damagedImageUrl}
                      alt={ticket.component}
                      className="w-full h-full"
                    />
                    <span className="absolute bottom-2 left-2 text-[10px] font-mono bg-slate-950/85 text-white px-2 py-0.5 rounded">
                      {ticket.repairedImageUrl
                        ? 'After Repair'
                        : ticket.damagedImageUrl
                          ? 'Damaged Photo'
                          : ticket.component}
                    </span>
                  </div>

                  <div className="col-span-8 p-4 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                            {ticket.id}
                          </span>
                          <span className="font-mono text-xs text-blue-500 font-semibold">
                            {ticket.vehicleId}
                          </span>
                        </div>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${getRepairStatusStyle(
                            ticket.status
                          )}`}
                        >
                          {ticket.status}
                        </span>
                      </div>

                      <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1">
                        {ticket.component} · {ticket.vehicleModel}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                        {ticket.problemDescription}
                      </p>
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {ticket.requiredParts.map((part) => (
                          <span
                            key={part}
                            className="text-[11px] px-2 py-0.5 rounded rq-card-elevated text-slate-600 dark:text-slate-300"
                          >
                            {part}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs">
                      <div>
                        <span className="text-slate-500 dark:text-slate-400">
                          Tech: <strong className="text-slate-800 dark:text-slate-200">{ticket.technician}</strong>
                        </span>
                        <span className="mx-2 text-slate-400">·</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          ${(ticket.finalCostUsd ?? ticket.estimatedCostUsd).toLocaleString()}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <select
                          aria-label={`Status for ${ticket.id}`}
                          value={ticket.status}
                          onChange={(e) => {
                            const nextStatus = e.target.value as RepairStatus;
                            if (nextStatus === 'Completed') {
                              setCompletingTicket(ticket);
                              setTicketFinalCost(ticket.estimatedCostUsd);
                              setTicketRepairedImg(ticket.repairedImageUrl);
                            } else {
                              onUpdateRepairTicket({ ...ticket, status: nextStatus });
                            }
                          }}
                          className="h-7 px-2 text-xs rounded-md rq-input"
                        >
                          {REPAIR_STATUS_FLOW.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>

                        {ticket.status !== 'Completed' && ticket.status !== 'Cancelled' && (
                          <button
                            type="button"
                            onClick={() => {
                              setCompletingTicket(ticket);
                              setTicketFinalCost(ticket.estimatedCostUsd);
                              setTicketRepairedImg(ticket.repairedImageUrl);
                            }}
                            className="px-2.5 py-1 text-xs font-semibold rounded-md bg-emerald-600 hover:bg-emerald-700 text-white"
                          >
                            Complete
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: MAINTENANCE SCHEDULING & REMINDERS                             */}
      {/* ===================================================================== */}
      {activeTab === 'schedule' && (
        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-8 rq-card rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Upcoming &amp; Overdue Service Timeline
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Chronological maintenance schedule across regional hubs
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowScheduleModal(true)}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700"
              >
                + Schedule Service
              </button>
            </div>

            <div className="space-y-3">
              {[...orders]
                .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate))
                .map((order) => (
                  <div
                    key={order.id}
                    onClick={() => openServiceDetails(order)}
                    className="p-4 rounded-xl rq-card-elevated cursor-pointer hover:border-blue-500/50 transition-colors flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-24 text-center p-2 rounded-lg bg-slate-900/5 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                        <span className="font-mono text-xs font-bold text-blue-600 dark:text-cyan-400 block">
                          {order.scheduledDate}
                        </span>
                        <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                          {order.hubCode}
                        </span>
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                            {order.vehicleId}
                          </span>
                          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                            {order.serviceType}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {order.category} · Tech: {order.technician} · Next due: {order.nextServiceDate}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-semibold px-2.5 py-1 rounded-md ${getPriorityStyle(
                        order.priority
                      )}`}
                    >
                      {order.priority}
                    </span>
                  </div>
                ))}
            </div>
          </div>

          <div className="col-span-4 rq-card rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-500" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Mileage &amp; Interval Reminders
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Units within 5,000 miles of preventive service threshold
            </p>
            <div className="space-y-3">
              {vehicles
                .filter((v) => v.nextServiceMiles <= 5000)
                .map((v) => (
                  <div key={v.id} className="p-3.5 rounded-xl rq-card-elevated space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                        {v.id} · {v.registrationNumber}
                      </span>
                      <span className="font-mono text-xs font-semibold text-amber-600 dark:text-amber-400">
                        {v.nextServiceMiles === 0
                          ? 'Due Now'
                          : `${v.nextServiceMiles.toLocaleString()} mi left`}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {v.makeModel} · Last PM: {v.lastMaintenanceDate}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSchedVehicleId(v.id);
                        setShowScheduleModal(true);
                      }}
                      className="w-full py-1.5 text-xs font-semibold rounded-lg bg-blue-600/15 text-blue-600 dark:text-cyan-400 hover:bg-blue-600/25"
                    >
                      Schedule PM Slot
                    </button>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: MAINTENANCE SERVICE DETAILS + COMPLETION                       */}
      {/* ===================================================================== */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-6">
          <div className="rq-card rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-700 pb-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-base font-bold text-blue-500">
                    {selectedOrder.id}
                  </span>
                  <span className="text-xs font-semibold text-cyan-500">
                    {selectedOrder.category}
                  </span>
                  <span
                    className={`text-xs font-semibold px-2 py-0.5 rounded-md ${getPriorityStyle(
                      selectedOrder.priority
                    )}`}
                  >
                    {selectedOrder.priority}
                  </span>
                </div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-1">
                  {selectedOrder.serviceType}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedOrder.vehicleId} · {selectedOrder.registrationNumber} ·{' '}
                  {selectedOrder.vehicleModel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-12 gap-6">
              <div className="col-span-5 space-y-4">
                <div className="h-48 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
                  <MaintenanceComponentVisual
                    category={selectedOrder.category}
                    customImageUrl={afterImg || beforeImg}
                    alt={selectedOrder.category}
                    className="w-full h-full"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-lg rq-card-elevated">
                    <span className="text-slate-500 dark:text-slate-400 block">Technician</span>
                    <span className="font-semibold text-slate-900 dark:text-white mt-0.5 block">
                      {selectedOrder.technician}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg rq-card-elevated">
                    <span className="text-slate-500 dark:text-slate-400 block">Shop Hub</span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5 block">
                      {selectedOrder.hubCode}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg rq-card-elevated">
                    <span className="text-slate-500 dark:text-slate-400 block">Service Date</span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5 block">
                      {selectedOrder.scheduledDate}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg rq-card-elevated">
                    <span className="text-slate-500 dark:text-slate-400 block">Next Service</span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5 block">
                      {selectedOrder.nextServiceDate}
                    </span>
                  </div>
                </div>
              </div>

              <div className="col-span-7 space-y-4 text-xs">
                <div className="p-3.5 rounded-xl rq-card-elevated">
                  <span className="font-semibold text-slate-700 dark:text-slate-200 block mb-1">
                    Service Description
                  </span>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                    {selectedOrder.description}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25">
                    <span className="font-semibold text-amber-700 dark:text-amber-300 block mb-1">
                      Identified Problem
                    </span>
                    <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                      {selectedOrder.identifiedProblem}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-blue-500/10 border border-blue-500/25">
                    <span className="font-semibold text-blue-700 dark:text-cyan-300 block mb-1">
                      Recommended Repair
                    </span>
                    <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                      {selectedOrder.recommendedRepair}
                    </p>
                  </div>
                </div>

                <div>
                  <span className="font-semibold text-slate-700 dark:text-slate-200 block mb-1.5">
                    Required Parts &amp; Materials
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedOrder.requiredParts.map((p) => (
                      <span
                        key={p}
                        className="px-2.5 py-1 rounded-md rq-card-elevated text-slate-700 dark:text-slate-200 font-medium"
                      >
                        {p}
                      </span>
                    ))}
                  </div>
                </div>

                {selectedOrder.priority !== 'Completed' && (
                  <div className="p-4 rounded-xl rq-card-elevated space-y-3 border-blue-500/30">
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                      Complete Service &amp; Upload Inspection Photos
                    </h4>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                          Final Service Cost ($)
                        </label>
                        <input
                          type="number"
                          value={completeFinalCost}
                          onChange={(e) => setCompleteFinalCost(Number(e.target.value))}
                          className="w-full h-9 px-3 rounded-lg font-mono rq-input"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                          Completion Date
                        </label>
                        <input
                          type="date"
                          value={completeDate}
                          onChange={(e) => setCompleteDate(e.target.value)}
                          className="w-full h-9 px-3 rounded-lg font-mono rq-input"
                        />
                      </div>
                    </div>

                    <input
                      ref={beforeInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          setDetailImgError(null);
                          validateAndReadImage(f, setBeforeImg, setDetailImgError);
                        }
                      }}
                    />
                    <input
                      ref={afterInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          setDetailImgError(null);
                          validateAndReadImage(f, setAfterImg, setDetailImgError);
                        }
                      }}
                    />

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => beforeInputRef.current?.click()}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg rq-card text-xs font-medium text-slate-700 dark:text-slate-200"
                      >
                        <ImagePlus className="w-3.5 h-3.5 text-amber-500" />
                        <span>{beforeImg ? 'Replace Before Photo' : 'Upload Before Photo'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => afterInputRef.current?.click()}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg rq-card text-xs font-medium text-slate-700 dark:text-slate-200"
                      >
                        <ImagePlus className="w-3.5 h-3.5 text-emerald-500" />
                        <span>{afterImg ? 'Replace After Photo' : 'Upload After Photo'}</span>
                      </button>
                    </div>
                    {detailImgError && (
                      <p className="text-xs text-rose-500">{detailImgError}</p>
                    )}

                    <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={markHealthyOnComplete}
                        onChange={(e) => setMarkHealthyOnComplete(e.target.checked)}
                        className="accent-emerald-500"
                      />
                      <span>
                        Update vehicle&apos;s {selectedOrder.category} condition indicator to Healthy
                      </span>
                    </label>
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="px-4 py-2 text-xs font-medium rounded-lg rq-card-elevated text-slate-700 dark:text-slate-200"
              >
                Close
              </button>
              {selectedOrder.priority !== 'Completed' && (
                <button
                  type="button"
                  onClick={() => {
                    onCompleteOrder(selectedOrder.id, {
                      finalCostUsd: completeFinalCost,
                      completedDate: completeDate,
                      beforeImageUrl: beforeImg,
                      afterImageUrl: afterImg,
                      markSystemHealthy: markHealthyOnComplete,
                    });
                    setSelectedOrder(null);
                  }}
                  className="px-5 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  Complete &amp; Sign Off Service
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: SCHEDULE NEW MAINTENANCE                                       */}
      {/* ===================================================================== */}
      {showScheduleModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-6">
          <form
            onSubmit={handleScheduleSubmit}
            className="rq-card rounded-2xl w-full max-w-2xl p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Schedule Preventive Maintenance
              </h3>
              <button
                type="button"
                onClick={() => setShowScheduleModal(false)}
                className="text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Vehicle
                </label>
                <select
                  value={schedVehicleId}
                  onChange={(e) => setSchedVehicleId(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg rq-input"
                >
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.id} · {v.makeModel}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Maintenance Category
                </label>
                <select
                  value={schedCategory}
                  onChange={(e) => setSchedCategory(e.target.value as MaintenanceCategory)}
                  className="w-full h-9 px-3 rounded-lg rq-input"
                >
                  {MAINTENANCE_CATEGORIES.map((c) => (
                    <option key={c.category} value={c.category}>
                      {c.category}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-2">
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Service Title
                </label>
                <input
                  type="text"
                  required
                  value={schedServiceType}
                  onChange={(e) => setSchedServiceType(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg rq-input"
                />
              </div>
              <div className="col-span-2">
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={schedDescription}
                  onChange={(e) => setSchedDescription(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg rq-input"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Identified Problem / Trigger
                </label>
                <input
                  type="text"
                  value={schedProblem}
                  onChange={(e) => setSchedProblem(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg rq-input"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Recommended Repair
                </label>
                <input
                  type="text"
                  value={schedRepair}
                  onChange={(e) => setSchedRepair(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg rq-input"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Required Parts (comma separated)
                </label>
                <input
                  type="text"
                  value={schedParts}
                  onChange={(e) => setSchedParts(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg rq-input"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Technician &amp; Priority
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={schedTech}
                    onChange={(e) => setSchedTech(e.target.value)}
                    className="flex-1 h-9 px-2.5 rounded-lg rq-input"
                  />
                  <select
                    value={schedPriority}
                    onChange={(e) =>
                      setSchedPriority(e.target.value as MaintenancePriority)
                    }
                    className="flex-1 h-9 px-2 rounded-lg rq-input"
                  >
                    <option value="Scheduled">Scheduled</option>
                    <option value="Critical">Critical</option>
                    <option value="Overdue">Overdue</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Service Date
                </label>
                <input
                  type="date"
                  value={schedDate}
                  onChange={(e) => setSchedDate(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg font-mono rq-input"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Next Service Date &amp; Cost ($)
                </label>
                <div className="flex gap-2">
                  <input
                    type="date"
                    value={schedNextDate}
                    onChange={(e) => setSchedNextDate(e.target.value)}
                    className="flex-1 h-9 px-2 rounded-lg font-mono rq-input"
                  />
                  <input
                    type="number"
                    value={schedCost}
                    onChange={(e) => setSchedCost(Number(e.target.value))}
                    className="w-24 h-9 px-2 rounded-lg font-mono rq-input"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setShowScheduleModal(false)}
                className="px-4 py-2 rounded-lg rq-card-elevated text-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
              >
                Create Maintenance Order
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: CREATE REPAIR TICKET (WITH DAMAGED IMAGE UPLOAD)               */}
      {/* ===================================================================== */}
      {showRepairModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-6">
          <form
            onSubmit={handleRepairSubmit}
            className="rq-card rounded-2xl w-full max-w-3xl p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Report Component Issue &amp; Start Repair Workflow
              </h3>
              <button
                type="button"
                onClick={() => setShowRepairModal(false)}
                className="text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-12 gap-5">
              <div className="col-span-5 space-y-2.5">
                <label className="block font-semibold text-slate-700 dark:text-slate-200">
                  Damaged Component Photo
                </label>
                <div className="h-44 rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700">
                  <MaintenanceComponentVisual
                    category={repComponent}
                    customImageUrl={repDamagedImg}
                    alt={repComponent}
                    className="w-full h-full"
                  />
                </div>
                <input
                  ref={repDamagedRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setRepImgErr(null);
                      validateAndReadImage(f, setRepDamagedImg, setRepImgErr);
                    }
                  }}
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => repDamagedRef.current?.click()}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-300 font-semibold"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>{repDamagedImg ? 'Replace Photo' : 'Upload Damaged Image'}</span>
                  </button>
                  {repDamagedImg && (
                    <button
                      type="button"
                      onClick={() => setRepDamagedImg(undefined)}
                      className="px-3 py-2 rounded-lg bg-rose-500/15 text-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                {repImgErr && <p className="text-rose-500">{repImgErr}</p>}
              </div>

              <div className="col-span-7 grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Vehicle
                  </label>
                  <select
                    value={repVehicleId}
                    onChange={(e) => setRepVehicleId(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg rq-input"
                  >
                    {vehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.id} · {v.makeModel}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Component / System
                  </label>
                  <select
                    value={repComponent}
                    onChange={(e) => setRepComponent(e.target.value as MaintenanceCategory)}
                    className="w-full h-9 px-3 rounded-lg rq-input"
                  >
                    {MAINTENANCE_CATEGORIES.map((c) => (
                      <option key={c.category} value={c.category}>
                        {c.category}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Problem Description
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={repProblem}
                    onChange={(e) => setRepProblem(e.target.value)}
                    placeholder="Describe symptom, fault code, or physical wear observed..."
                    className="w-full p-2.5 rounded-lg rq-input"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Priority
                  </label>
                  <select
                    value={repPriority}
                    onChange={(e) =>
                      setRepPriority(e.target.value as RepairTicket['priority'])
                    }
                    className="w-full h-9 px-3 rounded-lg rq-input"
                  >
                    <option value="Critical">Critical</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Assigned Technician
                  </label>
                  <input
                    type="text"
                    value={repTech}
                    onChange={(e) => setRepTech(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg rq-input"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Spare Parts Needed
                  </label>
                  <input
                    type="text"
                    value={repParts}
                    onChange={(e) => setRepParts(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg rq-input"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Estimated Cost ($)
                  </label>
                  <input
                    type="number"
                    value={repEstCost}
                    onChange={(e) => setRepEstCost(Number(e.target.value))}
                    className="w-full h-9 px-3 rounded-lg font-mono rq-input"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setShowRepairModal(false)}
                className="px-4 py-2 rounded-lg rq-card-elevated text-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold"
              >
                Create Repair Ticket
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: COMPLETE REPAIR TICKET (FINAL COST + REPAIRED PHOTO)           */}
      {/* ===================================================================== */}
      {completingTicket && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-6">
          <div className="rq-card rounded-2xl w-full max-w-md p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Complete Repair · {completingTicket.id}
              </h3>
              <button
                type="button"
                onClick={() => setCompletingTicket(null)}
                className="text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Final Repair Cost ($)
              </label>
              <input
                type="number"
                value={ticketFinalCost}
                onChange={(e) => setTicketFinalCost(Number(e.target.value))}
                className="w-full h-9 px-3 rounded-lg font-mono rq-input"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Repaired Component Photo (Optional)
              </label>
              <input
                ref={ticketRepairedRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    validateAndReadImage(f, setTicketRepairedImg, () => {});
                  }
                }}
              />
              <button
                type="button"
                onClick={() => ticketRepairedRef.current?.click()}
                className="w-full py-2 px-3 rounded-lg rq-card-elevated flex items-center justify-center gap-2 font-medium text-emerald-600 dark:text-emerald-400"
              >
                <ImagePlus className="w-4 h-4" />
                <span>
                  {ticketRepairedImg ? 'Repaired Image Attached' : 'Upload Repaired Image'}
                </span>
              </button>
            </div>

            <label className="flex items-center gap-2 text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={ticketHealthy}
                onChange={(e) => setTicketHealthy(e.target.checked)}
                className="accent-emerald-500"
              />
              <span>
                Mark {completingTicket.vehicleId} {completingTicket.component} condition Healthy
              </span>
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCompletingTicket(null)}
                className="px-4 py-2 rounded-lg rq-card-elevated text-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateRepairTicket(
                    {
                      ...completingTicket,
                      status: 'Completed',
                      finalCostUsd: ticketFinalCost,
                      completedDate: '2026-12-10',
                      repairedImageUrl: ticketRepairedImg,
                    },
                    ticketHealthy
                  );
                  setCompletingTicket(null);
                  setActiveTab('repairs');
                }}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
              >
                Mark Repair Completed
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
