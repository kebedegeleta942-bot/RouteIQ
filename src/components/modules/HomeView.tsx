import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Bot,
  Building2,
  CheckCircle2,
  Compass,
  Cpu,
  DollarSign,
  Eye,
  Factory,
  Fuel,
  HardHat,
  Layers,
  Mail,
  MapPin,
  Network,
  Package,
  Phone,
  Radio,
  Route,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Truck,
  Users,
  Warehouse,
  Wrench,
  X,
} from 'lucide-react';
import {
  CustomerDelivery,
  DailyPerformancePoint,
  FleetVehicle,
  FreightRoute,
  MaintenanceOrder,
  NavSection,
  VehicleCategory,
} from '../../types/routeiq';
import { ASSET_IMAGES } from '../FleetVisuals';

interface HomeViewProps {
  vehicles: FleetVehicle[];
  routes: FreightRoute[];
  deliveries: CustomerDelivery[];
  maintenanceOrders: MaintenanceOrder[];
  performanceData: DailyPerformancePoint[];
  onNavigate: (section: NavSection) => void;
  onExploreVehicle: (vehicleId: string, category?: VehicleCategory) => void;
}

type HomeFleetCategory =
  | 'All'
  | 'Premium Sedans'
  | 'SUVs'
  | 'Pickup Trucks'
  | 'Cargo Trucks'
  | 'Delivery Vans'
  | 'Heavy-Duty Trucks';

interface FeaturedVehicleCard {
  vehicleId: string;
  catalogCategory: VehicleCategory;
  filterGroup: Exclude<HomeFleetCategory, 'All'>;
  model: string;
  image: string;
  summary: string;
  specs: Array<{ label: string; value: string }>;
}

const FEATURED_FLEET_CATEGORIES: HomeFleetCategory[] = [
  'All',
  'Premium Sedans',
  'SUVs',
  'Pickup Trucks',
  'Cargo Trucks',
  'Delivery Vans',
  'Heavy-Duty Trucks',
];

const FEATURED_VEHICLES: FeaturedVehicleCard[] = [
  {
    vehicleId: 'SDN-208',
    catalogCategory: 'Sedans',
    filterGroup: 'Premium Sedans',
    model: 'Toyota Camry Hybrid Operations Sedan',
    image: ASSET_IMAGES.execSedan,
    summary:
      'High-efficiency corporate mobility and regional hub supervisor dispatch unit with connected telematics.',
    specs: [
      { label: 'Powertrain', value: 'Hybrid eCVT' },
      { label: 'Economy', value: '48.0 MPGe' },
      { label: 'Base Hub', value: 'LAX-04' },
    ],
  },
  {
    vehicleId: 'SUV-109',
    catalogCategory: 'SUVs',
    filterGroup: 'SUVs',
    model: 'Ford Expedition Fleet Command SUV',
    image: ASSET_IMAGES.suvSedan,
    summary:
      'All-weather corridor leadership and field inspection SUV engineered for multi-site supervision.',
    specs: [
      { label: 'Drivetrain', value: 'Hybrid 10-Spd' },
      { label: 'Economy', value: '24.5 MPG' },
      { label: 'Base Hub', value: 'NWK-01' },
    ],
  },
  {
    vehicleId: 'PKP-612',
    catalogCategory: 'Pickup trucks',
    filterGroup: 'Pickup Trucks',
    model: 'RAM 3500 Crew Cab Service Utility',
    image: ASSET_IMAGES.pickupUtility,
    summary:
      'Heavy-payload crew cab utility truck outfitted for mobile maintenance, infrastructure, and field haulage.',
    specs: [
      { label: 'Transmission', value: '6-Spd Heavy' },
      { label: 'Utilization', value: '86%' },
      { label: 'Base Hub', value: 'SEA-01' },
    ],
  },
  {
    vehicleId: 'TRK-318',
    catalogCategory: 'Cargo trucks',
    filterGroup: 'Cargo Trucks',
    model: 'Volvo VNL 760 Cargo Carrier',
    image: ASSET_IMAGES.cargoBox,
    summary:
      'Regional dry-freight box carrier optimized for high-cube palletized distribution and dock turnaround.',
    specs: [
      { label: 'Transmission', value: '12-Spd Auto' },
      { label: 'Economy', value: '6.7 MPG' },
      { label: 'Base Hub', value: 'DAL-05' },
    ],
  },
  {
    vehicleId: 'VAN-567',
    catalogCategory: 'Delivery vans',
    filterGroup: 'Delivery Vans',
    model: 'Mercedes-Benz Sprinter 3500XD Cold Van',
    image: ASSET_IMAGES.deliveryVan,
    summary:
      'Precision urban and regional temperature-controlled delivery van built for high-frequency SLA drops.',
    specs: [
      { label: 'Powertrain', value: '9-Spd Diesel' },
      { label: 'Utilization', value: '90%' },
      { label: 'Base Hub', value: 'MEM-02' },
    ],
  },
  {
    vehicleId: 'TRK-882',
    catalogCategory: 'Heavy-duty trucks',
    filterGroup: 'Heavy-Duty Trucks',
    model: 'Freightliner Cascadia 126 Sleeper',
    image: ASSET_IMAGES.heavyTruck,
    summary:
      'Long-haul interstate Class 8 flagship delivering sustained fuel economy and cross-corridor reliability.',
    specs: [
      { label: 'Transmission', value: '12-Spd Auto' },
      { label: 'Economy', value: '7.4 MPG' },
      { label: 'Base Hub', value: 'CHI-01' },
    ],
  },
];

const TOP_SERVICES: Array<{
  title: string;
  description: string;
  target: NavSection;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
  bgClass: string;
}> = [
  {
    title: 'Fleet Management',
    description: 'Centralized vehicle registry, health matrices, assignments, and asset lifecycle control.',
    target: 'vehicles',
    icon: Truck,
    accentClass: 'text-blue-600 dark:text-blue-400',
    bgClass: 'bg-blue-500/15 border-blue-500/25',
  },
  {
    title: 'Live Vehicle Tracking',
    description: 'Real-time corridor telemetry, route progress, hub turnaround, and delay alerts.',
    target: 'live-tracking',
    icon: Radio,
    accentClass: 'text-emerald-600 dark:text-emerald-400',
    bgClass: 'bg-emerald-500/15 border-emerald-500/25',
  },
  {
    title: 'Driver Management',
    description: 'CDL credentials, Hours-of-Service availability, safety scores, and active shift tracking.',
    target: 'drivers',
    icon: Users,
    accentClass: 'text-indigo-600 dark:text-indigo-400',
    bgClass: 'bg-indigo-500/15 border-indigo-500/25',
  },
  {
    title: 'Delivery Management',
    description: 'End-to-end customer shipment visibility, cold-chain monitoring, and SLA adherence.',
    target: 'deliveries',
    icon: Package,
    accentClass: 'text-cyan-600 dark:text-cyan-400',
    bgClass: 'bg-cyan-500/15 border-cyan-500/25',
  },
  {
    title: 'Vehicle Maintenance',
    description: 'Preventive service workflows, component diagnostics, repair bays, and cost verification.',
    target: 'maintenance',
    icon: Wrench,
    accentClass: 'text-amber-600 dark:text-amber-400',
    bgClass: 'bg-amber-500/15 border-amber-500/25',
  },
  {
    title: 'Fuel & Energy Management',
    description: 'Petrol, diesel, LPG, CNG, hybrid & EV charging oversight with energy cost analytics.',
    target: 'fuel',
    icon: Fuel,
    accentClass: 'text-lime-600 dark:text-lime-400',
    bgClass: 'bg-lime-500/15 border-lime-500/25',
  },
  {
    title: 'Route Planning',
    description: 'Multi-stop corridor dispatch builder balancing transit hours, tolls, and fuel cost.',
    target: 'route-planning',
    icon: Compass,
    accentClass: 'text-teal-600 dark:text-teal-400',
    bgClass: 'bg-teal-500/15 border-teal-500/25',
  },
  {
    title: 'Fleet Analytics',
    description: 'Corridor benchmarks, budget variance tracking, and executive operational reporting.',
    target: 'analytics',
    icon: BarChart3,
    accentClass: 'text-violet-600 dark:text-violet-400',
    bgClass: 'bg-violet-500/15 border-violet-500/25',
  },
];

const WORKFLOW_STEPS = [
  {
    step: 'STEP 1',
    title: 'Connect Your Fleet',
    description: 'Register vehicles, onboard certified drivers, and map regional hubs into one unified workspace.',
    icon: Network,
  },
  {
    step: 'STEP 2',
    title: 'Monitor Operations',
    description: 'Track active corridor locations, shipment SLAs, and live subsystem health in real time.',
    icon: Eye,
  },
  {
    step: 'STEP 3',
    title: 'Manage and Optimize',
    description: 'Coordinate multi-stop dispatch, schedule preventive shop repairs, and streamline fuel spend.',
    icon: Cpu,
  },
  {
    step: 'STEP 4',
    title: 'Analyze and Improve',
    description: 'Turn corridor telemetry and AI diagnostics into faster turnarounds and lower cost per mile.',
    icon: TrendingUp,
  },
];

const WHY_CHOOSE_ITEMS = [
  {
    title: 'Centralized Fleet Operations',
    description: 'Eliminate fragmented spreadsheets by unifying vehicles, drivers, routes, and hubs in one platform.',
    icon: Layers,
  },
  {
    title: 'Improved Operational Visibility',
    description: 'See every active lane, vehicle readiness status, and terminal turnaround window without guesswork.',
    icon: Eye,
  },
  {
    title: 'Better Delivery Coordination',
    description: 'Resolve corridor bottlenecks before SLAs slip with live dispatch controls and route intelligence.',
    icon: Package,
  },
  {
    title: 'Proactive Vehicle Maintenance',
    description: 'Track seven mechanical subsystems per unit to prevent unscheduled roadside breakdowns.',
    icon: Wrench,
  },
  {
    title: 'Intelligent Cost Monitoring',
    description: 'Monitor diesel, EV energy, toll expenses, and maintenance budgets across every operating corridor.',
    icon: DollarSign,
  },
  {
    title: 'Data-Driven Management',
    description: 'Empower fleet directors with verified efficiency benchmarks and predictive AI guidance.',
    icon: BarChart3,
  },
];

export const HomeView: React.FC<HomeViewProps> = ({
  vehicles,
  routes,
  deliveries,
  maintenanceOrders,
  performanceData,
  onNavigate,
  onExploreVehicle,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<HomeFleetCategory>('All');
  const [selectedInsightTab, setSelectedInsightTab] = useState<'delays' | 'maintenance' | 'fuel'>('delays');
  const [showGetStartedModal, setShowGetStartedModal] = useState(false);
  const [demoSubmitted, setDemoSubmitted] = useState(false);
  const [demoForm, setDemoForm] = useState({
    company: '',
    email: '',
    fleetSize: '25–100 vehicles',
  });

  const visibleFeaturedVehicles = useMemo(() => {
    if (selectedCategory === 'All') return FEATURED_VEHICLES;
    return FEATURED_VEHICLES.filter((v) => v.filterGroup === selectedCategory);
  }, [selectedCategory]);

  const fleetStats = useMemo(() => {
    const activeVehicles = vehicles.filter((v) => v.status !== 'Maintenance').length;
    const onTimeCount = routes.filter((r) => r.status !== 'Delayed').length;
    const onTimeRate = routes.length > 0 ? ((onTimeCount / routes.length) * 100).toFixed(1) : '95.4';
    const avgMpg =
      vehicles.length > 0
        ? (vehicles.reduce((s, v) => s + v.avgMpgOrMpge, 0) / vehicles.length).toFixed(1)
        : '8.2';
    const criticalSystems = vehicles.filter((v) =>
      Object.values(v.conditions).some((c) => c === 'Critical')
    ).length;
    return {
      totalUnits: vehicles.length,
      activeVehicles,
      activeRoutes: routes.length,
      totalDeliveries: deliveries.length,
      onTimeRate,
      avgMpg,
      openMaint: maintenanceOrders.filter((m) => m.priority !== 'Completed').length,
      criticalSystems,
    };
  }, [vehicles, routes, deliveries, maintenanceOrders]);

  const aiInsightPreview = useMemo(() => {
    const delayedRoutes = routes.filter((r) => r.status === 'Delayed');
    const flaggedMaint = maintenanceOrders.filter((m) => m.priority !== 'Completed');
    const topEfficient = [...vehicles].sort((a, b) => b.avgMpgOrMpge - a.avgMpgOrMpge)[0];
    return {
      delays: {
        prompt: 'Analyze current corridor delay exposure and mitigation options.',
        headline: `${delayedRoutes.length} active corridor${delayedRoutes.length === 1 ? '' : 's'} flagged for schedule variance`,
        summary:
          delayedRoutes.length > 0
            ? `${delayedRoutes[0].id} (${delayedRoutes[0].corridor}) reports: ${delayedRoutes[0].delayReason ?? 'weather / lane congestion'}. Re-sequencing downstream hub dock windows preserves 94% SLA compliance.`
            : 'All active corridors are operating within scheduled arrival windows across connected regional depots.',
        metrics: [
          { label: 'On-Time Rate', value: `${fleetStats.onTimeRate}%` },
          { label: 'Active Lanes', value: `${fleetStats.activeRoutes}` },
        ],
      },
      maintenance: {
        prompt: 'Which vehicles require immediate bay attention before next dispatch?',
        headline: `${fleetStats.criticalSystems} unit${fleetStats.criticalSystems === 1 ? '' : 's'} with critical subsystem alerts`,
        summary:
          flaggedMaint.length > 0
            ? `${flaggedMaint.length} open work orders are queued across service bays, led by ${flaggedMaint[0].vehicleId} (${flaggedMaint[0].category}) at hub ${flaggedMaint[0].hubCode}.`
            : 'Zero critical maintenance bottlenecks detected across active heavy-duty and delivery units.',
        metrics: [
          { label: 'Open Work Orders', value: `${flaggedMaint.length}` },
          { label: 'Fleet Ready', value: `${fleetStats.activeVehicles}/${fleetStats.totalUnits}` },
        ],
      },
      fuel: {
        prompt: 'Summarize fleet energy economy and high-efficiency benchmark units.',
        headline: `Fleet average ${fleetStats.avgMpg} MPG/MPGe across mixed powertrains`,
        summary: topEfficient
          ? `${topEfficient.id} (${topEfficient.makeModel}) leads the fleet at ${topEfficient.avgMpgOrMpge} ${topEfficient.fuelType === 'Electric' ? 'MPGe' : 'MPG'} with ${topEfficient.idleTimePct}% idle ratio.`
          : 'Fuel telemetry calibrated across diesel, hybrid, and electric corridors.',
        metrics: [
          { label: 'Mean Economy', value: `${fleetStats.avgMpg}` },
          { label: 'Active Assets', value: `${fleetStats.totalUnits}` },
        ],
      },
    }[selectedInsightTab];
  }, [routes, maintenanceOrders, vehicles, fleetStats, selectedInsightTab]);

  // Mini dual-series SVG chart points from live performanceData
  const chartPaths = useMemo(() => {
    const pts = performanceData.length > 1 ? performanceData : [
      { label: 'Mon', onTimeRate: 94.8, fuelCostPerMile: 1.92, baselineCostPerMile: 2.08, completedShipments: 214, fleetUtilizationPct: 86 },
      { label: 'Tue', onTimeRate: 96.2, fuelCostPerMile: 1.84, baselineCostPerMile: 2.05, completedShipments: 242, fleetUtilizationPct: 90 },
    ];
    const width = 460;
    const height = 136;
    const padX = 16;
    const padY = 16;
    const minRate = Math.min(...pts.map((p) => p.onTimeRate)) - 2;
    const maxRate = Math.max(...pts.map((p) => p.onTimeRate)) + 1.5;

    const coords = pts.map((p, idx) => {
      const x = padX + (idx / (pts.length - 1)) * (width - padX * 2);
      const y =
        height -
        padY -
        ((p.onTimeRate - minRate) / Math.max(1, maxRate - minRate)) * (height - padY * 2);
      return { x, y, label: p.label, rate: p.onTimeRate, util: p.fleetUtilizationPct };
    });

    const linePath = coords
      .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');
    const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${height - padY} L ${coords[0].x.toFixed(1)} ${height - padY} Z`;

    return { width, height, coords, linePath, areaPath };
  }, [performanceData]);

  const handleOpenDemoModal = () => {
    setDemoSubmitted(false);
    setShowGetStartedModal(true);
  };

  const handleDemoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!demoForm.company.trim() || !demoForm.email.trim()) return;
    setDemoSubmitted(true);
  };

  const scrollToAbout = () => {
    const el = document.getElementById('about-routeiq');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="w-full">
      {/* 1. CINEMATIC HERO SECTION */}
      <section className="relative min-h-[620px] flex items-center overflow-hidden border-b border-slate-800/80">
        <img
          src={ASSET_IMAGES.homeHero}
          alt="Modern commercial transportation fleet driving on coastal highway at dusk"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(100deg, rgba(6,11,22,0.95) 0%, rgba(11,17,32,0.86) 48%, rgba(11,17,32,0.48) 100%)',
          }}
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 20% 25%, rgba(59,130,246,0.18), transparent 55%), radial-gradient(circle at 75% 75%, rgba(6,182,212,0.12), transparent 50%)',
          }}
        />

        <div className="relative z-10 max-w-[1680px] w-full mx-auto px-7 py-20 grid grid-cols-12 gap-10 items-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: 'easeOut' }}
            className="col-span-7"
          >
            <p className="text-xs font-mono tracking-widest uppercase text-cyan-400 mb-4">
              RouteIQ Fleet Intelligence Platform
            </p>
            <h1 className="font-display text-5xl font-bold tracking-tight text-white leading-[1.08] max-w-2xl">
              Move Smarter. Manage Better. Drive the Future.
            </h1>
            <p className="mt-5 text-base text-slate-300 leading-relaxed max-w-2xl">
              RouteIQ brings your entire fleet operation into one intelligent platform. Monitor
              vehicles, manage deliveries, optimize routes, and transform operational data into
              smarter business decisions.
            </p>

            <div className="mt-8 flex items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('overview')}
                className="flex items-center gap-2.5 px-6 py-3.5 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white text-sm font-semibold shadow-lg shadow-blue-600/30 transition-all cursor-pointer"
              >
                <span>Explore Our Platform</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleOpenDemoModal}
                className="px-6 py-3.5 rounded-lg bg-[#172235]/85 hover:bg-[#1E293B] border border-slate-500/50 text-white text-sm font-semibold backdrop-blur-sm transition-colors cursor-pointer"
              >
                Get Started
              </button>
            </div>

            <div className="mt-10 pt-6 border-t border-slate-700/60 flex items-center gap-10 text-slate-300">
              <div>
                <p className="font-mono tabular-nums text-2xl font-bold text-white">
                  {fleetStats.totalUnits}
                </p>
                <p className="text-xs text-slate-400 mt-0.5">Connected Fleet Units</p>
              </div>
              <div className="h-8 w-px bg-slate-700/70" />
              <div>
                <p className="font-mono tabular-nums text-2xl font-bold text-cyan-400">
                  {fleetStats.onTimeRate}%
                </p>
                <p className="text-xs text-slate-400 mt-0.5">Corridor On-Time Delivery</p>
              </div>
              <div className="h-8 w-px bg-slate-700/70" />
              <div>
                <p className="font-mono tabular-nums text-2xl font-bold text-white">
                  {fleetStats.activeRoutes}
                </p>
                <p className="text-xs text-slate-400 mt-0.5">Active North American Lanes</p>
              </div>
            </div>
          </motion.div>

          {/* Right Live Platform Command Preview */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 0.1, ease: 'easeOut' }}
            className="col-span-5"
          >
            <div className="rounded-2xl bg-[#0B1120]/88 backdrop-blur-md border border-slate-700/70 p-6 shadow-2xl">
              <div className="flex items-center justify-between pb-4 border-b border-slate-800">
                <div>
                  <p className="text-xs font-mono uppercase tracking-wider text-cyan-400">
                    Live Operational Snapshot
                  </p>
                  <p className="text-base font-semibold text-white mt-0.5">
                    Unified Corridor Telemetry
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('live-tracking')}
                  className="text-xs font-semibold text-blue-400 hover:text-cyan-300 flex items-center gap-1 cursor-pointer"
                >
                  <span>Live Map</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3.5 mt-5">
                <button
                  type="button"
                  onClick={() => onNavigate('vehicles')}
                  className="text-left p-4 rounded-xl bg-[#172235]/90 hover:bg-[#1E293B] border border-slate-700/70 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-slate-400">Fleet Ready</span>
                    <Truck className="w-4 h-4 text-blue-400" />
                  </div>
                  <p className="font-mono tabular-nums text-xl font-bold text-white">
                    {fleetStats.activeVehicles} / {fleetStats.totalUnits}
                  </p>
                  <p className="text-[11px] text-emerald-400 mt-1">All vehicle classes active</p>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('deliveries')}
                  className="text-left p-4 rounded-xl bg-[#172235]/90 hover:bg-[#1E293B] border border-slate-700/70 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-slate-400">Managed Shipments</span>
                    <Package className="w-4 h-4 text-cyan-400" />
                  </div>
                  <p className="font-mono tabular-nums text-xl font-bold text-white">
                    {fleetStats.totalDeliveries}
                  </p>
                  <p className="text-[11px] text-cyan-400 mt-1">SLA telemetry verified</p>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('maintenance')}
                  className="text-left p-4 rounded-xl bg-[#172235]/90 hover:bg-[#1E293B] border border-slate-700/70 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-slate-400">Active Service Bays</span>
                    <Wrench className="w-4 h-4 text-amber-400" />
                  </div>
                  <p className="font-mono tabular-nums text-xl font-bold text-white">
                    {fleetStats.openMaint} Orders
                  </p>
                  <p className="text-[11px] text-amber-400 mt-1">Preventive schedule tracked</p>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('fuel')}
                  className="text-left p-4 rounded-xl bg-[#172235]/90 hover:bg-[#1E293B] border border-slate-700/70 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-slate-400">Mean Economy</span>
                    <Fuel className="w-4 h-4 text-emerald-400" />
                  </div>
                  <p className="font-mono tabular-nums text-xl font-bold text-white">
                    {fleetStats.avgMpg} MPG
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">Diesel &amp; EV combined</p>
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 2. ABOUT ROUTEIQ */}
      <section
        id="about-routeiq"
        className="max-w-[1680px] mx-auto px-7 py-20 border-b border-slate-300/60 dark:border-slate-800/80"
      >
        <div className="grid grid-cols-12 gap-10 items-start">
          <div className="col-span-5">
            <p className="text-xs font-mono uppercase tracking-widest text-cyan-600 dark:text-cyan-400 mb-3">
              About RouteIQ
            </p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight max-w-lg">
              One Platform. Complete Fleet Intelligence.
            </h2>
            <p className="mt-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              RouteIQ is an intelligent fleet and logistics management platform designed to simplify
              complex transportation operations. From vehicle monitoring and driver management to
              delivery coordination and operational analytics, RouteIQ provides the tools needed to
              keep every vehicle and route operating at peak efficiency.
            </p>
            <div className="mt-6 flex items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('overview')}
                className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600 dark:text-cyan-400 hover:underline cursor-pointer"
              >
                <span>Open Command Overview</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="col-span-7 grid grid-cols-2 gap-5">
            {[
              {
                title: 'Complete Fleet Visibility',
                desc: 'Track active vehicles, depot availability, and live route progress across every region in one screen.',
                icon: Eye,
                accent: 'text-blue-600 dark:text-blue-400',
                box: 'bg-blue-500/15 border-blue-500/25',
              },
              {
                title: 'Intelligent Logistics Management',
                desc: 'Coordinate multi-stop corridors, customer shipments, and hub dock scheduling without delays.',
                icon: Route,
                accent: 'text-cyan-600 dark:text-cyan-400',
                box: 'bg-cyan-500/15 border-cyan-500/25',
              },
              {
                title: 'Data-Driven Decisions',
                desc: 'Benchmark corridor on-time rates, fuel economy, and cost per mile with real operational intelligence.',
                icon: BarChart3,
                accent: 'text-violet-600 dark:text-violet-400',
                box: 'bg-violet-500/15 border-violet-500/25',
              },
              {
                title: 'Connected Operations',
                desc: 'Bridge dispatchers, drivers, maintenance bays, and finance teams inside a single unified command layer.',
                icon: Network,
                accent: 'text-emerald-600 dark:text-emerald-400',
                box: 'bg-emerald-500/15 border-emerald-500/25',
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="rq-card rounded-xl p-6 hover:border-blue-500/40 transition-all"
                >
                  <div className={`w-11 h-11 rounded-xl border flex items-center justify-center mb-4 ${card.box}`}>
                    <Icon className={`w-5 h-5 ${card.accent}`} />
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    {card.title}
                  </h3>
                  <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {card.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. FEATURED VEHICLES */}
      <section className="max-w-[1680px] mx-auto px-7 py-20 border-b border-slate-300/60 dark:border-slate-800/80">
        <div className="flex items-end justify-between gap-6 mb-8">
          <div>
            <p className="text-xs font-mono uppercase tracking-widest text-cyan-600 dark:text-cyan-400 mb-2">
              Fleet Showcase
            </p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Explore Our Fleet
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
              From executive passenger sedans and command SUVs to Class 8 long-haul tractors, inspect
              real operational units managed inside RouteIQ.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('vehicles')}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white text-xs font-semibold shadow-sm transition-all shrink-0 cursor-pointer"
          >
            <span>View All Vehicles</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-2 flex-wrap mb-7">
          {FEATURED_FLEET_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/25'
                    : 'rq-card-elevated text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:border-blue-500/40'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Vehicle Demonstration Cards */}
        <div className="grid grid-cols-3 gap-6">
          {visibleFeaturedVehicles.map((item) => (
            <button
              key={item.vehicleId}
              type="button"
              onClick={() => onExploreVehicle(item.vehicleId, item.catalogCategory)}
              className="group text-left rq-card rounded-2xl overflow-hidden hover:border-blue-500/50 hover:-translate-y-0.5 transition-all flex flex-col cursor-pointer"
            >
              <div className="relative h-56 w-full overflow-hidden bg-slate-900">
                <img
                  src={item.image}
                  alt={item.model}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                />
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(11,17,32,0.05) 35%, rgba(11,17,32,0.82) 100%)',
                  }}
                />
                <div className="absolute bottom-3.5 left-4 right-4 flex items-end justify-between">
                  <div>
                    <p className="text-[11px] font-mono uppercase tracking-wider text-cyan-300">
                      {item.filterGroup} · {item.vehicleId}
                    </p>
                    <h3 className="text-base font-bold text-white mt-0.5">{item.model}</h3>
                  </div>
                </div>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between">
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {item.summary}
                </p>

                <div className="mt-4 pt-4 border-t border-slate-200/80 dark:border-slate-700/60 grid grid-cols-3 gap-2">
                  {item.specs.map((spec) => (
                    <div key={spec.label}>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{spec.label}</p>
                      <p className="font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-white mt-0.5">
                        {spec.value}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 4. TOP SERVICES */}
      <section className="max-w-[1680px] mx-auto px-7 py-20 border-b border-slate-300/60 dark:border-slate-800/80">
        <div className="flex items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-xs font-mono uppercase tracking-widest text-cyan-600 dark:text-cyan-400 mb-2">
              Platform Capabilities
            </p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Everything Your Fleet Needs.
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
              Navigate directly into any operational module—built as one cohesive system for modern
              fleets.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-5">
          {TOP_SERVICES.map((svc) => {
            const Icon = svc.icon;
            return (
              <div
                key={svc.title}
                className="rq-card rounded-xl p-6 flex flex-col justify-between hover:border-blue-500/45 transition-all"
              >
                <div>
                  <div
                    className={`w-11 h-11 rounded-xl border flex items-center justify-center mb-4 ${svc.bgClass}`}
                  >
                    <Icon className={`w-5 h-5 ${svc.accentClass}`} />
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    {svc.title}
                  </h3>
                  <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {svc.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate(svc.target)}
                  className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:gap-2.5 transition-all cursor-pointer"
                >
                  <span>Learn More</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. HOW ROUTEIQ WORKS */}
      <section className="max-w-[1680px] mx-auto px-7 py-20 border-b border-slate-300/60 dark:border-slate-800/80">
        <div className="mb-12">
          <p className="text-xs font-mono uppercase tracking-widest text-cyan-600 dark:text-cyan-400 mb-2">
            Operational Workflow
          </p>
          <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Simple Operations. Smarter Results.
          </h2>
        </div>

        <div className="relative">
          {/* Desktop Horizontal Connecting Line */}
          <div
            aria-hidden="true"
            className="absolute top-8 left-12 right-12 h-0.5 bg-gradient-to-r from-blue-500/60 via-cyan-400/60 to-violet-500/60"
          />

          <div className="relative grid grid-cols-4 gap-6">
            {WORKFLOW_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rq-card rounded-2xl p-6 flex flex-col hover:border-cyan-500/45 transition-all"
                >
                  <div className="flex items-center justify-between mb-5">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-600 to-cyan-500 text-white flex items-center justify-center shadow-md shadow-blue-600/25">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="font-mono text-xs font-semibold tracking-wider text-cyan-600 dark:text-cyan-400">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. WHY CHOOSE ROUTEIQ? */}
      <section className="max-w-[1680px] mx-auto px-7 py-20 border-b border-slate-300/60 dark:border-slate-800/80">
        <div className="grid grid-cols-12 gap-8 items-stretch">
          <div className="col-span-5 relative rounded-2xl overflow-hidden border border-slate-300/60 dark:border-slate-700/70 min-h-[480px]">
            <img
              src={ASSET_IMAGES.whyChoose}
              alt="Coordinated commercial tractors, vans, and utility trucks at a RouteIQ fleet operations hub"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(11,17,32,0.10) 45%, rgba(11,17,32,0.92) 100%)',
              }}
            />
            <div className="absolute bottom-6 left-6 right-6">
              <p className="text-xs font-mono uppercase tracking-wider text-cyan-300">
                Enterprise Fleet Architecture
              </p>
              <p className="text-xl font-bold text-white mt-1">
                Built for high-uptime commercial logistics teams.
              </p>
              <p className="text-xs text-slate-300 mt-1.5">
                Unified telemetry across regional distribution terminals, maintenance bays, and highway lanes.
              </p>
            </div>
          </div>

          <div className="col-span-7 flex flex-col justify-between">
            <div className="mb-6">
              <p className="text-xs font-mono uppercase tracking-widest text-cyan-600 dark:text-cyan-400 mb-2">
                Why Choose RouteIQ
              </p>
              <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                Precision Control Across Every Mile.
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-4 flex-1">
              {WHY_CHOOSE_ITEMS.map((benefit) => {
                const Icon = benefit.icon;
                return (
                  <div
                    key={benefit.title}
                    className="rq-card rounded-xl p-5 flex items-start gap-3.5 hover:border-blue-500/40 transition-colors"
                  >
                    <div className="w-10 h-10 rounded-lg bg-blue-500/15 border border-blue-500/25 flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        {benefit.title}
                      </h3>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {benefit.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 7. INTELLIGENCE & ANALYTICS PREVIEW */}
      <section className="max-w-[1680px] mx-auto px-7 py-20 border-b border-slate-300/60 dark:border-slate-800/80">
        <div className="flex items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-xs font-mono uppercase tracking-widest text-cyan-600 dark:text-cyan-400 mb-2">
              Intelligence &amp; Analytics
            </p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Turn Fleet Data Into Intelligent Decisions.
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
              Preview live corridor performance trends alongside RouteIQ AI diagnostics before diving
              into full operational reporting.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="px-4 py-2.5 rounded-lg rq-card-elevated text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-blue-500/40 transition-colors cursor-pointer"
            >
              View Analytics
            </button>
            <button
              type="button"
              onClick={() => onNavigate('ai-intelligence')}
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white text-xs font-semibold shadow-sm transition-all cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Explore Intelligence</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-6 items-stretch">
          {/* Analytics Live Chart Preview */}
          <div className="col-span-7 rq-card rounded-2xl p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Corridor On-Time Performance Trend
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Live schedule reliability &amp; utilization curve across active lanes
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono tabular-nums text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                  {fleetStats.onTimeRate}%
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Fleet SLA Average</p>
              </div>
            </div>

            <div className="rq-card-elevated rounded-xl p-4 my-2">
              <svg
                viewBox={`0 0 ${chartPaths.width} ${chartPaths.height}`}
                className="w-full h-40 overflow-visible"
              >
                <defs>
                  <linearGradient id="homeAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#06B6D4" stopOpacity="0.35" />
                    <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                <path d={chartPaths.areaPath} fill="url(#homeAreaGrad)" />
                <path
                  d={chartPaths.linePath}
                  fill="none"
                  stroke="#06B6D4"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {chartPaths.coords.map((c) => (
                  <g key={c.label}>
                    <circle cx={c.x} cy={c.y} r="4" fill="#3B82F6" stroke="#F8FAFC" strokeWidth="1.5" />
                    <text
                      x={c.x}
                      y={chartPaths.height - 2}
                      textAnchor="middle"
                      className="fill-slate-400 font-mono text-[10px]"
                    >
                      {c.label}
                    </text>
                  </g>
                ))}
              </svg>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-200/70 dark:border-slate-700/60 mt-2">
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Active Corridors</p>
                <p className="font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                  {fleetStats.activeRoutes} Lanes
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Fleet Economy</p>
                <p className="font-mono tabular-nums text-lg font-bold text-cyan-600 dark:text-cyan-400 mt-0.5">
                  {fleetStats.avgMpg} MPG
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Open Maintenance</p>
                <p className="font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                  {fleetStats.openMaint} Orders
                </p>
              </div>
            </div>
          </div>

          {/* Interactive AI Operations Assistant Preview */}
          <div className="col-span-5 rq-card rounded-2xl p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-blue-600 to-violet-600 flex items-center justify-center text-white">
                    <Bot className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      RouteIQ Intelligence Brief
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Interactive fleet diagnostic preview
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 mb-4">
                {(
                  [
                    { id: 'delays', label: 'Delay Risk' },
                    { id: 'maintenance', label: 'Maintenance' },
                    { id: 'fuel', label: 'Fuel Economy' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSelectedInsightTab(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      selectedInsightTab === tab.id
                        ? 'bg-blue-600 text-white'
                        : 'rq-card-elevated text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="rq-card-elevated rounded-xl p-4 space-y-3">
                <p className="text-xs font-mono text-cyan-600 dark:text-cyan-400">
                  Prompt: &ldquo;{aiInsightPreview.prompt}&rdquo;
                </p>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {aiInsightPreview.headline}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {aiInsightPreview.summary}
                </p>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between gap-4">
              <div className="flex items-center gap-6">
                {aiInsightPreview.metrics.map((m) => (
                  <div key={m.label}>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{m.label}</p>
                    <p className="font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-white">
                      {m.value}
                    </p>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => onNavigate('ai-intelligence')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline cursor-pointer"
              >
                <span>Open AI Assistant</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 8. INDUSTRIES WE SUPPORT */}
      <section className="max-w-[1680px] mx-auto px-7 py-20">
        <div className="mb-10">
          <p className="text-xs font-mono uppercase tracking-widest text-cyan-600 dark:text-cyan-400 mb-2">
            Industry Applications
          </p>
          <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Industries We Support
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            Purpose-built logistics visibility across freight networks, last-mile delivery, industrial
            fleets, and enterprise distribution centers.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-6">
          {/* Card 1: Logistics and Transportation */}
          <div className="rq-card rounded-2xl overflow-hidden flex flex-col">
            <div className="relative h-44 w-full overflow-hidden">
              <img
                src={ASSET_IMAGES.industriesHub}
                alt="Intermodal freight and port logistics terminal"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div
                className="absolute inset-0"
                style={{
                  background: 'linear-gradient(180deg, rgba(11,17,32,0.05) 30%, rgba(11,17,32,0.85) 100%)',
                }}
              />
              <div className="absolute bottom-3 left-4 flex items-center gap-2 text-white">
                <Truck className="w-4 h-4 text-cyan-400" />
                <span className="text-sm font-bold">Logistics and Transportation</span>
              </div>
            </div>
            <div className="p-5">
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Coordinate linehaul freight, regional port transfers, and interstate corridor schedules at scale.
              </p>
            </div>
          </div>

          {/* Card 2: Delivery Companies */}
          <div className="rq-card rounded-2xl overflow-hidden flex flex-col">
            <div
              className="relative h-44 w-full overflow-hidden flex items-center justify-center"
              style={{
                background: 'linear-gradient(135deg, #0B1120 0%, #102A43 60%, #164E63 100%)',
              }}
            >
              <svg viewBox="0 0 360 160" className="w-full h-full opacity-90">
                <path d="M 24 126 L 336 126" stroke="rgba(6,182,212,0.35)" strokeWidth="1.5" />
                <path d="M 48 92 Q 140 34 220 74 T 320 54" fill="none" stroke="#38BDF8" strokeWidth="2.5" strokeDasharray="6 4" />
                <circle cx="48" cy="92" r="6" fill="#06B6D4" />
                <circle cx="186" cy="64" r="6" fill="#3B82F6" />
                <circle cx="320" cy="54" r="6" fill="#10B981" />
                <rect x="148" y="88" width="76" height="36" rx="5" fill="#172235" stroke="#38BDF8" strokeWidth="1.8" />
                <rect x="224" y="98" width="28" height="26" rx="4" fill="#2563EB" stroke="#38BDF8" strokeWidth="1.8" />
                <circle cx="170" cy="126" r="8" fill="#0B1120" stroke="#94A3B8" strokeWidth="2.5" />
                <circle cx="236" cy="126" r="8" fill="#0B1120" stroke="#94A3B8" strokeWidth="2.5" />
              </svg>
              <div className="absolute bottom-3 left-4 flex items-center gap-2 text-white">
                <Package className="w-4 h-4 text-cyan-400" />
                <span className="text-sm font-bold">Delivery Companies</span>
              </div>
            </div>
            <div className="p-5">
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Optimize last-mile dispatch sequences, customer SLA windows, and cold-chain parcel tracking.
              </p>
            </div>
          </div>

          {/* Card 3: Construction */}
          <div className="rq-card rounded-2xl overflow-hidden flex flex-col">
            <div className="relative h-44 w-full overflow-hidden">
              <img
                src={ASSET_IMAGES.tireBrake}
                alt="Heavy-duty commercial axle, tire, and brake assembly"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div
                className="absolute inset-0"
                style={{
                  background: 'linear-gradient(180deg, rgba(11,17,32,0.10) 25%, rgba(11,17,32,0.88) 100%)',
                }}
              />
              <div className="absolute bottom-3 left-4 flex items-center gap-2 text-white">
                <HardHat className="w-4 h-4 text-amber-400" />
                <span className="text-sm font-bold">Construction</span>
              </div>
            </div>
            <div className="p-5">
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Keep flatbed haulers, service utility pickups, and heavy jobsite equipment inspected and ready.
              </p>
            </div>
          </div>

          {/* Card 4: Manufacturing */}
          <div className="rq-card rounded-2xl overflow-hidden flex flex-col">
            <div className="relative h-44 w-full overflow-hidden">
              <img
                src={ASSET_IMAGES.engineWorkshop}
                alt="Precision commercial engine and industrial maintenance bay"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div
                className="absolute inset-0"
                style={{
                  background: 'linear-gradient(180deg, rgba(11,17,32,0.10) 25%, rgba(11,17,32,0.88) 100%)',
                }}
              />
              <div className="absolute bottom-3 left-4 flex items-center gap-2 text-white">
                <Factory className="w-4 h-4 text-blue-400" />
                <span className="text-sm font-bold">Manufacturing</span>
              </div>
            </div>
            <div className="p-5">
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Synchronize raw-material inbound lanes with plant production schedules and outbound carriers.
              </p>
            </div>
          </div>

          {/* Card 5: Distribution */}
          <div className="rq-card rounded-2xl overflow-hidden flex flex-col">
            <div
              className="relative h-44 w-full overflow-hidden flex items-center justify-center"
              style={{
                background: 'linear-gradient(135deg, #0B1120 0%, #172235 55%, #1E293B 100%)',
              }}
            >
              <svg viewBox="0 0 360 160" className="w-full h-full opacity-90">
                <rect x="42" y="34" width="276" height="86" rx="6" fill="#111827" stroke="#334155" strokeWidth="1.5" />
                {[68, 128, 188, 248].map((dx) => (
                  <g key={dx}>
                    <rect x={dx} y="56" width="42" height="64" rx="3" fill="#1E293B" stroke="#3B82F6" strokeWidth="1.5" />
                    <line x1={dx + 6} y1="74" x2={dx + 36} y2="74" stroke="#06B6D4" strokeWidth="1.5" strokeOpacity="0.6" />
                    <line x1={dx + 6} y1="90" x2={dx + 36} y2="90" stroke="#06B6D4" strokeWidth="1.5" strokeOpacity="0.4" />
                  </g>
                ))}
                <line x1="20" y1="126" x2="340" y2="126" stroke="#38BDF8" strokeOpacity="0.35" strokeWidth="1.5" />
              </svg>
              <div className="absolute bottom-3 left-4 flex items-center gap-2 text-white">
                <Warehouse className="w-4 h-4 text-violet-400" />
                <span className="text-sm font-bold">Distribution</span>
              </div>
            </div>
            <div className="p-5">
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Manage regional hub dock occupancy, cross-dock turnaround times, and bulk outbound loads.
              </p>
            </div>
          </div>

          {/* Card 6: Corporate Fleets */}
          <div className="rq-card rounded-2xl overflow-hidden flex flex-col">
            <div
              className="relative h-44 w-full overflow-hidden flex items-center justify-center"
              style={{
                background: 'linear-gradient(135deg, #09101E 0%, #14223B 65%, #1E3A5F 100%)',
              }}
            >
              <svg viewBox="0 0 360 160" className="w-full h-full opacity-90">
                <rect x="64" y="34" width="66" height="92" rx="4" fill="#111827" stroke="#334155" strokeWidth="1.5" />
                <rect x="140" y="22" width="84" height="104" rx="4" fill="#172235" stroke="#3B82F6" strokeWidth="1.6" />
                <rect x="234" y="48" width="62" height="78" rx="4" fill="#111827" stroke="#334155" strokeWidth="1.5" />
                {[40, 58, 76, 94].map((wy) => (
                  <line key={wy} x1="154" y1={wy} x2="210" y2={wy} stroke="#06B6D4" strokeOpacity="0.45" strokeWidth="2" />
                ))}
                <line x1="24" y1="128" x2="336" y2="128" stroke="#38BDF8" strokeOpacity="0.4" strokeWidth="1.5" />
              </svg>
              <div className="absolute bottom-3 left-4 flex items-center gap-2 text-white">
                <Building2 className="w-4 h-4 text-emerald-400" />
                <span className="text-sm font-bold">Corporate Fleets</span>
              </div>
            </div>
            <div className="p-5">
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Standardize executive sedans, hybrid field SUVs, and multi-office EV charging accountability.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 9. FINAL CALL-TO-ACTION */}
      <section className="relative py-24 overflow-hidden border-t border-b border-slate-800">
        <img
          src={ASSET_IMAGES.ctaHighway}
          alt="Heavy-duty commercial tractor leading freight convoy along dusk interstate"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(6,11,22,0.92) 0%, rgba(11,17,32,0.82) 55%, rgba(11,17,32,0.72) 100%)',
          }}
        />

        <div className="relative z-10 max-w-[1680px] mx-auto px-7 flex items-center justify-between gap-10">
          <div className="max-w-2xl">
            <p className="text-xs font-mono uppercase tracking-widest text-cyan-400 mb-3">
              Ready For Deployment
            </p>
            <h2 className="font-display text-4xl font-bold tracking-tight text-white leading-tight">
              Your Fleet. Your Operations. One Intelligent Platform.
            </h2>
            <p className="mt-4 text-sm text-slate-300 leading-relaxed">
              Launch unified vehicle monitoring, smart route dispatch, proactive maintenance workflows,
              and executive fleet analytics in minutes.
            </p>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={handleOpenDemoModal}
              className="px-6 py-3.5 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white text-sm font-semibold shadow-lg shadow-blue-600/30 transition-all cursor-pointer"
            >
              Get Started
            </button>
            <button
              type="button"
              onClick={() => onNavigate('overview')}
              className="flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#172235]/85 hover:bg-[#1E293B] border border-slate-500/50 text-white text-sm font-semibold backdrop-blur-sm transition-colors cursor-pointer"
            >
              <span>Explore Platform</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* 10. FOOTER */}
      <footer className="bg-[#080E1B] text-slate-300 border-t border-slate-800/90">
        <div className="max-w-[1680px] mx-auto px-7 py-14 grid grid-cols-12 gap-10">
          <div className="col-span-5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-blue-500 via-blue-600 to-cyan-500 flex items-center justify-center shadow-sm">
                <Route className="w-5 h-5 text-white" />
              </div>
              <div>
                <span className="font-display text-lg font-bold tracking-tight text-white block leading-none">
                  RouteIQ
                </span>
                <span className="text-[10px] font-mono tracking-wider uppercase text-cyan-400">
                  Fleet Intelligence
                </span>
              </div>
            </div>
            <p className="mt-4 text-xs text-slate-400 leading-relaxed max-w-md">
              Enterprise fleet management and logistics intelligence platform uniting live corridor
              tracking, preventive vehicle maintenance, driver dispatch, fuel oversight, and AI
              analytics.
            </p>
          </div>

          <div className="col-span-3">
            <h3 className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-4">
              Platform Navigation
            </h3>
            <ul className="space-y-2.5 text-xs">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('vehicles')}
                  className="text-slate-300 hover:text-cyan-400 transition-colors cursor-pointer"
                >
                  Fleet Management
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('live-tracking')}
                  className="text-slate-300 hover:text-cyan-400 transition-colors cursor-pointer"
                >
                  Vehicle Tracking
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('deliveries')}
                  className="text-slate-300 hover:text-cyan-400 transition-colors cursor-pointer"
                >
                  Deliveries
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('analytics')}
                  className="text-slate-300 hover:text-cyan-400 transition-colors cursor-pointer"
                >
                  Analytics
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={scrollToAbout}
                  className="text-slate-300 hover:text-cyan-400 transition-colors cursor-pointer"
                >
                  About RouteIQ
                </button>
              </li>
            </ul>
          </div>

          <div className="col-span-4">
            <h3 className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-4">
              Operations &amp; Contact
            </h3>
            <ul className="space-y-3 text-xs text-slate-300">
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>dispatch@routeiq.io</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>+1 (800) 555-0194</span>
              </li>
              <li className="flex items-center gap-2.5">
                <MapPin className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>North American Command · 400 N Michigan Ave, Chicago, IL</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-slate-800/80">
          <div className="max-w-[1680px] mx-auto px-7 py-5 flex items-center justify-between text-xs text-slate-500">
            <p>&copy; {new Date().getFullYear()} RouteIQ Technologies Inc. All rights reserved.</p>
            <p className="font-mono">Commercial Fleet Intelligence &amp; Logistics Operations</p>
          </div>
        </div>
      </footer>

      {/* GET STARTED MODAL */}
      {showGetStartedModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-6">
          <div className="rq-card rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl border border-slate-700">
            <div className="px-6 py-5 border-b border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between">
              <div>
                <p className="text-xs font-mono uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                  RouteIQ Workspace Onboarding
                </p>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                  Get Started with RouteIQ
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close Get Started modal"
                onClick={() => setShowGetStartedModal(false)}
                className="p-2 rounded-lg rq-card-elevated text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
                  Jump Directly Into Live Modules
                </p>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    {
                      label: 'Command Overview',
                      desc: 'Live fleet KPIs & corridor map',
                      section: 'overview' as NavSection,
                      icon: Activity,
                    },
                    {
                      label: 'Vehicle Management',
                      desc: 'Inspect fleet units & health status',
                      section: 'vehicles' as NavSection,
                      icon: Truck,
                    },
                    {
                      label: 'Route Planning',
                      desc: 'Build optimized multi-stop lanes',
                      section: 'route-planning' as NavSection,
                      icon: Compass,
                    },
                    {
                      label: 'AI Intelligence',
                      desc: 'Run fleet diagnostics & forecasts',
                      section: 'ai-intelligence' as NavSection,
                      icon: Sparkles,
                    },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.section}
                        type="button"
                        onClick={() => {
                          setShowGetStartedModal(false);
                          onNavigate(item.section);
                        }}
                        className="p-3.5 rounded-xl rq-card-elevated hover:border-blue-500/50 text-left flex items-start gap-3 transition-colors cursor-pointer"
                      >
                        <div className="w-9 h-9 rounded-lg bg-blue-500/15 flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-slate-900 dark:text-white">
                            {item.label}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {item.desc}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200/70 dark:border-slate-700/70">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
                  Request Enterprise Fleet Deployment
                </p>

                {demoSubmitted ? (
                  <div className="p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center gap-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        Workspace onboarding configured for {demoForm.company}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                        A deployment specialist summary has been prepared for {demoForm.email} ({demoForm.fleetSize}).
                      </p>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleDemoSubmit} className="grid grid-cols-12 gap-3 items-end">
                    <div className="col-span-4">
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                        Company Name
                      </label>
                      <input
                        type="text"
                        required
                        value={demoForm.company}
                        onChange={(e) => setDemoForm((f) => ({ ...f, company: e.target.value }))}
                        placeholder="Atlas Freight Corp"
                        className="w-full px-3 py-2 text-xs rq-input rounded-lg"
                      />
                    </div>
                    <div className="col-span-4">
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                        Work Email
                      </label>
                      <input
                        type="email"
                        required
                        value={demoForm.email}
                        onChange={(e) => setDemoForm((f) => ({ ...f, email: e.target.value }))}
                        placeholder="ops@company.com"
                        className="w-full px-3 py-2 text-xs rq-input rounded-lg"
                      />
                    </div>
                    <div className="col-span-4">
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                        Fleet Scale
                      </label>
                      <select
                        value={demoForm.fleetSize}
                        onChange={(e) => setDemoForm((f) => ({ ...f, fleetSize: e.target.value }))}
                        className="w-full px-3 py-2 text-xs rq-input rounded-lg"
                      >
                        <option value="10–25 vehicles" className="dark:bg-[#111827]">
                          10–25 vehicles
                        </option>
                        <option value="25–100 vehicles" className="dark:bg-[#111827]">
                          25–100 vehicles
                        </option>
                        <option value="100–500 vehicles" className="dark:bg-[#111827]">
                          100–500 vehicles
                        </option>
                        <option value="500+ enterprise fleet" className="dark:bg-[#111827]">
                          500+ enterprise fleet
                        </option>
                      </select>
                    </div>
                    <div className="col-span-12 flex justify-end gap-2 mt-1">
                      <button
                        type="button"
                        onClick={() => setShowGetStartedModal(false)}
                        className="px-4 py-2 rounded-lg rq-card-elevated text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-5 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white text-xs font-semibold cursor-pointer"
                      >
                        Request Deployment Access
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
