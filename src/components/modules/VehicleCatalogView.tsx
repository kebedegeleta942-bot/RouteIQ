import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ProfileExtraTab, type ExtraTab } from './vehicle/ProfileExtraTabs';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BatteryCharging,
  Calendar,
  CheckCircle2,
  Droplets,
  Edit3,
  FileText,
  Fuel,
  Gauge,
  History,
  ImagePlus,
  LayoutGrid,
  Lightbulb,
  List,
  Plus,
  ShieldAlert,
  Thermometer,
  Trash2,
  Truck,
  UserPlus,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  ConditionHealth,
  FleetDriver,
  FleetVehicle,
  FuelTransaction,
  MaintenanceCategory,
  MaintenanceOrder,
  RepairTicket,
  VehicleCategory,
  VehicleConditionMap,
  VehicleOperationalStatus,
  VehicleType,
} from '../../types/routeiq';
import { VehicleVisual } from '../FleetVisuals';

const VEHICLE_CATEGORIES: VehicleCategory[] = [
  'Heavy-duty trucks',
  'Cargo trucks',
  'Refrigerated trucks',
  'Delivery vans',
  'Pickup trucks',
  'SUVs',
  'Sedans',
  'Buses',
  'Tanker trucks',
];

const CONDITION_SYSTEMS: Array<{
  key: keyof VehicleConditionMap;
  label: string;
  maintCategory: MaintenanceCategory;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: 'engine', label: 'Engine', maintCategory: 'Engine Maintenance', icon: Activity },
  { key: 'tires', label: 'Tires', maintCategory: 'Tire Maintenance', icon: Gauge },
  { key: 'brakes', label: 'Brakes', maintCategory: 'Brake System', icon: ShieldAlert },
  { key: 'battery', label: 'Battery', maintCategory: 'Electrical System', icon: BatteryCharging },
  { key: 'transmission', label: 'Transmission', maintCategory: 'Transmission & Gearbox', icon: Wrench },
  { key: 'cooling', label: 'Cooling System', maintCategory: 'Cooling System', icon: Thermometer },
  { key: 'suspension', label: 'Suspension', maintCategory: 'Suspension & Steering', icon: Droplets },
  { key: 'lights', label: 'Lights & electrics', maintCategory: 'Electrical System', icon: Lightbulb },
];

const HUB_CODES = ['AAA-01', 'AAK-02', 'ADM-03', 'BSH-04', 'MDJ-05', 'HAW-06', 'SHA-07', 'DIR-08', 'JIM-09', 'BHD-10', 'MEK-11', 'GON-12'];

function getStatusBadgeClasses(status: VehicleOperationalStatus) {
  switch (status) {
    case 'In Transit':
      return 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30';
    case 'Available':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30';
    case 'Charging':
      return 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-400 border border-cyan-500/30';
    case 'Maintenance':
    default:
      return 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30';
  }
}

function getConditionStyles(health: ConditionHealth) {
  switch (health) {
    case 'Healthy':
      return {
        dot: 'bg-emerald-500',
        badge: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30',
        card: 'border-emerald-500/25 bg-emerald-500/5',
        iconColor: 'text-emerald-500',
      };
    case 'Needs attention':
      return {
        dot: 'bg-amber-500',
        badge: 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30',
        card: 'border-amber-500/35 bg-amber-500/10',
        iconColor: 'text-amber-500',
      };
    case 'Critical':
    default:
      return {
        dot: 'bg-rose-500',
        badge: 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/30',
        card: 'border-rose-500/40 bg-rose-500/10',
        iconColor: 'text-rose-500',
      };
  }
}

function mapCategoryToVehicleType(cat: VehicleCategory): VehicleType {
  if (cat === 'Refrigerated trucks') return 'Refrigerated Van';
  if (cat === 'Delivery vans' || cat === 'Sedans') return 'Electric Box';
  if (cat === 'Pickup trucks') return 'Flatbed Carrier';
  return 'Class 8 Tractor';
}

function validateAndReadImage(
  file: File,
  onSuccess: (dataUrl: string) => void,
  onError: (msg: string) => void
) {
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type)) {
    onError('Unsupported file format. Please upload a JPG, PNG, or WebP image.');
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    onError('Image exceeds 5 MB limit. Please select a smaller file.');
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    if (typeof reader.result === 'string') {
      onSuccess(reader.result);
    }
  };
  reader.onerror = () => onError('Unable to read the selected image file.');
  reader.readAsDataURL(file);
}

interface VehicleCatalogViewProps {
  vehicles: FleetVehicle[];
  drivers: FleetDriver[];
  maintenanceOrders: MaintenanceOrder[];
  fuelTransactions: FuelTransaction[];
  repairTickets: RepairTicket[];
  searchQuery: string;
  initialVehicleId?: string | null;
  initialCategoryFilter?: 'All' | VehicleCategory;
  onConsumeInitialSelection?: () => void;
  onUpdateVehicleStatus: (id: string, status: VehicleOperationalStatus) => void;
  onAddVehicle: (vehicle: FleetVehicle) => void;
  onUpdateVehicle: (vehicle: FleetVehicle) => void;
  onScheduleMaintenance: (order: MaintenanceOrder) => void;
  onAddFuelTx: (tx: FuelTransaction) => void;
  /** When set, the Add Vehicle button opens the full registration dialog owned by the parent. */
  onRequestRegister?: () => void;
}

export const VehicleCatalogView: React.FC<VehicleCatalogViewProps> = ({
  vehicles,
  drivers,
  maintenanceOrders,
  fuelTransactions,
  repairTickets,
  searchQuery,
  initialVehicleId,
  initialCategoryFilter,
  onConsumeInitialSelection,
  onUpdateVehicleStatus,
  onAddVehicle,
  onUpdateVehicle,
  onScheduleMaintenance,
  onAddFuelTx,
  onRequestRegister,
}) => {
  const [viewMode, setViewMode] = useState<'gallery' | 'table'>('gallery');
  const [categoryFilter, setCategoryFilter] = useState<'All' | VehicleCategory>(
    initialCategoryFilter ?? 'All'
  );
  const [statusFilter, setStatusFilter] = useState<'All' | VehicleOperationalStatus>('All');
  const [activeProfileId, setActiveProfileId] = useState<string | null>(
    initialVehicleId ?? null
  );
  const [historyTab, setHistoryTab] = useState<
    'maintenance' | 'fuel' | 'drivers' | 'deliveries' | 'repairs' | ExtraTab
  >('maintenance');

  useEffect(() => {
    if (initialVehicleId) {
      setActiveProfileId(initialVehicleId);
      onConsumeInitialSelection?.();
    } else if (initialCategoryFilter) {
      setCategoryFilter(initialCategoryFilter);
      setActiveProfileId(null);
      onConsumeInitialSelection?.();
    }
  }, [initialVehicleId, initialCategoryFilter, onConsumeInitialSelection]);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<FleetVehicle | null>(null);
  const [showAssignDriverModal, setShowAssignDriverModal] = useState(false);
  const [showQuickMaintModal, setShowQuickMaintModal] = useState(false);
  const [showQuickFuelModal, setShowQuickFuelModal] = useState(false);

  // Add / Edit form state
  const [formId, setFormId] = useState('TRK-940');
  const [formReg, setFormReg] = useState('IL-9402-RQ');
  const [formVin, setFormVin] = useState('1FUJGLDR8NL940211');
  const [formManufacturer, setFormManufacturer] = useState('Freightliner');
  const [formModel, setFormModel] = useState('Cascadia 126 Sleeper');
  const [formYear, setFormYear] = useState(2026);
  const [formCategory, setFormCategory] = useState<VehicleCategory>('Heavy-duty trucks');
  const [formFuelType, setFormFuelType] = useState<FleetVehicle['fuelType']>('Diesel');
  const [formTransmission, setFormTransmission] = useState('12-Speed Automated');
  const [formOdometer, setFormOdometer] = useState(1250);
  const [formHub, setFormHub] = useState('CHI-01');
  const [formStatus, setFormStatus] = useState<VehicleOperationalStatus>('Available');
  const [formDriver, setFormDriver] = useState('');
  const [formImageUrl, setFormImageUrl] = useState<string | undefined>(undefined);
  const [imageError, setImageError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Quick action modal states
  const [assignDriverValue, setAssignDriverValue] = useState('');
  const [maintCategory, setMaintCategory] = useState<MaintenanceCategory>('Engine Maintenance');
  const [maintService, setMaintService] = useState('Scheduled Preventive Inspection');
  const [maintDate, setMaintDate] = useState('2026-12-18');
  const [maintCost, setMaintCost] = useState(650);
  const [fuelCity, setFuelCity] = useState('Chicago, IL');
  const [fuelVolume, setFuelVolume] = useState(105);
  const [fuelCost, setFuelCost] = useState(395);

  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const notify = (msg: string) => {
    setActionFeedback(msg);
    setTimeout(() => setActionFeedback(null), 3500);
  };

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vehicles.filter((v) => {
      if (categoryFilter !== 'All' && v.category !== categoryFilter) return false;
      if (statusFilter !== 'All' && v.status !== statusFilter) return false;
      if (!q) return true;
      return (
        v.id.toLowerCase().includes(q) ||
        v.registrationNumber.toLowerCase().includes(q) ||
        v.makeModel.toLowerCase().includes(q) ||
        v.manufacturer.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q) ||
        v.homeHubCode.toLowerCase().includes(q) ||
        (v.driverName ?? '').toLowerCase().includes(q)
      );
    });
  }, [vehicles, categoryFilter, statusFilter, searchQuery]);

  const activeProfile = useMemo(
    () => (activeProfileId ? vehicles.find((v) => v.id === activeProfileId) || null : null),
    [vehicles, activeProfileId]
  );

  const attentionCount = useMemo(
    () =>
      vehicles.filter((v) =>
        Object.values(v.conditions).some((c) => c === 'Needs attention' || c === 'Critical')
      ).length,
    [vehicles]
  );

  const openAddModal = () => {
    setEditingVehicle(null);
    setFormId(`TRK-${Math.floor(940 + Math.random() * 59)}`);
    setFormReg(`IL-${Math.floor(1000 + Math.random() * 8999)}-RQ`);
    setFormVin(`1FUJGLDR8NL${Math.floor(100000 + Math.random() * 899999)}`);
    setFormManufacturer('Freightliner');
    setFormModel('Cascadia 126 Sleeper');
    setFormYear(2026);
    setFormCategory('Heavy-duty trucks');
    setFormFuelType('Diesel');
    setFormTransmission('12-Speed Automated');
    setFormOdometer(1250);
    setFormHub('CHI-01');
    setFormStatus('Available');
    setFormDriver('');
    setFormImageUrl(undefined);
    setImageError(null);
    setShowAddModal(true);
  };

  const openEditModal = (v: FleetVehicle) => {
    setEditingVehicle(v);
    setFormId(v.id);
    setFormReg(v.registrationNumber);
    setFormVin(v.vin);
    setFormManufacturer(v.manufacturer);
    setFormModel(v.makeModel);
    setFormYear(v.year);
    setFormCategory(v.category);
    setFormFuelType(v.fuelType);
    setFormTransmission(v.transmission);
    setFormOdometer(v.odometerMiles);
    setFormHub(v.homeHubCode);
    setFormStatus(v.status);
    setFormDriver(v.driverName ?? '');
    setFormImageUrl(v.customImageUrl);
    setImageError(null);
    setShowAddModal(true);
  };

  const handleImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageError(null);
    validateAndReadImage(
      file,
      (url) => setFormImageUrl(url),
      (err) => setImageError(err)
    );
  };

  const handleSubmitVehicleForm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = formId.trim().toUpperCase();
    if (!cleanId) return;

    if (editingVehicle) {
      const updated: FleetVehicle = {
        ...editingVehicle,
        registrationNumber: formReg.trim() || editingVehicle.registrationNumber,
        vin: formVin.trim() || editingVehicle.vin,
        manufacturer: formManufacturer.trim() || editingVehicle.manufacturer,
        makeModel: formModel.trim() || editingVehicle.makeModel,
        year: Number(formYear) || editingVehicle.year,
        category: formCategory,
        vehicleType: mapCategoryToVehicleType(formCategory),
        fuelType: formFuelType,
        transmission: formTransmission.trim() || editingVehicle.transmission,
        odometerMiles: Number(formOdometer) || editingVehicle.odometerMiles,
        homeHubCode: formHub,
        status: formStatus,
        driverName: formDriver.trim() || null,
        customImageUrl: formImageUrl,
        assignedDriversHistory:
          formDriver.trim() && !editingVehicle.assignedDriversHistory.includes(formDriver.trim())
            ? [formDriver.trim(), ...editingVehicle.assignedDriversHistory]
            : editingVehicle.assignedDriversHistory,
      };
      onUpdateVehicle(updated);
      notify(`Updated vehicle profile for ${updated.id}.`);
    } else {
      const created: FleetVehicle = {
        id: cleanId,
        registrationNumber: formReg.trim() || `US-${Math.floor(1000 + Math.random() * 8999)}`,
        vin: formVin.trim() || `1FUJGLDR8NL${Math.floor(100000 + Math.random() * 899999)}`,
        manufacturer: formManufacturer.trim() || 'Freightliner',
        makeModel: formModel.trim() || 'Fleet Unit',
        year: Number(formYear) || 2026,
        category: formCategory,
        vehicleType: mapCategoryToVehicleType(formCategory),
        fuelType: formFuelType,
        transmission: formTransmission.trim() || 'Automated',
        status: formStatus,
        homeHubCode: formHub,
        currentRouteId: null,
        driverName: formDriver.trim() || null,
        odometerMiles: Number(formOdometer) || 0,
        lastMaintenanceDate: '2026-12-10',
        fuelOrBatteryPct: 98,
        avgMpgOrMpge: formFuelType === 'Electric' ? 11.4 : formCategory === 'Sedans' ? 44.0 : 7.5,
        idleTimePct: 2.8,
        utilizationPct: 84,
        harshEvents30d: 0,
        nextServiceMiles: 15000,
        customImageUrl: formImageUrl,
        conditions: {
          engine: 'Healthy',
          tires: 'Healthy',
          brakes: 'Healthy',
          battery: 'Healthy',
          transmission: 'Healthy',
          cooling: 'Healthy',
          suspension: 'Healthy',
        },
        assignedDriversHistory: formDriver.trim() ? [formDriver.trim()] : [],
        deliveryHistory: [],
      };
      onAddVehicle(created);
      setActiveProfileId(created.id);
      notify(`Registered new ${created.category} unit ${created.id}.`);
    }
    setShowAddModal(false);
  };

  const handleCycleCondition = (v: FleetVehicle, key: keyof VehicleConditionMap) => {
    const order: ConditionHealth[] = ['Healthy', 'Needs attention', 'Critical'];
    const current = v.conditions[key] ?? 'Healthy';
    const next = order[(order.indexOf(current) + 1) % order.length];
    onUpdateVehicle({
      ...v,
      conditions: { ...v.conditions, [key]: next },
    });
  };

  // ---------------------------------------------------------------------------
  // RENDER DETAILED VEHICLE PROFILE VIEW
  // ---------------------------------------------------------------------------
  if (activeProfile) {
    const vMaint = maintenanceOrders.filter((m) => m.vehicleId === activeProfile.id);
    const vFuel = fuelTransactions.filter((f) => f.vehicleId === activeProfile.id);
    const vRepairs = repairTickets.filter((r) => r.vehicleId === activeProfile.id);

    return (
      <div className="space-y-6">
        {actionFeedback && (
          <div className="rq-card border-emerald-500/40 bg-emerald-500/10 rounded-xl px-5 py-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              {actionFeedback}
            </span>
            <button
              type="button"
              onClick={() => setActionFeedback(null)}
              className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Top Bar with Back + Actions */}
        <div className="rq-card rounded-xl px-5 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveProfileId(null)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg rq-card-elevated text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-blue-500/50 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Vehicle Catalog</span>
            </button>

            <div className="h-5 w-px bg-slate-200 dark:bg-slate-700" />

            <div>
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-lg font-bold text-slate-900 dark:text-white">
                  {activeProfile.id}
                </span>
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  {activeProfile.registrationNumber}
                </span>
                <span
                  className={`text-xs font-semibold px-2.5 py-0.5 rounded-md ${getStatusBadgeClasses(
                    activeProfile.status
                  )}`}
                >
                  {activeProfile.status}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {activeProfile.year} {activeProfile.manufacturer} {activeProfile.makeModel} ·{' '}
                {activeProfile.category}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openEditModal(activeProfile)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg rq-card-elevated text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-blue-500/60 transition-colors"
            >
              <Edit3 className="w-3.5 h-3.5 text-blue-500" />
              <span>Edit Vehicle</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAssignDriverValue(activeProfile.driverName ?? drivers[0]?.name ?? '');
                setShowAssignDriverModal(true);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg rq-card-elevated text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-cyan-500/60 transition-colors"
            >
              <UserPlus className="w-3.5 h-3.5 text-cyan-500" />
              <span>Assign Driver</span>
            </button>
            <button
              type="button"
              onClick={() => setShowQuickMaintModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg rq-card-elevated text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-amber-500/60 transition-colors"
            >
              <Wrench className="w-3.5 h-3.5 text-amber-500" />
              <span>Schedule Maintenance</span>
            </button>
            <button
              type="button"
              onClick={() => setShowQuickFuelModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition-colors"
            >
              <Fuel className="w-3.5 h-3.5" />
              <span>Record Fuel</span>
            </button>
          </div>
        </div>

        {/* Profile Overview Grid: Left Photo & Specs, Right 7-System Condition */}
        <div className="grid grid-cols-12 gap-6 items-stretch">
          <div className="col-span-5 rq-card rounded-xl overflow-hidden flex flex-col">
            <div className="relative h-64 overflow-hidden border-b border-slate-200 dark:border-slate-700">
              <VehicleVisual
                category={activeProfile.category}
                customImageUrl={activeProfile.customImageUrl}
                alt={`${activeProfile.manufacturer} ${activeProfile.makeModel}`}
                className="w-full h-full"
              />
              <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950/90 via-slate-950/50 to-transparent flex items-end justify-between px-4 pb-3">
                <div>
                  <span className="text-[11px] font-mono text-cyan-300 block">
                    {activeProfile.category}
                  </span>
                  <span className="text-sm font-bold text-white">
                    {activeProfile.manufacturer} {activeProfile.makeModel}
                  </span>
                </div>
                <span className="font-mono text-xs text-slate-200 bg-slate-900/80 border border-slate-700 px-2 py-0.5 rounded">
                  {activeProfile.homeHubCode}
                </span>
              </div>
            </div>

            <div className="p-5 grid grid-cols-3 gap-3 text-xs flex-1">
              <div className="p-3 rounded-lg rq-card-elevated">
                <span className="text-slate-500 dark:text-slate-400 block">Registration #</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5 block">
                  {activeProfile.registrationNumber}
                </span>
              </div>
              <div className="p-3 rounded-lg rq-card-elevated">
                <span className="text-slate-500 dark:text-slate-400 block">Model Year</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5 block">
                  {activeProfile.year}
                </span>
              </div>
              <div className="p-3 rounded-lg rq-card-elevated">
                <span className="text-slate-500 dark:text-slate-400 block">Fuel Type</span>
                <span className="font-semibold text-slate-900 dark:text-white mt-0.5 block">
                  {activeProfile.fuelType}
                </span>
              </div>
              <div className="p-3 rounded-lg rq-card-elevated col-span-2">
                <span className="text-slate-500 dark:text-slate-400 block">VIN</span>
                <span className="font-mono text-[11px] font-semibold text-slate-900 dark:text-white mt-0.5 block">
                  {activeProfile.vin}
                </span>
              </div>
              <div className="p-3 rounded-lg rq-card-elevated">
                <span className="text-slate-500 dark:text-slate-400 block">Transmission</span>
                <span className="font-medium text-slate-900 dark:text-white mt-0.5 block truncate">
                  {activeProfile.transmission}
                </span>
              </div>
              <div className="p-3 rounded-lg rq-card-elevated">
                <span className="text-slate-500 dark:text-slate-400 block">Mileage</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white mt-0.5 block">
                  {activeProfile.odometerMiles.toLocaleString()} mi
                </span>
              </div>
              <div className="p-3 rounded-lg rq-card-elevated">
                <span className="text-slate-500 dark:text-slate-400 block">Assigned Driver</span>
                <span className="font-semibold text-slate-900 dark:text-white mt-0.5 block truncate">
                  {activeProfile.driverName ?? 'Unassigned'}
                </span>
              </div>
              <div className="p-3 rounded-lg rq-card-elevated">
                <span className="text-slate-500 dark:text-slate-400 block">Last Service</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5 block">
                  {activeProfile.lastMaintenanceDate}
                </span>
              </div>
            </div>
          </div>

          {/* 7-System Visual Condition Indicators */}
          <div className="col-span-7 rq-card rounded-xl p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    Condition checklist (8 systems)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Manually entered condition records, not diagnostic results — click a system to update its state
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-medium">
                  <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    Healthy
                  </span>
                  <span className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                    Needs attention
                  </span>
                  <span className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
                    <span className="w-2 h-2 rounded-full bg-rose-500" />
                    Critical
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {CONDITION_SYSTEMS.map((sys) => {
                  const health = activeProfile.conditions[sys.key] ?? 'Healthy';
                  const st = getConditionStyles(health);
                  const Icon = sys.icon;
                  return (
                    <button
                      key={sys.key}
                      type="button"
                      onClick={() => handleCycleCondition(activeProfile, sys.key)}
                      className={`p-3.5 rounded-xl border text-left transition-all hover:scale-[1.01] flex items-center justify-between gap-3 ${st.card}`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-slate-900/5 dark:bg-slate-900/70">
                          <Icon className={`w-4 h-4 ${st.iconColor}`} />
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-slate-900 dark:text-white">
                            {sys.label}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {sys.maintCategory}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-1 rounded-md border ${st.badge}`}
                      >
                        {health}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700/80 flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">
                Values are entered by staff or set by work orders; nothing here is read from the vehicle.
              </span>
              <div className="flex items-center gap-3">
                <span className="text-slate-500 dark:text-slate-400">Operational Status:</span>
                <select
                  aria-label="Update vehicle status"
                  value={activeProfile.status}
                  onChange={(e) =>
                    onUpdateVehicleStatus(
                      activeProfile.id,
                      e.target.value as VehicleOperationalStatus
                    )
                  }
                  className="h-8 px-2.5 text-xs rounded-lg rq-input"
                >
                  <option value="Available">Available</option>
                  <option value="In Transit">In Transit</option>
                  <option value="Charging">Charging</option>
                  <option value="Maintenance">Maintenance</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Vehicle History Tabs */}
        <div className="rq-card rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-blue-500" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Vehicle Service &amp; Operations History
              </h3>
            </div>

            <div className="flex items-center gap-1 rq-card-elevated p-1 rounded-lg">
              {(
                [
                  { id: 'maintenance', label: `Maintenance (${vMaint.length})` },
                  { id: 'repairs', label: `Repairs (${vRepairs.length})` },
                  { id: 'fuel', label: `Fuel Logs (${vFuel.length})` },
                  {
                    id: 'drivers',
                    label: `Assigned Drivers (${activeProfile.assignedDriversHistory.length})`,
                  },
                  {
                    id: 'deliveries',
                    label: `Deliveries (${activeProfile.deliveryHistory.length})`,
                  },
                  { id: 'compliance', label: 'Compliance' },
                  { id: 'trips', label: 'Trips' },
                  { id: 'expenses', label: 'Expenses' },
                  { id: 'specs', label: 'Specs & Ownership' },
                  { id: 'lifecycle', label: 'Lifecycle' },
                  { id: 'safety', label: 'Safety & Incidents' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setHistoryTab(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    historyTab === tab.id
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-5">
            {(['compliance', 'trips', 'expenses', 'specs', 'lifecycle', 'safety'] as const).includes(historyTab as ExtraTab) && (
              <ProfileExtraTab vehicleId={activeProfile.id} tab={historyTab as ExtraTab} />
            )}
            {historyTab === 'maintenance' && (
              <div className="space-y-3">
                {vMaint.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                    No maintenance work orders logged for {activeProfile.id}.
                  </p>
                ) : (
                  vMaint.map((m) => (
                    <div
                      key={m.id}
                      className="p-4 rounded-xl rq-card-elevated flex items-center justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-blue-500">
                            {m.id}
                          </span>
                          <span className="text-xs font-semibold text-slate-900 dark:text-white">
                            {m.serviceType}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            · {m.category}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          {m.description}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-white block">
                          ${(m.finalCostUsd ?? m.estimatedCostUsd).toLocaleString()}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {m.scheduledDate} · {m.priority}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {historyTab === 'repairs' && (
              <div className="space-y-3">
                {vRepairs.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                    No repair tickets recorded for {activeProfile.id}.
                  </p>
                ) : (
                  vRepairs.map((r) => (
                    <div
                      key={r.id}
                      className="p-4 rounded-xl rq-card-elevated flex items-center justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-amber-500">
                            {r.id}
                          </span>
                          <span className="text-xs font-semibold text-slate-900 dark:text-white">
                            {r.component}
                          </span>
                          <span className="text-[11px] font-semibold text-cyan-500">
                            {r.status}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          {r.problemDescription}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-white block">
                          ${(r.finalCostUsd ?? r.estimatedCostUsd).toLocaleString()}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          Tech: {r.technician} · {r.reportedDate}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {historyTab === 'fuel' && (
              <div className="space-y-3">
                {vFuel.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                    No recent fuel transactions logged for {activeProfile.id}.
                  </p>
                ) : (
                  vFuel.map((f) => (
                    <div
                      key={f.id}
                      className="p-4 rounded-xl rq-card-elevated flex items-center justify-between"
                    >
                      <div>
                        <p className="text-xs font-semibold text-slate-900 dark:text-white">
                          <span className="font-mono text-blue-500 mr-2">{f.id}</span>
                          {f.stationCity} · {f.fuelType}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          Driver: {f.driverName} · {f.timestamp}
                        </p>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <span className="text-sm font-bold text-slate-900 dark:text-white block">
                          ${f.totalCostUsd.toLocaleString()}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {f.volumeUnits} {f.unitLabel} · {f.efficiencyMpg} MPG
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {historyTab === 'drivers' && (
              <div className="grid grid-cols-3 gap-4">
                {activeProfile.assignedDriversHistory.length === 0 ? (
                  <p className="col-span-3 text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                    No driver assignment history logged yet.
                  </p>
                ) : (
                  activeProfile.assignedDriversHistory.map((drv, idx) => (
                    <div key={drv} className="p-4 rounded-xl rq-card-elevated flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {drv}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {idx === 0 && activeProfile.driverName === drv
                            ? 'Current Assigned Operator'
                            : 'Previous Operator'}
                        </p>
                      </div>
                      <CheckCircle2
                        className={`w-4 h-4 ${
                          idx === 0 && activeProfile.driverName === drv
                            ? 'text-emerald-500'
                            : 'text-slate-400'
                        }`}
                      />
                    </div>
                  ))
                )}
              </div>
            )}

            {historyTab === 'deliveries' && (
              <div className="space-y-3">
                {activeProfile.deliveryHistory.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                    No delivery runs recorded for {activeProfile.id}.
                  </p>
                ) : (
                  activeProfile.deliveryHistory.map((del) => (
                    <div
                      key={del.id}
                      className="p-4 rounded-xl rq-card-elevated flex items-center justify-between"
                    >
                      <div>
                        <p className="text-xs font-semibold text-slate-900 dark:text-white">
                          <span className="font-mono text-cyan-500 mr-2">{del.id}</span>
                          {del.lane}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                          {del.date}
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        {del.status}
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        {/* Assign Driver Modal */}
        {showAssignDriverModal && (
          <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-6">
            <div className="rq-card rounded-2xl w-full max-w-md p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-3">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Assign Driver to {activeProfile.id}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowAssignDriverModal(false)}
                  className="text-slate-400 hover:text-slate-900 dark:hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Select Certified Operator
                </label>
                <select
                  value={assignDriverValue}
                  onChange={(e) => setAssignDriverValue(e.target.value)}
                  className="w-full h-10 px-3 text-sm rounded-lg rq-input"
                >
                  <option value="">Unassigned (Stage at Hub)</option>
                  {drivers.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name} ({d.licenseClass} · {d.homeHubCode})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAssignDriverModal(false)}
                  className="px-4 py-2 text-xs font-medium rounded-lg rq-card-elevated text-slate-600 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const cleanName = assignDriverValue.trim() || null;
                    onUpdateVehicle({
                      ...activeProfile,
                      driverName: cleanName,
                      assignedDriversHistory:
                        cleanName && !activeProfile.assignedDriversHistory.includes(cleanName)
                          ? [cleanName, ...activeProfile.assignedDriversHistory]
                          : activeProfile.assignedDriversHistory,
                    });
                    setShowAssignDriverModal(false);
                    notify(
                      cleanName
                        ? `Assigned ${cleanName} to ${activeProfile.id}.`
                        : `Cleared driver assignment on ${activeProfile.id}.`
                    );
                  }}
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white"
                >
                  Confirm Assignment
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Quick Schedule Maintenance Modal */}
        {showQuickMaintModal && (
          <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-6">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onScheduleMaintenance({
                  id: `MNT-${3110 + maintenanceOrders.length}`,
                  vehicleId: activeProfile.id,
                  vehicleModel: `${activeProfile.manufacturer} ${activeProfile.makeModel}`,
                  registrationNumber: activeProfile.registrationNumber,
                  category: maintCategory,
                  serviceType: maintService,
                  description: `Scheduled ${maintCategory.toLowerCase()} service for ${activeProfile.id}.`,
                  identifiedProblem: 'Preventive inspection scheduled from Vehicle Profile.',
                  recommendedRepair: maintService,
                  requiredParts: ['Standard Inspection Kit'],
                  hubCode: activeProfile.homeHubCode,
                  scheduledDate: maintDate,
                  nextServiceDate: '2027-06-15',
                  odometerAtService: activeProfile.odometerMiles,
                  estimatedCostUsd: Number(maintCost) || 500,
                  priority: 'Scheduled',
                  technician: 'R. Alvarez',
                });
                setShowQuickMaintModal(false);
                notify(`Scheduled ${maintCategory} service for ${activeProfile.id}.`);
              }}
              className="rq-card rounded-2xl w-full max-w-md p-6 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-3">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Schedule Service · {activeProfile.id}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowQuickMaintModal(false)}
                  className="text-slate-400 hover:text-slate-900 dark:hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Maintenance Category
                </label>
                <select
                  value={maintCategory}
                  onChange={(e) => setMaintCategory(e.target.value as MaintenanceCategory)}
                  className="w-full h-9 px-3 text-sm rounded-lg rq-input"
                >
                  {[
                    'Engine Maintenance',
                    'Tire Maintenance',
                    'Brake System',
                    'Transmission & Gearbox',
                    'Electrical System',
                    'Cooling System',
                    'Suspension & Steering',
                  ].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Service Description
                </label>
                <input
                  type="text"
                  value={maintService}
                  onChange={(e) => setMaintService(e.target.value)}
                  className="w-full h-9 px-3 text-sm rounded-lg rq-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Scheduled Date
                  </label>
                  <input
                    type="date"
                    value={maintDate}
                    onChange={(e) => setMaintDate(e.target.value)}
                    className="w-full h-9 px-3 text-sm font-mono rounded-lg rq-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Est. Cost ($)
                  </label>
                  <input
                    type="number"
                    value={maintCost}
                    onChange={(e) => setMaintCost(Number(e.target.value))}
                    className="w-full h-9 px-3 text-sm font-mono rounded-lg rq-input"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowQuickMaintModal(false)}
                  className="px-4 py-2 text-xs font-medium rounded-lg rq-card-elevated text-slate-600 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white"
                >
                  Schedule Service
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Quick Record Fuel Modal */}
        {showQuickFuelModal && (
          <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-6">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const isEv = activeProfile.fuelType === 'Electric';
                onAddFuelTx({
                  id: `FUL-${7730 + fuelTransactions.length}`,
                  vehicleId: activeProfile.id,
                  driverName: activeProfile.driverName ?? 'Fleet Operator',
                  stationCity: fuelCity,
                  fuelType: isEv ? 'DC Fast Charge (kWh)' : 'Ultra-Low Sulfur Diesel',
                  volumeUnits: Number(fuelVolume) || 90,
                  unitLabel: isEv ? 'kWh' : 'gal',
                  totalCostUsd: Number(fuelCost) || 350,
                  efficiencyMpg: activeProfile.avgMpgOrMpge,
                  timestamp: 'Just Now',
                });
                setShowQuickFuelModal(false);
                notify(`Logged fuel record for ${activeProfile.id}.`);
              }}
              className="rq-card rounded-2xl w-full max-w-md p-6 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-3">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Record Fuel · {activeProfile.id}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowQuickFuelModal(false)}
                  className="text-slate-400 hover:text-slate-900 dark:hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Station Location
                </label>
                <input
                  type="text"
                  value={fuelCity}
                  onChange={(e) => setFuelCity(e.target.value)}
                  className="w-full h-9 px-3 text-sm rounded-lg rq-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Volume ({activeProfile.fuelType === 'Electric' ? 'kWh' : 'gal'})
                  </label>
                  <input
                    type="number"
                    value={fuelVolume}
                    onChange={(e) => setFuelVolume(Number(e.target.value))}
                    className="w-full h-9 px-3 text-sm font-mono rounded-lg rq-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Total Cost ($)
                  </label>
                  <input
                    type="number"
                    value={fuelCost}
                    onChange={(e) => setFuelCost(Number(e.target.value))}
                    className="w-full h-9 px-3 text-sm font-mono rounded-lg rq-input"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowQuickFuelModal(false)}
                  className="px-4 py-2 text-xs font-medium rounded-lg rq-card-elevated text-slate-600 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white"
                >
                  Save Fuel Log
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // RENDER MAIN VEHICLE CATALOG (GALLERY + TABLE)
  // ---------------------------------------------------------------------------
  return (
    <div className="space-y-6">
      {actionFeedback && (
        <div className="rq-card border-emerald-500/40 bg-emerald-500/10 rounded-xl px-5 py-3 flex items-center justify-between">
          <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            {actionFeedback}
          </span>
          <button
            type="button"
            onClick={() => setActionFeedback(null)}
            className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* KPI Gradient Row */}
      <div className="grid grid-cols-4 gap-5">
        <div className="rq-kpi-blue rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Total Fleet Catalog
            </span>
            <div className="p-2 rounded-lg bg-blue-500/15">
              <Truck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {vehicles.length} Units
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Across 9 specialized fleet categories
          </p>
        </div>

        <div className="rq-kpi-emerald rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Active &amp; Ready
            </span>
            <div className="p-2 rounded-lg bg-emerald-500/15">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {vehicles.filter((v) => v.status !== 'Maintenance').length}
          </p>
          <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1">
            {vehicles.filter((v) => v.status === 'In Transit').length} currently in transit
          </p>
        </div>

        <div className="rq-kpi-cyan rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              EV &amp; Hybrid Fleet
            </span>
            <div className="p-2 rounded-lg bg-cyan-500/15">
              <Zap className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            </div>
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {vehicles.filter((v) => v.fuelType === 'Electric' || v.fuelType === 'Hybrid').length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Zero-emission &amp; hybrid command units
          </p>
        </div>

        <div className="rq-kpi-amber rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Condition Alerts
            </span>
            <div className="p-2 rounded-lg bg-amber-500/15">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            </div>
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {attentionCount} Units
          </p>
          <p className="text-xs text-amber-700 dark:text-amber-400 mt-1">
            Systems marked Needs attention or Critical
          </p>
        </div>
      </div>

      {/* Category Filter Strip + Controls */}
      <div className="rq-card rounded-xl p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {(['All', ...VEHICLE_CATEGORIES] as const).map((cat) => {
              const count =
                cat === 'All'
                  ? vehicles.length
                  : vehicles.filter((v) => v.category === cat).length;
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                    active
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'rq-card-elevated text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span>{cat}</span>
                  <span
                    className={`font-mono text-[10.5px] ${
                      active ? 'text-blue-100' : 'text-slate-400'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'All' | VehicleOperationalStatus)
              }
              className="h-8 px-2.5 text-xs rounded-lg rq-input"
            >
              <option value="All">All Statuses</option>
              <option value="In Transit">In Transit</option>
              <option value="Available">Available</option>
              <option value="Charging">Charging</option>
              <option value="Maintenance">Maintenance</option>
            </select>

            <div className="flex items-center rq-card-elevated p-0.5 rounded-lg">
              <button
                type="button"
                onClick={() => setViewMode('gallery')}
                className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                  viewMode === 'gallery'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Gallery</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                  viewMode === 'table'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>Table</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onRequestRegister ?? openAddModal}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white text-xs font-semibold rounded-lg shadow-xs transition-all whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Vehicle</span>
            </button>
          </div>
        </div>
      </div>

      {/* Visual Gallery View */}
      {viewMode === 'gallery' ? (
        <div className="grid grid-cols-3 gap-5">
          {filtered.map((v) => {
            const hasCritical = Object.values(v.conditions).some((c) => c === 'Critical');
            const hasWarn = Object.values(v.conditions).some((c) => c === 'Needs attention');

            return (
              <div
                key={v.id}
                onClick={() => setActiveProfileId(v.id)}
                className="rq-card rounded-xl overflow-hidden cursor-pointer hover:border-blue-500/60 hover:-translate-y-0.5 transition-all flex flex-col justify-between group"
              >
                <div>
                  <div className="relative h-44 overflow-hidden border-b border-slate-200 dark:border-slate-700/80">
                    <VehicleVisual
                      category={v.category}
                      customImageUrl={v.customImageUrl}
                      alt={`${v.manufacturer} ${v.makeModel}`}
                      className="w-full h-full group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent" />

                    <div className="absolute top-3 left-3 flex items-center gap-2">
                      <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-slate-950/85 text-white border border-slate-700">
                        {v.id}
                      </span>
                      <span className="font-mono text-[11px] px-2 py-1 rounded-md bg-slate-950/70 text-cyan-300 border border-slate-700/70">
                        {v.registrationNumber}
                      </span>
                    </div>

                    <div className="absolute top-3 right-3">
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-1 rounded-md backdrop-blur-xs ${getStatusBadgeClasses(
                          v.status
                        )}`}
                      >
                        {v.status}
                      </span>
                    </div>

                    <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between">
                      <div>
                        <span className="text-[11px] font-medium text-cyan-300 block">
                          {v.category} · {v.homeHubCode}
                        </span>
                        <h3 className="text-sm font-bold text-white truncate max-w-[260px]">
                          {v.year} {v.manufacturer} {v.makeModel}
                        </h3>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 space-y-3.5">
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="p-2.5 rounded-lg rq-card-elevated">
                        <span className="text-slate-500 dark:text-slate-400 block text-[11px]">
                          Assigned Driver
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-white truncate block mt-0.5">
                          {v.driverName ?? 'Unassigned'}
                        </span>
                      </div>
                      <div className="p-2.5 rounded-lg rq-card-elevated">
                        <span className="text-slate-500 dark:text-slate-400 block text-[11px]">
                          Fuel &amp; Economy
                        </span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white block mt-0.5">
                          {v.fuelType} · {v.fuelOrBatteryPct}%
                        </span>
                      </div>
                      <div className="p-2.5 rounded-lg rq-card-elevated">
                        <span className="text-slate-500 dark:text-slate-400 block text-[11px]">
                          Odometer Mileage
                        </span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white block mt-0.5">
                          {v.odometerMiles.toLocaleString()} mi
                        </span>
                      </div>
                      <div className="p-2.5 rounded-lg rq-card-elevated">
                        <span className="text-slate-500 dark:text-slate-400 block text-[11px]">
                          Last Maintenance
                        </span>
                        <span className="font-mono font-semibold text-slate-900 dark:text-white block mt-0.5">
                          {v.lastMaintenanceDate}
                        </span>
                      </div>
                    </div>

                    {/* 7-System Mini Health Bar */}
                    <div className="pt-2.5 border-t border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        {CONDITION_SYSTEMS.map((sys) => {
                          const h = v.conditions[sys.key] ?? 'Healthy';
                          const st = getConditionStyles(h);
                          return (
                            <span
                              key={sys.key}
                              title={`${sys.label}: ${h}`}
                              className={`w-2.5 h-2.5 rounded-full ${st.dot}`}
                            />
                          );
                        })}
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 ml-1">
                          {hasCritical
                            ? 'Critical check'
                            : hasWarn
                              ? 'Attention needed'
                              : 'All 7 systems healthy'}
                        </span>
                      </div>

                      <span className="text-xs font-semibold text-blue-600 dark:text-cyan-400 group-hover:underline">
                        Open Profile →
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Table View */
        <div className="rq-card rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100/80 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-500 dark:text-slate-300">
                  <th className="py-3 px-4">Unit &amp; Reg #</th>
                  <th className="py-3 px-4">Category &amp; Model</th>
                  <th className="py-3 px-4">Driver</th>
                  <th className="py-3 px-4">Fuel / Mileage</th>
                  <th className="py-3 px-4">Last Service</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {filtered.map((v) => (
                  <tr
                    key={v.id}
                    onClick={() => setActiveProfileId(v.id)}
                    className="cursor-pointer hover:bg-slate-100/60 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="font-mono font-bold text-slate-900 dark:text-white block">
                        {v.id}
                      </span>
                      <span className="font-mono text-[11px] text-cyan-600 dark:text-cyan-400">
                        {v.registrationNumber}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {v.year} {v.manufacturer} {v.makeModel}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {v.category} · {v.homeHubCode}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300">
                      {v.driverName ?? 'Unassigned'}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700 dark:text-slate-200">
                      {v.fuelType} ({v.fuelOrBatteryPct}%) · {v.odometerMiles.toLocaleString()} mi
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                      {v.lastMaintenanceDate}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded-md ${getStatusBadgeClasses(
                          v.status
                        )}`}
                      >
                        {v.status}
                      </span>
                    </td>
                    <td
                      className="py-3 px-4 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveProfileId(v.id)}
                        className="px-2.5 py-1 text-xs font-medium bg-blue-600/15 text-blue-600 dark:text-cyan-400 hover:bg-blue-600/25 rounded-md mr-2"
                      >
                        Profile
                      </button>
                      <select
                        aria-label={`Change status for ${v.id}`}
                        value={v.status}
                        onChange={(e) =>
                          onUpdateVehicleStatus(v.id, e.target.value as VehicleOperationalStatus)
                        }
                        className="h-7 px-2 text-xs rounded-md rq-input"
                      >
                        <option value="Available">Available</option>
                        <option value="In Transit">In Transit</option>
                        <option value="Charging">Charging</option>
                        <option value="Maintenance">Maintenance</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Enhanced Add / Edit Vehicle Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-6">
          <form
            onSubmit={handleSubmitVehicleForm}
            className="rq-card rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto p-6 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {editingVehicle
                    ? `Edit Vehicle Profile · ${editingVehicle.id}`
                    : 'Register New Fleet Vehicle'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Upload a vehicle photo, specify category and registration details, and assign an operator
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-12 gap-6">
              {/* Left: Photo Upload & Preview */}
              <div className="col-span-5 space-y-3">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Vehicle Visual / Custom Photo
                </label>
                <div className="relative h-52 rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700">
                  <VehicleVisual
                    category={formCategory}
                    customImageUrl={formImageUrl}
                    alt="Vehicle preview"
                    className="w-full h-full"
                  />
                  {!formImageUrl && (
                    <span className="absolute bottom-2.5 left-2.5 text-[11px] font-mono bg-slate-950/80 text-slate-200 px-2 py-0.5 rounded">
                      Default {formCategory} visual
                    </span>
                  )}
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageFile}
                  className="hidden"
                />

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-blue-600/15 border border-blue-500/30 text-blue-600 dark:text-cyan-400 hover:bg-blue-600/25 text-xs font-semibold transition-colors"
                  >
                    <ImagePlus className="w-4 h-4" />
                    <span>{formImageUrl ? 'Replace Photo' : 'Upload Vehicle Image'}</span>
                  </button>
                  {formImageUrl && (
                    <button
                      type="button"
                      onClick={() => setFormImageUrl(undefined)}
                      className="flex items-center gap-1 py-2 px-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-semibold"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Supports JPG, PNG, WebP up to 5 MB. Preview updates immediately.
                </p>
                {imageError && (
                  <p className="text-xs text-rose-500 font-medium">{imageError}</p>
                )}
              </div>

              {/* Right: Metadata Form */}
              <div className="col-span-7 grid grid-cols-2 gap-3.5 text-xs">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Unit ID
                  </label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingVehicle)}
                    value={formId}
                    onChange={(e) => setFormId(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg font-mono rq-input disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Registration Number
                  </label>
                  <input
                    type="text"
                    required
                    value={formReg}
                    onChange={(e) => setFormReg(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg font-mono rq-input"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as VehicleCategory)}
                    className="w-full h-9 px-3 rounded-lg rq-input"
                  >
                    {VEHICLE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Manufacturer
                  </label>
                  <input
                    type="text"
                    value={formManufacturer}
                    onChange={(e) => setFormManufacturer(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg rq-input"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Model
                  </label>
                  <input
                    type="text"
                    value={formModel}
                    onChange={(e) => setFormModel(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg rq-input"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Year
                  </label>
                  <input
                    type="number"
                    value={formYear}
                    onChange={(e) => setFormYear(Number(e.target.value))}
                    className="w-full h-9 px-3 rounded-lg font-mono rq-input"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Fuel Type
                  </label>
                  <select
                    value={formFuelType}
                    onChange={(e) =>
                      setFormFuelType(e.target.value as FleetVehicle['fuelType'])
                    }
                    className="w-full h-9 px-3 rounded-lg rq-input"
                  >
                    <option value="Diesel">Diesel</option>
                    <option value="Electric">Electric</option>
                    <option value="Hybrid">Hybrid</option>
                    <option value="Gasoline">Gasoline</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Transmission
                  </label>
                  <input
                    type="text"
                    value={formTransmission}
                    onChange={(e) => setFormTransmission(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg rq-input"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Odometer Mileage
                  </label>
                  <input
                    type="number"
                    value={formOdometer}
                    onChange={(e) => setFormOdometer(Number(e.target.value))}
                    className="w-full h-9 px-3 rounded-lg font-mono rq-input"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Home Hub &amp; Availability
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={formHub}
                      onChange={(e) => setFormHub(e.target.value)}
                      className="flex-1 h-9 px-2 rounded-lg font-mono rq-input"
                    >
                      {HUB_CODES.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                    <select
                      value={formStatus}
                      onChange={(e) =>
                        setFormStatus(e.target.value as VehicleOperationalStatus)
                      }
                      className="flex-1 h-9 px-2 rounded-lg rq-input"
                    >
                      <option value="Available">Available</option>
                      <option value="In Transit">In Transit</option>
                      <option value="Charging">Charging</option>
                      <option value="Maintenance">Maintenance</option>
                    </select>
                  </div>
                </div>
                <div className="col-span-2">
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Driver Assignment
                  </label>
                  <select
                    value={formDriver}
                    onChange={(e) => setFormDriver(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg rq-input"
                  >
                    <option value="">Unassigned (Stage at Depot)</option>
                    {drivers.map((d) => (
                      <option key={d.id} value={d.name}>
                        {d.name} ({d.licenseClass} · {d.homeHubCode})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    VIN
                  </label>
                  <input
                    type="text"
                    value={formVin}
                    onChange={(e) => setFormVin(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg font-mono rq-input"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 text-xs font-medium rounded-lg rq-card-elevated text-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-semibold rounded-lg bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white"
              >
                {editingVehicle ? 'Save Vehicle Changes' : 'Register Fleet Vehicle'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
