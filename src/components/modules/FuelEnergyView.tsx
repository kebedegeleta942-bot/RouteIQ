import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BatteryCharging,
  Bell,
  CheckCircle2,
  DollarSign,
  Download,
  Edit3,
  FileText,
  Fuel,
  Gauge,
  ImagePlus,
  LayoutDashboard,
  Layers,
  MapPin,
  PlugZap,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  AppNotification,
  ChargingSessionStatus,
  EnergyAlertCategory,
  EnergyFuelGrade,
  EnergyManagementAlert,
  EvBatteryMonitorRecord,
  EvChargingSession,
  EvChargingStation,
  FleetVehicle,
  FuelTransaction,
  HybridVehicleEnergyRecord,
} from '../../types/routeiq';
import {
  INITIAL_ENERGY_ALERTS,
  INITIAL_EV_BATTERIES,
  INITIAL_EV_SESSIONS,
  INITIAL_EV_STATIONS,
  INITIAL_HYBRID_ENERGY,
} from '../../data/mockLogisticsData';
import {
  EnergyCostComparisonSection,
  EnergyDashboardCharts,
  FuelTypesGallerySection,
} from './FuelEnergyCharts';
import {
  EvBatteryMonitorSection,
  EvChargingManagementSection,
  EvStationManagementSection,
  HybridVehiclesSection,
} from './EvAndHybridSection';

type FuelEnergyTab =
  | 'dashboard'
  | 'fuel-types'
  | 'ev-charging'
  | 'stations'
  | 'batteries'
  | 'hybrids'
  | 'records'
  | 'analytics'
  | 'alerts';

const ALL_FUEL_GRADES: EnergyFuelGrade[] = [
  'Petrol',
  'Premium Petrol',
  'Diesel',
  'Ultra-Low Sulfur Diesel',
  'LPG',
  'CNG',
  'DC Fast Charge (kWh)',
  'Level 2 AC (kWh)',
];

const ALERT_CATEGORIES: EnergyAlertCategory[] = [
  'Low Fuel',
  'Unusual Consumption',
  'Efficiency Decline',
  'Low EV Battery',
  'Session Interrupted',
  'Station Fault',
  'High Charging Cost',
];

interface FuelEnergyViewProps {
  transactions: FuelTransaction[];
  vehicles: FleetVehicle[];
  onAddTransaction: (tx: FuelTransaction) => void;
  onUpdateTransaction: (tx: FuelTransaction) => void;
  onDeleteTransaction: (id: string) => void;
  onPushNotification?: (notif: AppNotification) => void;
}

export const FuelEnergyView: React.FC<FuelEnergyViewProps> = ({
  transactions,
  vehicles,
  onAddTransaction,
  onUpdateTransaction,
  onDeleteTransaction,
  onPushNotification,
}) => {
  const [activeTab, setActiveTab] = useState<FuelEnergyTab>('dashboard');

  // EV Charging, Stations, Battery, Hybrid & Alert frontend simulation state
  const [stations, setStations] = useState<EvChargingStation[]>(INITIAL_EV_STATIONS);
  const [sessions, setSessions] = useState<EvChargingSession[]>(INITIAL_EV_SESSIONS);
  const [batteries, setBatteries] = useState<EvBatteryMonitorRecord[]>(INITIAL_EV_BATTERIES);
  const [hybrids, setHybrids] = useState<HybridVehicleEnergyRecord[]>(INITIAL_HYBRID_ENERGY);
  const [alerts, setAlerts] = useState<EnergyManagementAlert[]>(INITIAL_ENERGY_ALERTS);
  const [autoSimulating, setAutoSimulating] = useState(false);

  // Records tab filter / sort / modal state
  const [recordMode, setRecordMode] = useState<'All' | 'Fuel' | 'Electricity'>('All');
  const [recordSearch, setRecordSearch] = useState('');
  const [recordFuelFilter, setRecordFuelFilter] = useState<'All' | EnergyFuelGrade>('All');
  const [recordSort, setRecordSort] = useState<'newest' | 'cost' | 'volume' | 'efficiency'>('newest');
  const [showRecordModal, setShowRecordModal] = useState(false);
  const [editingRecord, setEditingRecord] = useState<FuelTransaction | null>(null);
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const receiptInputRef = useRef<HTMLInputElement | null>(null);

  // Alert filter & banner confirmation
  const [alertCategoryFilter, setAlertCategoryFilter] = useState<'All' | EnergyAlertCategory>('All');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [recordForm, setRecordForm] = useState<{
    vehicleId: string;
    fuelType: EnergyFuelGrade;
    quantity: number;
    unitPriceUsd: number;
    totalCostUsd: number;
    stationCity: string;
    odometerMiles: number;
    date: string;
    paymentMethod: NonNullable<FuelTransaction['paymentMethod']>;
    receiptImageUrl: string;
  }>({
    vehicleId: vehicles[0]?.id ?? 'TRK-882',
    fuelType: 'Diesel',
    quantity: 180,
    unitPriceUsd: 1.02,
    totalCostUsd: 184,
    stationCity: 'Columbus Hub Forecourt · Columbus, OH',
    odometerMiles: 142950,
    date: '2026-12-10',
    paymentMethod: 'Fleet Card',
    receiptImageUrl: '',
  });

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3400);
  };

  // Simulated Charging Step Helper
  const stepChargingSimulation = () => {
    setSessions((prev) =>
      prev.map((sess) => {
        if (sess.status !== 'Charging') return sess;
        const nextPct = Math.min(sess.targetBatteryPct, sess.currentBatteryPct + 5);
        const addedKwh = Number(((sess.maxRateKw / 180) * 6.4).toFixed(1));
        const nextDelivered = Number((sess.energyDeliveredKwh + addedKwh).toFixed(1));
        const nextCost = Number((sess.chargingCostUsd + addedKwh * 0.33).toFixed(2));
        const isDone = nextPct >= sess.targetBatteryPct;

        // Sync simulated battery record too
        setBatteries((bPrev) =>
          bPrev.map((b) =>
            b.vehicleId === sess.vehicleId
              ? {
                  ...b,
                  currentPct: nextPct,
                  chargingStatus: isDone ? 'Completed' : 'Charging',
                  lastChargingSession: `${sess.startTime} at ${sess.stationId} (${nextDelivered} kWh)`,
                }
              : b
          )
        );

        return {
          ...sess,
          currentBatteryPct: nextPct,
          energyDeliveredKwh: nextDelivered,
          chargingCostUsd: nextCost,
          status: isDone ? 'Completed' : 'Charging',
          estimatedCompletionTime: isDone ? 'Completed' : sess.estimatedCompletionTime,
        };
      })
    );
  };

  useEffect(() => {
    if (!autoSimulating) return;
    const timer = window.setInterval(() => {
      stepChargingSimulation();
    }, 2400);
    return () => window.clearInterval(timer);
  }, [autoSimulating]);

  // Dashboard KPI aggregations
  const dashboardStats = useMemo(() => {
    const fuelEntries = transactions.filter((t) => t.unitLabel !== 'kWh');
    const elecEntries = transactions.filter((t) => t.unitLabel === 'kWh');

    const totalLiters = fuelEntries.reduce(
      (sum, t) => sum + (t.litersQuantity ?? t.volumeUnits * 3.785),
      0
    );
    const totalGallons = totalLiters / 3.785;
    const totalKwhLedger = elecEntries.reduce((sum, t) => sum + t.volumeUnits, 0);
    const totalKwhSessions = sessions.reduce((sum, s) => sum + s.energyDeliveredKwh, 0);
    const totalElectricityKwh = totalKwhLedger + totalKwhSessions;

    const totalExpenses =
      transactions.reduce((sum, t) => sum + t.totalCostUsd, 0) +
      sessions.reduce((sum, s) => sum + s.chargingCostUsd, 0);

    const avgEfficiency =
      transactions.reduce((sum, t) => sum + t.efficiencyMpg, 0) /
      Math.max(1, transactions.length);

    const activeChargingCount = sessions.filter(
      (s) => s.status === 'Charging' || s.status === 'Connected'
    ).length;

    const conventionalCount = vehicles.filter(
      (v) =>
        v.fuelType === 'Diesel' ||
        v.fuelType === 'Petrol' ||
        v.fuelType === 'Gasoline' ||
        v.fuelType === 'LPG' ||
        v.fuelType === 'CNG'
    ).length;
    const hybridCount = vehicles.filter((v) => v.fuelType === 'Hybrid').length;
    const evCount = vehicles.filter((v) => v.fuelType === 'Electric').length;

    return {
      totalLiters,
      totalGallons,
      totalElectricityKwh,
      totalExpenses,
      avgEfficiency,
      totalSessions: sessions.length,
      activeChargingCount,
      conventionalCount,
      hybridCount,
      evCount,
    };
  }, [transactions, sessions, vehicles]);

  // Records Filtering & Sorting
  const filteredRecords = useMemo(() => {
    const q = recordSearch.trim().toLowerCase();
    const list = transactions.filter((tx) => {
      const isElec = tx.unitLabel === 'kWh';
      if (recordMode === 'Fuel' && isElec) return false;
      if (recordMode === 'Electricity' && !isElec) return false;
      if (recordFuelFilter !== 'All' && tx.fuelType !== recordFuelFilter) return false;
      if (!q) return true;
      return (
        tx.id.toLowerCase().includes(q) ||
        tx.vehicleId.toLowerCase().includes(q) ||
        tx.driverName.toLowerCase().includes(q) ||
        tx.stationCity.toLowerCase().includes(q) ||
        tx.fuelType.toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    if (recordSort === 'cost') sorted.sort((a, b) => b.totalCostUsd - a.totalCostUsd);
    else if (recordSort === 'volume') sorted.sort((a, b) => b.volumeUnits - a.volumeUnits);
    else if (recordSort === 'efficiency') sorted.sort((a, b) => b.efficiencyMpg - a.efficiencyMpg);
    return sorted;
  }, [transactions, recordMode, recordFuelFilter, recordSearch, recordSort]);

  const openAddRecordModal = (presetVehicleId?: string, presetGrade?: EnergyFuelGrade) => {
    setEditingRecord(null);
    setReceiptError(null);
    const vId = presetVehicleId ?? vehicles[0]?.id ?? 'TRK-882';
    const veh = vehicles.find((v) => v.id === vId);
    const grade: EnergyFuelGrade =
      presetGrade ??
      (veh?.fuelType === 'Electric'
        ? 'DC Fast Charge (kWh)'
        : veh?.fuelType === 'Petrol'
          ? 'Petrol'
          : veh?.fuelType === 'LPG'
            ? 'LPG'
            : veh?.fuelType === 'CNG'
              ? 'CNG'
              : 'Diesel');
    const isElec = grade.includes('kWh');
    const qty = isElec ? 85 : 140;
    const price = isElec ? 0.32 : 1.02;
    setRecordForm({
      vehicleId: vId,
      fuelType: grade,
      quantity: qty,
      unitPriceUsd: price,
      totalCostUsd: Math.round(qty * price),
      stationCity: isElec ? 'CHI-01 Depot EV Hub · Chicago, IL' : 'Columbus Fleet Plaza · Columbus, OH',
      odometerMiles: veh?.odometerMiles ?? 120000,
      date: '2026-12-10',
      paymentMethod: isElec ? 'Depot Account' : 'Fleet Card',
      receiptImageUrl: '',
    });
    setShowRecordModal(true);
  };

  const openEditRecordModal = (tx: FuelTransaction) => {
    setEditingRecord(tx);
    setReceiptError(null);
    const isElec = tx.unitLabel === 'kWh';
    const qty = isElec ? tx.volumeUnits : tx.litersQuantity ?? Math.round(tx.volumeUnits * 3.785);
    const price = tx.unitPriceUsd ?? Number((tx.totalCostUsd / Math.max(1, qty)).toFixed(2));
    setRecordForm({
      vehicleId: tx.vehicleId,
      fuelType: tx.fuelType,
      quantity: Number(qty.toFixed(1)),
      unitPriceUsd: price,
      totalCostUsd: tx.totalCostUsd,
      stationCity: tx.stationCity,
      odometerMiles: tx.odometerMiles ?? 110000,
      date: tx.date ?? '2026-12-10',
      paymentMethod: tx.paymentMethod ?? 'Fleet Card',
      receiptImageUrl: tx.receiptImageUrl ?? '',
    });
    setShowRecordModal(true);
  };

  const handleReceiptUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setReceiptError('Please upload a JPG, PNG, or WebP receipt image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setReceiptError('Receipt image must be under 5 MB.');
      return;
    }
    setReceiptError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRecordForm((f) => ({ ...f, receiptImageUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveRecord = (e: React.FormEvent) => {
    e.preventDefault();
    const veh = vehicles.find((v) => v.id === recordForm.vehicleId);
    const isElec = recordForm.fuelType.includes('kWh');
    const isHybrid = veh?.fuelType === 'Hybrid';
    const energyCategory: FuelTransaction['energyCategory'] = isHybrid
      ? isElec
        ? 'Hybrid Electric'
        : 'Hybrid Fuel'
      : isElec
        ? 'Electricity'
        : 'Fuel';

    const liters = isElec ? undefined : Number(recordForm.quantity);
    const payload: FuelTransaction = {
      id: editingRecord ? editingRecord.id : `FUL-${7722 + transactions.length}`,
      vehicleId: recordForm.vehicleId,
      driverName: veh?.driverName ?? 'Fleet Driver',
      stationCity: recordForm.stationCity.trim() || 'Chicago, IL',
      fuelType: recordForm.fuelType,
      volumeUnits: Number(recordForm.quantity),
      unitLabel: isElec ? 'kWh' : 'L',
      litersQuantity: liters,
      unitPriceUsd: Number(recordForm.unitPriceUsd),
      totalCostUsd: Number(recordForm.totalCostUsd),
      efficiencyMpg: veh?.avgMpgOrMpge ?? 7.4,
      odometerMiles: Number(recordForm.odometerMiles),
      date: recordForm.date,
      paymentMethod: recordForm.paymentMethod,
      receiptImageUrl: recordForm.receiptImageUrl || undefined,
      energyCategory,
      timestamp: editingRecord ? editingRecord.timestamp : `${recordForm.date} · Logged`,
      flaggedAnomaly: editingRecord?.flaggedAnomaly,
    };

    if (editingRecord) {
      onUpdateTransaction(payload);
      showToast(`Updated ${payload.id} (${payload.fuelType})`);
    } else {
      onAddTransaction(payload);
      if (isHybrid) {
        setHybrids((prev) =>
          prev.map((h) =>
            h.vehicleId === payload.vehicleId
              ? {
                  ...h,
                  fuelConsumptionLiters: isElec
                    ? h.fuelConsumptionLiters
                    : Number((h.fuelConsumptionLiters + payload.volumeUnits).toFixed(1)),
                  electricityConsumptionKwh: isElec
                    ? Number((h.electricityConsumptionKwh + payload.volumeUnits).toFixed(1))
                    : h.electricityConsumptionKwh,
                  fuelExpenseUsd: isElec ? h.fuelExpenseUsd : h.fuelExpenseUsd + payload.totalCostUsd,
                  electricExpenseUsd: isElec
                    ? h.electricExpenseUsd + payload.totalCostUsd
                    : h.electricExpenseUsd,
                }
              : h
          )
        );
      }
      showToast(`Logged ${payload.id} for ${payload.vehicleId}`);
    }
    setShowRecordModal(false);
    setEditingRecord(null);
  };

  const handleExportCsv = () => {
    const header = [
      'ID',
      'Date',
      'Vehicle',
      'Driver',
      'Station',
      'EnergyType',
      'Quantity',
      'Unit',
      'UnitPriceUSD',
      'TotalCostUSD',
      'Odometer',
      'PaymentMethod',
      'EfficiencyMPG',
    ];
    const rows = filteredRecords.map((r) => [
      r.id,
      r.date ?? r.timestamp,
      r.vehicleId,
      `"${r.driverName}"`,
      `"${r.stationCity}"`,
      `"${r.fuelType}"`,
      r.unitLabel === 'kWh' ? r.volumeUnits : r.litersQuantity ?? r.volumeUnits,
      r.unitLabel,
      r.unitPriceUsd ?? '',
      r.totalCostUsd,
      r.odometerMiles ?? '',
      r.paymentMethod ?? '',
      r.efficiencyMpg,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'routeiq-fuel-energy-records.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredRecords.length} energy records to CSV`);
  };

  const handleUpdateSessionStatus = (id: string, status: ChargingSessionStatus) => {
    setSessions((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        const pct = status === 'Completed' ? s.targetBatteryPct : s.currentBatteryPct;
        return {
          ...s,
          status,
          currentBatteryPct: pct,
          estimatedCompletionTime:
            status === 'Completed'
              ? 'Completed'
              : status === 'Fault Detected'
                ? 'Fault Hold'
                : status === 'Interrupted'
                  ? 'Paused'
                  : '25 mins',
        };
      })
    );
    showToast(`Session ${id} updated to ${status}`);
  };

  const handleUpdateBatteryLevel = (vehicleId: string, newPct: number) => {
    setBatteries((prev) =>
      prev.map((b) => (b.vehicleId === vehicleId ? { ...b, currentPct: newPct } : b))
    );
  };

  const handleAcknowledgeAlert = (id: string) => {
    setAlerts((prev) =>
      prev.map((a) => (a.id === id ? { ...a, acknowledged: !a.acknowledged } : a))
    );
  };

  const handlePushAlertNotification = (alert: EnergyManagementAlert) => {
    onPushNotification?.({
      id: `NOTIF-${Date.now().toString().slice(-4)}`,
      category: 'Fuel & Billing',
      severity: alert.severity === 'Critical' ? 'High' : alert.severity === 'Warning' ? 'Medium' : 'Info',
      title: alert.title,
      message: alert.description,
      timestamp: 'Just Now',
      read: false,
      targetSection: 'fuel',
    });
    handleAcknowledgeAlert(alert.id);
    showToast(`Dispatched "${alert.category}" notification to Command Center`);
  };

  const unacknowledgedAlerts = alerts.filter((a) => !a.acknowledged).length;

  const subTabs: Array<{
    id: FuelEnergyTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'dashboard', label: 'Energy Dashboard', icon: LayoutDashboard },
    { id: 'fuel-types', label: 'Fuel Types', icon: Fuel },
    { id: 'ev-charging', label: 'EV Charging', icon: PlugZap },
    { id: 'stations', label: 'Charging Stations', icon: MapPin },
    { id: 'batteries', label: 'EV Batteries', icon: BatteryCharging },
    { id: 'hybrids', label: 'Hybrid Fleet', icon: Layers },
    { id: 'records', label: 'Fuel & Energy Records', icon: FileText },
    { id: 'analytics', label: 'Cost & Comparison', icon: BarChart3 },
    { id: 'alerts', label: 'Energy Alerts', icon: Bell, badge: unacknowledgedAlerts },
  ];

  return (
    <div className="space-y-6">
      {/* Module Sub-Navigation Bar */}
      <div className="rq-card rounded-xl p-1.5 flex items-center justify-between gap-2 overflow-x-auto">
        <div className="flex items-center gap-1">
          {subTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {typeof tab.badge === 'number' && tab.badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                      active ? 'bg-white/20 text-white' : 'bg-rose-500/20 text-rose-500'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => openAddRecordModal()}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Log Energy Entry</span>
        </button>
      </div>

      {toastMessage && (
        <div className="px-4 py-3 rounded-xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-between text-xs text-emerald-700 dark:text-emerald-300 font-medium">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            {toastMessage}
          </span>
          <button type="button" onClick={() => setToastMessage(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* TAB 1: ENERGY MANAGEMENT DASHBOARD */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          {/* 6 Requested KPI Cards */}
          <div className="grid grid-cols-6 gap-4">
            <div className="rq-kpi-amber rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  Total Fuel Consumption
                </span>
                <Fuel className="w-4 h-4 text-amber-500" />
              </div>
              <p className="font-mono tabular-nums text-xl font-bold text-slate-900 dark:text-white">
                {Math.round(dashboardStats.totalLiters).toLocaleString()} L
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {dashboardStats.totalGallons.toFixed(0)} gal eq. logged
              </p>
            </div>

            <div className="rq-kpi-cyan rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  Electricity Consumption
                </span>
                <Zap className="w-4 h-4 text-cyan-500" />
              </div>
              <p className="font-mono tabular-nums text-xl font-bold text-slate-900 dark:text-white">
                {dashboardStats.totalElectricityKwh.toFixed(1)} kWh
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                AC &amp; DC depot grid load
              </p>
            </div>

            <div className="rq-kpi-blue rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  Total Energy Expenses
                </span>
                <DollarSign className="w-4 h-4 text-blue-500" />
              </div>
              <p className="font-mono tabular-nums text-xl font-bold text-slate-900 dark:text-white">
                ${Math.round(dashboardStats.totalExpenses).toLocaleString()}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Fuel + EV charging combined
              </p>
            </div>

            <div className="rq-kpi-emerald rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  Avg. Fuel Efficiency
                </span>
                <Gauge className="w-4 h-4 text-emerald-500" />
              </div>
              <p className="font-mono tabular-nums text-xl font-bold text-slate-900 dark:text-white">
                {dashboardStats.avgEfficiency.toFixed(1)} MPG
              </p>
              <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1">
                Mixed fleet mean rating
              </p>
            </div>

            <div className="rq-kpi-purple rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  Total EV Sessions
                </span>
                <BatteryCharging className="w-4 h-4 text-violet-500" />
              </div>
              <p className="font-mono tabular-nums text-xl font-bold text-slate-900 dark:text-white">
                {dashboardStats.totalSessions}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Simulated &amp; completed logs
              </p>
            </div>

            <div className="rq-kpi-cyan rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  Active Charging Vehicles
                </span>
                <PlugZap className="w-4 h-4 text-cyan-500" />
              </div>
              <p className="font-mono tabular-nums text-xl font-bold text-slate-900 dark:text-white">
                {dashboardStats.activeChargingCount}
              </p>
              <p className="text-[11px] text-cyan-600 dark:text-cyan-400 mt-1">
                Currently plugged in
              </p>
            </div>
          </div>

          {/* 3 Supported Fleet Energy Categories */}
          <div className="grid grid-cols-3 gap-5">
            <button
              type="button"
              onClick={() => setActiveTab('fuel-types')}
              className="rq-card rounded-xl p-5 text-left hover:border-amber-500/45 transition-all cursor-pointer"
            >
              <p className="text-xs font-mono uppercase tracking-wider text-amber-500">
                Category 01
              </p>
              <div className="flex items-center justify-between mt-1">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Conventional Fuel Vehicles
                </h3>
                <span className="font-mono tabular-nums text-lg font-bold text-amber-500">
                  {dashboardStats.conventionalCount} units
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                Petrol, Premium Petrol, Ultra-Low Sulfur Diesel, LPG, and CNG commercial assets.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('hybrids')}
              className="rq-card rounded-xl p-5 text-left hover:border-violet-500/45 transition-all cursor-pointer"
            >
              <p className="text-xs font-mono uppercase tracking-wider text-violet-500">
                Category 02
              </p>
              <div className="flex items-center justify-between mt-1">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Hybrid Vehicles
                </h3>
                <span className="font-mono tabular-nums text-lg font-bold text-violet-500">
                  {dashboardStats.hybridCount} units
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                Dual-energy command SUVs and sedans tracking fuel liters alongside grid kWh.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('ev-charging')}
              className="rq-card rounded-xl p-5 text-left hover:border-cyan-500/45 transition-all cursor-pointer"
            >
              <p className="text-xs font-mono uppercase tracking-wider text-cyan-500">
                Category 03
              </p>
              <div className="flex items-center justify-between mt-1">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Fully Electric Vehicles (EVs)
                </h3>
                <span className="font-mono tabular-nums text-lg font-bold text-cyan-500">
                  {dashboardStats.evCount} units
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                Zero-tailpipe eCascadia, E-Transit, and EV fleet sedans with simulated bay charging.
              </p>
            </button>
          </div>

          <EnergyDashboardCharts vehicles={vehicles} transactions={transactions} />
        </div>
      )}

      {/* TAB 2: FUEL TYPES VISUAL GALLERY */}
      {activeTab === 'fuel-types' && (
        <FuelTypesGallerySection
          transactions={transactions}
          onFilterRecordsByFuel={(grade) => {
            setRecordMode('Fuel');
            setRecordFuelFilter(grade);
            setActiveTab('records');
          }}
        />
      )}

      {/* TAB 3: EV CHARGING MANAGEMENT */}
      {activeTab === 'ev-charging' && (
        <EvChargingManagementSection
          vehicles={vehicles}
          stations={stations}
          sessions={sessions}
          autoSimulating={autoSimulating}
          onToggleAutoSimulate={() => setAutoSimulating((v) => !v)}
          onStepSimulate={stepChargingSimulation}
          onCreateSession={(sess) => {
            setSessions((prev) => [sess, ...prev]);
            showToast(`Started simulated charging session ${sess.id} for ${sess.vehicleId}`);
          }}
          onUpdateSessionStatus={handleUpdateSessionStatus}
        />
      )}

      {/* TAB 4: EV CHARGING STATION MANAGEMENT */}
      {activeTab === 'stations' && (
        <EvStationManagementSection
          stations={stations}
          sessions={sessions}
          onAddStation={(st) => {
            setStations((prev) => [st, ...prev]);
            showToast(`Registered station ${st.name}`);
          }}
          onUpdateStation={(updated) => {
            setStations((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
            showToast(`Updated ${updated.name}`);
          }}
        />
      )}

      {/* TAB 5: EV BATTERY MONITOR */}
      {activeTab === 'batteries' && (
        <EvBatteryMonitorSection
          vehicles={vehicles}
          batteries={batteries}
          onUpdateBatteryLevel={handleUpdateBatteryLevel}
          onJumpToCharging={() => setActiveTab('ev-charging')}
        />
      )}

      {/* TAB 6: HYBRID VEHICLES */}
      {activeTab === 'hybrids' && (
        <HybridVehiclesSection
          vehicles={vehicles}
          hybrids={hybrids}
          onQuickLogHybrid={(vId, mode) =>
            openAddRecordModal(
              vId,
              mode === 'Hybrid Electric' ? 'Level 2 AC (kWh)' : 'Premium Petrol'
            )
          }
        />
      )}

      {/* TAB 7: FUEL & ENERGY RECORD MANAGEMENT */}
      {activeTab === 'records' && (
        <div className="space-y-5">
          <div className="rq-card rounded-xl p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center rq-card-elevated p-1 rounded-lg">
                {(['All', 'Fuel', 'Electricity'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setRecordMode(m)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                      recordMode === m
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {m === 'All' ? 'All Records' : m === 'Fuel' ? 'Fuel Only' : 'Electricity Only'}
                  </button>
                ))}
              </div>

              <div className="relative w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={recordSearch}
                  onChange={(e) => setRecordSearch(e.target.value)}
                  placeholder="Search vehicle, driver, station..."
                  className="w-full h-9 pl-8 pr-3 text-xs rq-input rounded-lg"
                />
              </div>

              <select
                aria-label="Filter by fuel grade"
                value={recordFuelFilter}
                onChange={(e) => setRecordFuelFilter(e.target.value as 'All' | EnergyFuelGrade)}
                className="h-9 px-3 text-xs rq-input rounded-lg"
              >
                <option value="All" className="dark:bg-[#111827]">All Fuel &amp; Charge Grades</option>
                {ALL_FUEL_GRADES.map((g) => (
                  <option key={g} value={g} className="dark:bg-[#111827]">
                    {g}
                  </option>
                ))}
              </select>

              <select
                aria-label="Sort energy records"
                value={recordSort}
                onChange={(e) => setRecordSort(e.target.value as typeof recordSort)}
                className="h-9 px-3 text-xs rq-input rounded-lg"
              >
                <option value="newest" className="dark:bg-[#111827]">Sort: Newest</option>
                <option value="cost" className="dark:bg-[#111827]">Sort: Highest Cost</option>
                <option value="volume" className="dark:bg-[#111827]">Sort: Highest Volume</option>
                <option value="efficiency" className="dark:bg-[#111827]">Sort: Highest Efficiency</option>
              </select>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleExportCsv}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg rq-card-elevated text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500/40 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                onClick={() => openAddRecordModal()}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-600 text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Record</span>
              </button>
            </div>
          </div>

          <div className="rq-card rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100/80 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700/70 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">ID &amp; Date</th>
                    <th className="py-3 px-4">Vehicle &amp; Driver</th>
                    <th className="py-3 px-4">Fuel / Energy Type</th>
                    <th className="py-3 px-4">Station &amp; Payment</th>
                    <th className="py-3 px-4 text-right">Quantity</th>
                    <th className="py-3 px-4 text-right">Unit Price</th>
                    <th className="py-3 px-4 text-right">Odometer</th>
                    <th className="py-3 px-4 text-right">Total Cost</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/60 text-xs">
                  {filteredRecords.map((tx) => {
                    const isElec = tx.unitLabel === 'kWh';
                    const displayQty = isElec
                      ? `${tx.volumeUnits.toFixed(1)} kWh`
                      : `${(tx.litersQuantity ?? tx.volumeUnits * 3.785).toFixed(1)} L`;
                    return (
                      <tr
                        key={tx.id}
                        className="hover:bg-slate-100/70 dark:hover:bg-slate-800/60 transition-colors"
                      >
                        <td className="py-3 px-4">
                          <span className="font-mono font-semibold text-slate-900 dark:text-white block">
                            {tx.id}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            {tx.date ?? tx.timestamp}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-mono font-semibold text-slate-900 dark:text-white block">
                            {tx.vehicleId}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            {tx.driverName}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`font-semibold block ${
                              isElec
                                ? 'text-cyan-600 dark:text-cyan-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {tx.fuelType}
                          </span>
                          {tx.flaggedAnomaly && (
                            <span className="text-[11px] text-rose-500 font-semibold">
                              Burn Anomaly Flagged
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-slate-800 dark:text-slate-200 block">
                            {tx.stationCity}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            {tx.paymentMethod ?? 'Fleet Card'}
                            {tx.receiptImageUrl ? ' · Receipt Attached' : ''}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-white">
                          {displayQty}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          ${(tx.unitPriceUsd ?? tx.totalCostUsd / Math.max(1, tx.volumeUnits)).toFixed(2)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {(tx.odometerMiles ?? 110000).toLocaleString()} mi
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                          ${tx.totalCostUsd.toLocaleString()}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditRecordModal(tx)}
                              className="p-1.5 rounded rq-card-elevated text-slate-600 dark:text-slate-300 hover:text-blue-500 cursor-pointer"
                              aria-label={`Edit ${tx.id}`}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteTransaction(tx.id);
                                showToast(`Deleted record ${tx.id}`);
                              }}
                              className="p-1.5 rounded rq-card-elevated text-rose-500 hover:bg-rose-500/15 cursor-pointer"
                              aria-label={`Delete ${tx.id}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredRecords.length === 0 && (
                    <tr>
                      <td colSpan={9} className="py-10 text-center text-xs text-slate-500">
                        No fuel or electricity records match your current filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 8: COST ANALYTICS & POWERTRAIN COMPARISON */}
      {activeTab === 'analytics' && (
        <EnergyCostComparisonSection
          vehicles={vehicles}
          transactions={transactions}
          hybrids={hybrids}
        />
      )}

      {/* TAB 9: ENERGY MANAGEMENT ALERTS */}
      {activeTab === 'alerts' && (
        <div className="space-y-5">
          <div className="rq-card rounded-xl p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-1.5 flex-wrap">
              {(['All', ...ALERT_CATEGORIES] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setAlertCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    alertCategoryFilter === cat
                      ? 'bg-blue-600 text-white'
                      : 'rq-card-elevated text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400 shrink-0">
              {unacknowledgedAlerts} Unacknowledged
            </span>
          </div>

          <div className="grid grid-cols-2 gap-5">
            {alerts
              .filter((a) => alertCategoryFilter === 'All' || a.category === alertCategoryFilter)
              .map((alert) => {
                const sevStyles =
                  alert.severity === 'Critical'
                    ? 'border-rose-500/45 bg-rose-500/5'
                    : alert.severity === 'Warning'
                      ? 'border-amber-500/40 bg-amber-500/5'
                      : 'border-cyan-500/35 bg-cyan-500/5';
                const sevText =
                  alert.severity === 'Critical'
                    ? 'text-rose-600 dark:text-rose-400'
                    : alert.severity === 'Warning'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-cyan-600 dark:text-cyan-400';

                return (
                  <div
                    key={alert.id}
                    className={`rq-card rounded-xl p-5 border flex flex-col justify-between gap-4 ${sevStyles} ${
                      alert.acknowledged ? 'opacity-70' : ''
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-3 mb-2">
                        <span className={`text-xs font-semibold flex items-center gap-1.5 ${sevText}`}>
                          <ShieldAlert className="w-4 h-4" />
                          {alert.severity} · {alert.category}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {alert.assetId} · {alert.timestamp}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                        {alert.title}
                      </h4>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                        {alert.description}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-slate-200/70 dark:border-slate-700/60">
                      <button
                        type="button"
                        onClick={() => handleAcknowledgeAlert(alert.id)}
                        className="text-xs font-semibold text-slate-700 dark:text-slate-200 hover:underline cursor-pointer"
                      >
                        {alert.acknowledged ? 'Reopen Alert' : 'Acknowledge'}
                      </button>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setActiveTab(
                              alert.category === 'Station Fault' ||
                                alert.category === 'Session Interrupted' ||
                                alert.category === 'High Charging Cost'
                                ? 'ev-charging'
                                : alert.category === 'Low EV Battery'
                                  ? 'batteries'
                                  : 'records'
                            )
                          }
                          className="px-3 py-1.5 rounded-lg rq-card-elevated text-xs font-semibold text-blue-600 dark:text-cyan-400 cursor-pointer"
                        >
                          Inspect Module
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePushAlertNotification(alert)}
                          className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          Send Notification
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* ADD / EDIT FUEL & ENERGY RECORD MODAL */}
      {showRecordModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-6">
          <div className="rq-card rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl border border-slate-700">
            <div className="px-6 py-4 border-b border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editingRecord ? `Edit Entry ${editingRecord.id}` : 'Record Fuel or EV Energy Entry'}
              </h3>
              <button
                type="button"
                onClick={() => setShowRecordModal(false)}
                className="p-1.5 rounded-lg rq-card-elevated text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveRecord} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Vehicle
                  </label>
                  <select
                    value={recordForm.vehicleId}
                    onChange={(e) => setRecordForm((f) => ({ ...f, vehicleId: e.target.value }))}
                    className="w-full h-10 px-3 text-xs rq-input rounded-lg"
                  >
                    {vehicles.map((v) => (
                      <option key={v.id} value={v.id} className="dark:bg-[#111827]">
                        {v.id} · {v.makeModel} ({v.fuelType})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Fuel / Energy Type
                  </label>
                  <select
                    value={recordForm.fuelType}
                    onChange={(e) =>
                      setRecordForm((f) => ({ ...f, fuelType: e.target.value as EnergyFuelGrade }))
                    }
                    className="w-full h-10 px-3 text-xs rq-input rounded-lg"
                  >
                    {ALL_FUEL_GRADES.map((g) => (
                      <option key={g} value={g} className="dark:bg-[#111827]">
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Quantity ({recordForm.fuelType.includes('kWh') ? 'kWh' : 'Liters'})
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    required
                    value={recordForm.quantity}
                    onChange={(e) => {
                      const q = Number(e.target.value);
                      setRecordForm((f) => ({
                        ...f,
                        quantity: q,
                        totalCostUsd: Math.round(q * f.unitPriceUsd),
                      }));
                    }}
                    className="w-full h-10 px-3 text-xs font-mono rq-input rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Unit Price ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={recordForm.unitPriceUsd}
                    onChange={(e) => {
                      const p = Number(e.target.value);
                      setRecordForm((f) => ({
                        ...f,
                        unitPriceUsd: p,
                        totalCostUsd: Math.round(f.quantity * p),
                      }));
                    }}
                    className="w-full h-10 px-3 text-xs font-mono rq-input rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Total Cost ($)
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={recordForm.totalCostUsd}
                    onChange={(e) =>
                      setRecordForm((f) => ({ ...f, totalCostUsd: Number(e.target.value) }))
                    }
                    className="w-full h-10 px-3 text-xs font-mono rq-input rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Fuel / Charging Station
                  </label>
                  <input
                    type="text"
                    required
                    value={recordForm.stationCity}
                    onChange={(e) => setRecordForm((f) => ({ ...f, stationCity: e.target.value }))}
                    className="w-full h-10 px-3 text-xs rq-input rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Odometer (mi)
                  </label>
                  <input
                    type="number"
                    required
                    value={recordForm.odometerMiles}
                    onChange={(e) =>
                      setRecordForm((f) => ({ ...f, odometerMiles: Number(e.target.value) }))
                    }
                    className="w-full h-10 px-3 text-xs font-mono rq-input rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={recordForm.date}
                    onChange={(e) => setRecordForm((f) => ({ ...f, date: e.target.value }))}
                    className="w-full h-10 px-3 text-xs font-mono rq-input rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 items-center">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Payment Method
                  </label>
                  <select
                    value={recordForm.paymentMethod}
                    onChange={(e) =>
                      setRecordForm((f) => ({
                        ...f,
                        paymentMethod: e.target.value as NonNullable<
                          FuelTransaction['paymentMethod']
                        >,
                      }))
                    }
                    className="w-full h-10 px-3 text-xs rq-input rounded-lg"
                  >
                    <option value="Fleet Card" className="dark:bg-[#111827]">Fleet Card</option>
                    <option value="Corporate Account" className="dark:bg-[#111827]">Corporate Account</option>
                    <option value="Depot Account" className="dark:bg-[#111827]">Depot Account</option>
                    <option value="Mobile RFID" className="dark:bg-[#111827]">Mobile RFID</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Receipt Image (Optional)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      ref={receiptInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleReceiptUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => receiptInputRef.current?.click()}
                      className="flex items-center gap-1.5 h-10 px-3 rounded-lg rq-card-elevated text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      <ImagePlus className="w-4 h-4 text-cyan-500" />
                      <span>{recordForm.receiptImageUrl ? 'Replace Receipt' : 'Upload Receipt'}</span>
                    </button>
                    {recordForm.receiptImageUrl && (
                      <img
                        src={recordForm.receiptImageUrl}
                        alt="Uploaded receipt preview"
                        className="w-10 h-10 rounded object-cover border border-slate-600"
                      />
                    )}
                  </div>
                  {receiptError && <p className="text-[11px] text-rose-500 mt-1">{receiptError}</p>}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200/70 dark:border-slate-700/70">
                <button
                  type="button"
                  onClick={() => setShowRecordModal(false)}
                  className="px-4 py-2 rounded-lg rq-card-elevated text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-600 text-white text-xs font-semibold cursor-pointer"
                >
                  {editingRecord ? 'Save Changes' : 'Save Energy Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
