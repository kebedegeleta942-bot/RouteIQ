import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  ChevronDown,
  Compass,
  DollarSign,
  Fuel,
  Globe2,
  Home,
  LayoutDashboard,
  MapPin,
  Moon,
  Package,
  Radio,
  Route,
  Search,
  Send,
  Settings,
  Sliders,
  Sparkles,
  Sun,
  Truck,
  User,
  Users,
  Warehouse,
  Wrench,
} from 'lucide-react';
import { NavSection, ThemeMode, TimeframeOption } from '../types/routeiq';

interface DesktopShellProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  timeframe: TimeframeOption;
  onTimeframeChange: (tf: TimeframeOption) => void;
  selectedRegion: 'All' | 'West' | 'Midwest' | 'South' | 'Northeast';
  onSelectRegion: (region: 'All' | 'West' | 'Midwest' | 'South' | 'Northeast') => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  unreadNotificationCount: number;
  userName: string;
  userRole: string;
  children: React.ReactNode;
}

interface PrimaryNavItem {
  id: string;
  label: string;
  target: NavSection;
  matchSections: NavSection[];
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
  subItems?: Array<{
    section: NavSection;
    label: string;
    description: string;
    icon: React.ComponentType<{ className?: string }>;
    iconColor: string;
  }>;
}

const PRIMARY_NAV_ITEMS: PrimaryNavItem[] = [
  {
    id: 'home',
    label: 'Home',
    target: 'home',
    matchSections: ['home'],
    icon: Home,
    iconColor: 'text-cyan-600 dark:text-cyan-400',
  },
  {
    id: 'overview',
    label: 'Overview',
    target: 'overview',
    matchSections: ['overview'],
    icon: LayoutDashboard,
    iconColor: 'text-blue-600 dark:text-blue-400',
  },
  {
    id: 'live-tracking',
    label: 'Live Tracking',
    target: 'live-tracking',
    matchSections: ['live-tracking'],
    icon: Radio,
    iconColor: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    id: 'vehicles',
    label: 'Vehicles',
    target: 'vehicles',
    matchSections: ['vehicles', 'vehicle-performance'],
    icon: Truck,
    iconColor: 'text-amber-600 dark:text-amber-400',
    subItems: [
      {
        section: 'vehicles',
        label: 'Vehicle Management',
        description: 'Unit registry, availability & dock assignment',
        icon: Truck,
        iconColor: 'text-amber-600 dark:text-amber-400',
      },
      {
        section: 'vehicle-performance',
        label: 'Vehicle Performance',
        description: 'MPG telemetry, idle time & utilization scoring',
        icon: Activity,
        iconColor: 'text-blue-600 dark:text-blue-400',
      },
    ],
  },
  {
    id: 'drivers',
    label: 'Drivers',
    target: 'drivers',
    matchSections: ['drivers'],
    icon: Users,
    iconColor: 'text-indigo-600 dark:text-indigo-400',
  },
  {
    id: 'deliveries',
    label: 'Deliveries',
    target: 'deliveries',
    matchSections: ['deliveries', 'dispatch'],
    icon: Package,
    iconColor: 'text-sky-600 dark:text-sky-400',
    subItems: [
      {
        section: 'deliveries',
        label: 'Delivery Management',
        description: 'Customer manifests, SLA tracking & POD',
        icon: Package,
        iconColor: 'text-sky-600 dark:text-sky-400',
      },
      {
        section: 'dispatch',
        label: 'Dispatch Management',
        description: 'Active corridor assignments & route actions',
        icon: Send,
        iconColor: 'text-blue-600 dark:text-blue-400',
      },
    ],
  },
  {
    id: 'route-planning',
    label: 'Route Planning',
    target: 'route-planning',
    matchSections: ['route-planning'],
    icon: Compass,
    iconColor: 'text-teal-600 dark:text-teal-400',
  },
  {
    id: 'maintenance',
    label: 'Maintenance',
    target: 'maintenance',
    matchSections: ['maintenance'],
    icon: Wrench,
    iconColor: 'text-orange-600 dark:text-orange-400',
  },
  {
    id: 'fuel',
    label: 'Fuel & Energy',
    target: 'fuel',
    matchSections: ['fuel'],
    icon: Fuel,
    iconColor: 'text-lime-600 dark:text-lime-400',
  },
  {
    id: 'analytics',
    label: 'Analytics',
    target: 'analytics',
    matchSections: ['analytics', 'cost-management'],
    icon: BarChart3,
    iconColor: 'text-violet-600 dark:text-violet-400',
    subItems: [
      {
        section: 'analytics',
        label: 'Analytics & Reports',
        description: 'On-time trends, corridor benchmarks & exports',
        icon: BarChart3,
        iconColor: 'text-violet-600 dark:text-violet-400',
      },
      {
        section: 'cost-management',
        label: 'Cost Management',
        description: 'Operating budgets, cost/mile & variance control',
        icon: DollarSign,
        iconColor: 'text-emerald-600 dark:text-emerald-400',
      },
    ],
  },
  {
    id: 'ai-intelligence',
    label: 'AI Intelligence',
    target: 'ai-intelligence',
    matchSections: ['ai-intelligence'],
    icon: Sparkles,
    iconColor: 'text-fuchsia-600 dark:text-fuchsia-400',
  },
  {
    id: 'hubs',
    label: 'Hubs & Depots',
    target: 'hubs',
    matchSections: ['hubs'],
    icon: Warehouse,
    iconColor: 'text-rose-600 dark:text-rose-400',
  },
  {
    id: 'settings',
    label: 'Settings',
    target: 'general-settings',
    matchSections: [
      'general-settings',
      'organization-settings',
      'user-profile',
      'notifications',
    ],
    icon: Settings,
    iconColor: 'text-slate-600 dark:text-slate-300',
    subItems: [
      {
        section: 'general-settings',
        label: 'General Settings',
        description: 'Display units, currency & map defaults',
        icon: Sliders,
        iconColor: 'text-slate-600 dark:text-slate-300',
      },
      {
        section: 'organization-settings',
        label: 'Organization Settings',
        description: 'Fleet company profile, DOT/MC & SLA targets',
        icon: Building2,
        iconColor: 'text-blue-600 dark:text-blue-400',
      },
      {
        section: 'user-profile',
        label: 'User Profile',
        description: 'Director credentials, shift & alert settings',
        icon: User,
        iconColor: 'text-indigo-600 dark:text-indigo-400',
      },
      {
        section: 'notifications',
        label: 'Notifications',
        description: 'Corridor alerts, maintenance & dock capacity feed',
        icon: Bell,
        iconColor: 'text-amber-600 dark:text-amber-400',
      },
    ],
  },
];

const MODULE_META: Record<
  NavSection,
  { group: string; title: string; subtitle: string }
> = {
  home: {
    group: 'Platform',
    title: 'RouteIQ Fleet Intelligence',
    subtitle: 'Unified commercial fleet monitoring, dispatch & analytics platform',
  },
  overview: {
    group: 'Operations',
    title: 'Command Overview',
    subtitle: 'Live North American fleet status, KPIs, corridor map & operational trends',
  },
  'live-tracking': {
    group: 'Operations',
    title: 'Live Tracking',
    subtitle: 'Real-time corridor telemetry, weather advisories & active vehicle pins',
  },
  vehicles: {
    group: 'Operations',
    title: 'Vehicle Management',
    subtitle: 'Tractors, refrigerated vans, electric units & asset availability',
  },
  drivers: {
    group: 'Operations',
    title: 'Driver Management',
    subtitle: 'CDL roster, HOS remaining hours, safety scores & assignments',
  },
  deliveries: {
    group: 'Operations',
    title: 'Delivery Management',
    subtitle: 'Enterprise customer shipments, cold-chain SLAs & delivery progress',
  },
  dispatch: {
    group: 'Operations',
    title: 'Dispatch Management',
    subtitle: 'Active corridor manifests, status resolution & CSV export',
  },
  'route-planning': {
    group: 'Operations',
    title: 'Route Planning',
    subtitle: 'Multi-stop corridor builder with transit, fuel & toll optimization',
  },
  maintenance: {
    group: 'Fleet Management',
    title: 'Maintenance Management',
    subtitle: 'Preventive service schedules, shop bay orders & odometer intervals',
  },
  fuel: {
    group: 'Fleet Management',
    title: 'Fuel & Energy Management',
    subtitle:
      'Monitor fuel consumption, manage electric vehicle charging, track energy costs, and optimize fleet energy efficiency from one centralized platform.',
  },
  'vehicle-performance': {
    group: 'Fleet Management',
    title: 'Vehicle Performance',
    subtitle: 'Fuel economy benchmarks, idle time ratios & safety event telemetry',
  },
  hubs: {
    group: 'Fleet Management',
    title: 'Hubs & Depots',
    subtitle: 'Regional distribution terminals, dock door occupancy & turnaround',
  },
  analytics: {
    group: 'Intelligence',
    title: 'Analytics & Reports',
    subtitle: 'Historical on-time delivery trends, corridor benchmarks & fleet mix',
  },
  'cost-management': {
    group: 'Intelligence',
    title: 'Cost Management',
    subtitle: 'Operating expense budgets, cost-per-mile analysis & variance ledger',
  },
  'ai-intelligence': {
    group: 'Intelligence',
    title: 'AI Intelligence Assistant',
    subtitle: 'Gemini-powered route diagnostics, delay mitigation & fleet briefing',
  },
  notifications: {
    group: 'System',
    title: 'Notifications Center',
    subtitle: 'Operational alerts, corridor advisories & maintenance reminders',
  },
  'organization-settings': {
    group: 'System',
    title: 'Organization Settings',
    subtitle: 'Carrier registration, SLA thresholds & automated rerouting policy',
  },
  'user-profile': {
    group: 'System',
    title: 'User Profile',
    subtitle: 'Account details, shift windows & personal alert preferences',
  },
  'general-settings': {
    group: 'System',
    title: 'General Settings',
    subtitle: 'Theme appearance, measurement units, currency & map defaults',
  },
};

export const DesktopShell: React.FC<DesktopShellProps> = ({
  activeSection,
  onSelectSection,
  searchQuery,
  onSearchChange,
  timeframe,
  onTimeframeChange,
  selectedRegion,
  onSelectRegion,
  theme,
  onToggleTheme,
  unreadNotificationCount,
  userName,
  userRole,
  children,
}) => {
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const navRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenDropdownId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const currentMeta = MODULE_META[activeSection];

  const activePrimaryGroup = PRIMARY_NAV_ITEMS.find((item) =>
    item.matchSections.includes(activeSection)
  );

  return (
    <div className="min-h-screen flex flex-col rq-app-shell transition-colors">
      {/* TIER 1: Main Application Header (Full-Width, Zero Sidebar) */}
      <header className="sticky top-0 z-50 h-16 rq-header-surface border-b px-7 flex items-center justify-between gap-6">
        {/* Left: RouteIQ Logo + Regional Scope */}
        <div className="flex items-center gap-6 shrink-0">
          <button
            type="button"
            onClick={() => onSelectSection('home')}
            className="flex items-center gap-2.5 text-left group whitespace-nowrap shrink-0"
          >
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-blue-500 via-blue-600 to-cyan-500 flex items-center justify-center shadow-sm shadow-blue-500/25">
              <Route className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white block leading-none">
                RouteIQ
              </span>
              <span className="text-[10px] font-mono tracking-wider uppercase text-cyan-600 dark:text-cyan-400">
                Fleet Command
              </span>
            </div>
          </button>

          <div className="h-6 w-px bg-slate-300 dark:bg-slate-700" />

          <div className="flex items-center gap-2 text-xs rq-card-elevated px-2.5 py-1.5 rounded-lg">
            <Globe2 className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
            <select
              aria-label="Corridor Region Filter"
              value={selectedRegion}
              onChange={(e) =>
                onSelectRegion(
                  e.target.value as 'All' | 'West' | 'Midwest' | 'South' | 'Northeast'
                )
              }
              className="bg-transparent font-medium text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer pr-1"
            >
              <option value="All" className="dark:bg-[#111827]">
                All North America
              </option>
              <option value="West" className="dark:bg-[#111827]">
                West Region
              </option>
              <option value="Midwest" className="dark:bg-[#111827]">
                Midwest Region
              </option>
              <option value="South" className="dark:bg-[#111827]">
                South Region
              </option>
              <option value="Northeast" className="dark:bg-[#111827]">
                Northeast Region
              </option>
            </select>
          </div>
        </div>

        {/* Center: Global Search + Timeframe Switch */}
        <div className="flex items-center gap-4 flex-1 max-w-2xl">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search routes, vehicles, registration #, drivers, deliveries, or hubs..."
              className="w-full h-9 pl-9 pr-3 text-sm rq-input rounded-lg placeholder:text-slate-400 transition-colors"
            />
          </div>

          <div className="flex items-center rq-card-elevated p-1 rounded-lg shrink-0">
            {(['Today', '7 Days', '30 Days'] as const).map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => onTimeframeChange(tf)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  timeframe === tf
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>
        </div>

        {/* Right: Notifications, Theme Switcher, User Profile */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onSelectSection('notifications')}
            title="Notifications Center"
            className={`relative p-2 rounded-lg border transition-colors ${
              activeSection === 'notifications'
                ? 'bg-blue-600/15 border-blue-500/40 text-blue-600 dark:text-cyan-400'
                : 'rq-card-elevated text-slate-600 dark:text-slate-300 hover:border-blue-500/40'
            }`}
          >
            <Bell className="w-4 h-4" />
            {unreadNotificationCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white font-mono text-[10px] font-bold flex items-center justify-center">
                {unreadNotificationCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="p-2 rounded-lg rq-card-elevated text-slate-600 dark:text-slate-300 hover:border-blue-500/40 transition-colors"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-slate-700" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectSection('user-profile')}
            className={`flex items-center gap-2.5 pl-3 pr-2.5 py-1.5 rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              activeSection === 'user-profile'
                ? 'bg-blue-600/15 border-blue-500/40'
                : 'rq-card-elevated hover:border-blue-500/40'
            }`}
          >
            {!avatarFailed ? (
              <img
                src="/src/assets/images/avatar_dispatch_lead_1796928075768.jpg"
                alt={userName}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="w-7 h-7 rounded-full object-cover border border-blue-500/40"
              />
            ) : (
              <div className="w-7 h-7 rounded-full bg-blue-600 text-white text-xs font-semibold flex items-center justify-center">
                EV
              </div>
            )}
            <div className="text-left leading-tight">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {userName}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {userRole}
              </p>
            </div>
          </button>
        </div>
      </header>

      {/* TIER 2: Premium Horizontal Navigation Bar */}
      <div
        ref={navRef}
        className="sticky top-16 z-40 rq-header-surface border-b px-7 shadow-xs"
      >
        <nav
          aria-label="Primary Horizontal Navigation"
          className="flex items-center gap-1 overflow-x-auto no-scrollbar"
        >
          {PRIMARY_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = item.matchSections.includes(activeSection);
            const hasSub = Boolean(item.subItems && item.subItems.length > 0);
            const isDropdownOpen = openDropdownId === item.id;

            return (
              <div key={item.id} className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onSelectSection(item.target);
                    if (hasSub) {
                      setOpenDropdownId(isDropdownOpen ? null : item.id);
                    } else {
                      setOpenDropdownId(null);
                    }
                  }}
                  className={`relative flex items-center gap-2 px-3 py-3 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    isActive
                      ? 'border-blue-500 text-blue-600 dark:text-cyan-400 bg-blue-500/10'
                      : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${item.iconColor}`} />
                  <span>{item.label}</span>
                  {hasSub && (
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                        isDropdownOpen ? 'rotate-180' : ''
                      }`}
                    />
                  )}
                </button>

                {/* Dropdown Panel for Multi-Module Tabs */}
                {hasSub && isDropdownOpen && item.subItems && (
                  <div className="fixed mt-0.5 w-72 rq-card rounded-xl shadow-xl p-1.5 z-50">
                    {item.subItems.map((sub) => {
                      const SubIcon = sub.icon;
                      const subActive = activeSection === sub.section;
                      return (
                        <button
                          key={sub.section}
                          type="button"
                          onClick={() => {
                            onSelectSection(sub.section);
                            setOpenDropdownId(null);
                          }}
                          className={`w-full flex items-start gap-3 p-2.5 rounded-lg text-left transition-colors ${
                            subActive
                              ? 'bg-blue-600/15 text-blue-600 dark:text-cyan-300'
                              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          <SubIcon className={`w-4 h-4 mt-0.5 shrink-0 ${sub.iconColor}`} />
                          <div>
                            <p className="text-xs font-semibold">{sub.label}</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {sub.description}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </div>

      {/* Contextual Workspace Header + Sub-Module Horizontal Switcher */}
      {activeSection === 'home' ? (
        <main className="flex-1 w-full">{children}</main>
      ) : (
        <div className="max-w-[1680px] w-full mx-auto px-7 pt-6 pb-10 flex-1">
          <div className="flex items-center justify-between gap-6 pb-5 mb-6 border-b border-slate-300/70 dark:border-slate-800">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1">
                <span className="text-cyan-600 dark:text-cyan-400 font-medium">{currentMeta.group}</span>
                <span aria-hidden="true">/</span>
                <span className="text-slate-800 dark:text-slate-200 font-medium">
                  {currentMeta.title}
                </span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {currentMeta.title}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {currentMeta.subtitle}
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {activePrimaryGroup?.subItems && (
                <div className="flex items-center rq-card-elevated p-1 rounded-lg">
                  {activePrimaryGroup.subItems.map((sub) => (
                    <button
                      key={sub.section}
                      type="button"
                      onClick={() => onSelectSection(sub.section)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        activeSection === sub.section
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {sub.label}
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => onSelectSection('route-planning')}
                className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white text-xs font-semibold rounded-lg shadow-sm shadow-blue-600/20 transition-all whitespace-nowrap shrink-0"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>Plan New Route</span>
              </button>
            </div>
          </div>

          {children}
        </div>
      )}
    </div>
  );
};
