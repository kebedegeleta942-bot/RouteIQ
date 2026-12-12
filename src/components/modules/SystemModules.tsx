import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Building2,
  CheckCheck,
  CheckCircle2,
  Moon,
  Save,
  Sliders,
  Sun,
  User,
} from 'lucide-react';
import {
  AppNotification,
  GeneralSettingsState,
  NavSection,
  OrganizationSettingsState,
  ThemeMode,
  TimeframeOption,
  UserProfileState,
} from '../../types/routeiq';

// -----------------------------------------------------------------------------
// MODULE 15: NOTIFICATIONS
// -----------------------------------------------------------------------------
interface NotificationsViewProps {
  notifications: AppNotification[];
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onNavigate: (section: NavSection) => void;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  notifications,
  onMarkRead,
  onMarkAllRead,
  onNavigate,
}) => {
  const [catFilter, setCatFilter] = useState<'All' | AppNotification['category']>('All');

  const filtered =
    catFilter === 'All'
      ? notifications
      : notifications.filter((n) => n.category === catFilter);

  return (
    <div className="space-y-6">
      <div className="rq-card rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700/70 flex items-center justify-between gap-4">
          <div className="flex items-center gap-1 rq-card-elevated p-1 rounded-lg">
            {(
              ['All', 'Delay Alerts', 'Maintenance', 'Hub Capacity', 'Fuel & Billing'] as const
            ).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCatFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  catFilter === cat
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onMarkAllRead}
            className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/30 rounded-lg transition-colors"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            <span>Mark All Read</span>
          </button>
        </div>

        <div className="divide-y divide-slate-200/70 dark:divide-slate-700/60">
          {filtered.map((n) => (
            <div
              key={n.id}
              className={`p-5 flex items-start justify-between gap-6 transition-colors ${
                n.read
                  ? 'bg-transparent'
                  : 'bg-blue-500/8 dark:bg-blue-500/10'
              }`}
            >
              <div className="flex items-start gap-3.5">
                <div
                  className={`p-2 rounded-lg mt-0.5 ${
                    n.severity === 'High'
                      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                      : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {n.severity === 'High' ? (
                    <AlertTriangle className="w-4 h-4" />
                  ) : (
                    <Bell className="w-4 h-4" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {n.category}
                    </span>
                    <span>·</span>
                    <span>{n.timestamp}</span>
                    {!n.read && (
                      <>
                        <span>·</span>
                        <span className="font-semibold text-blue-600 dark:text-blue-400">
                          Unread
                        </span>
                      </>
                    )}
                  </div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
                    {n.title}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-3xl leading-relaxed">
                    {n.message}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {!n.read && (
                  <button
                    type="button"
                    onClick={() => onMarkRead(n.id)}
                    className="px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Mark Read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onMarkRead(n.id);
                    onNavigate(n.targetSection);
                  }}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-slate-900 dark:bg-blue-600 text-white rounded-lg hover:opacity-90"
                >
                  <span>Inspect</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// -----------------------------------------------------------------------------
// MODULE 16: ORGANIZATION SETTINGS
// -----------------------------------------------------------------------------
interface OrganizationSettingsViewProps {
  settings: OrganizationSettingsState;
  onSave: (next: OrganizationSettingsState) => void;
}

export const OrganizationSettingsView: React.FC<OrganizationSettingsViewProps> = ({
  settings,
  onSave,
}) => {
  const [form, setForm] = useState<OrganizationSettingsState>(settings);
  const [savedToast, setSavedToast] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(form);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 3000);
  };

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-12 gap-6 items-start">
      <div className="col-span-8 rq-card rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700/70 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-blue-500/15 border border-blue-500/25">
              <Building2 className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Carrier &amp; Organization Identity
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                DOT authority, headquarters, and enterprise SLA compliance parameters
              </p>
            </div>
          </div>
          {savedToast && (
            <span className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
              Saved
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Organization Name
            </label>
            <input
              type="text"
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              className="w-full h-9 px-3 text-sm rq-input rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Headquarters
            </label>
            <input
              type="text"
              value={form.hqLocation}
              onChange={(e) => setForm({ ...form, hqLocation: e.target.value })}
              className="w-full h-9 px-3 text-sm rq-input rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              USDOT Authority Number
            </label>
            <input
              type="text"
              value={form.dotNumber}
              onChange={(e) => setForm({ ...form, dotNumber: e.target.value })}
              className="w-full h-9 px-3 text-sm font-mono rq-input rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              MC Operating Authority
            </label>
            <input
              type="text"
              value={form.mcNumber}
              onChange={(e) => setForm({ ...form, mcNumber: e.target.value })}
              className="w-full h-9 px-3 text-sm font-mono rq-input rounded-lg"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              On-Time SLA Target (%)
            </label>
            <input
              type="number"
              step="0.5"
              value={form.onTimeTargetPct}
              onChange={(e) =>
                setForm({ ...form, onTimeTargetPct: Number(e.target.value) })
              }
              className="w-full h-9 px-3 text-sm font-mono rq-input rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Max Dock Turnaround (min)
            </label>
            <input
              type="number"
              value={form.maxDockTurnaroundMins}
              onChange={(e) =>
                setForm({ ...form, maxDockTurnaroundMins: Number(e.target.value) })
              }
              className="w-full h-9 px-3 text-sm font-mono rq-input rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Fuel Alert Cap ($/gal)
            </label>
            <input
              type="number"
              step="0.05"
              value={form.fuelPriceThresholdUsd}
              onChange={(e) =>
                setForm({ ...form, fuelPriceThresholdUsd: Number(e.target.value) })
              }
              className="w-full h-9 px-3 text-sm font-mono rq-input rounded-lg"
            />
          </div>
        </div>

        <label className="flex items-center justify-between p-3.5 rounded-lg rq-card-elevated cursor-pointer">
          <div>
            <p className="text-sm font-medium text-slate-900 dark:text-white">
              Automated Weather &amp; Corridor Reroute Suggestions
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Automatically flag alternate highway lanes when delays exceed 30 minutes
            </p>
          </div>
          <input
            type="checkbox"
            checked={form.autoRerouteEnabled}
            onChange={(e) => setForm({ ...form, autoRerouteEnabled: e.target.checked })}
            className="w-4 h-4 accent-blue-600"
          />
        </label>

        <div className="flex justify-end">
          <button
            type="submit"
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            <span>Save Organization Settings</span>
          </button>
        </div>
      </div>

      <div className="col-span-4 rq-card rounded-xl p-5 space-y-3">
        <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
          Access Control Matrix
        </h4>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Active enterprise seats across RouteIQ command desks
        </p>
        <div className="space-y-2.5 pt-2 text-xs">
          {[
            { role: 'Fleet Operations Director', seats: 2, access: 'Full Control' },
            { role: 'Regional Corridor Dispatcher', seats: 14, access: 'Dispatch & Tracking' },
            { role: 'Hub Dock Manager', seats: 10, access: 'Hubs & Maintenance' },
            { role: 'Finance & Cost Analyst', seats: 4, access: 'Analytics & Budgets' },
          ].map((r) => (
            <div
              key={r.role}
              className="flex items-center justify-between p-2.5 rounded-lg rq-card-elevated"
            >
              <div>
                <p className="font-medium text-slate-900 dark:text-white">{r.role}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{r.access}</p>
              </div>
              <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                {r.seats} seats
              </span>
            </div>
          ))}
        </div>
      </div>
    </form>
  );
};

// -----------------------------------------------------------------------------
// MODULE 17: USER PROFILE
// -----------------------------------------------------------------------------
interface UserProfileViewProps {
  profile: UserProfileState;
  onSave: (next: UserProfileState) => void;
}

export const UserProfileView: React.FC<UserProfileViewProps> = ({ profile, onSave }) => {
  const [form, setForm] = useState<UserProfileState>(profile);
  const [savedToast, setSavedToast] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(form);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 3000);
  };

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-12 gap-6 items-start">
      <div className="col-span-4 rq-card rounded-xl p-6 text-center">
        <img
          src="/src/assets/images/avatar_dispatch_lead_1796928075768.jpg"
          alt={form.fullName}
          referrerPolicy="no-referrer"
          className="w-24 h-24 rounded-full object-cover mx-auto border-2 border-blue-500/40"
        />
        <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-4">
          {form.fullName}
        </h3>
        <p className="text-xs font-medium text-blue-600 dark:text-blue-400 mt-0.5">
          {form.roleTitle}
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
          {form.shiftWindow}
        </p>
        <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-700/70 text-left space-y-2 text-xs">
          <div className="flex justify-between">
            <span className="text-slate-500 dark:text-slate-400">Scope</span>
            <span className="font-medium text-slate-900 dark:text-white">
              {form.primaryRegion}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500 dark:text-slate-400">2FA Status</span>
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
              Hardware Key Verified
            </span>
          </div>
        </div>
      </div>

      <div className="col-span-8 rq-card rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700/70 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-purple-500/15 border border-purple-500/25">
              <User className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Operator Account &amp; Alert Preferences
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Manage command desk contact info and daily briefing delivery
              </p>
            </div>
          </div>
          {savedToast && (
            <span className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
              Profile Updated
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Full Name
            </label>
            <input
              type="text"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="w-full h-9 px-3 text-sm rq-input rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Role Title
            </label>
            <input
              type="text"
              value={form.roleTitle}
              onChange={(e) => setForm({ ...form, roleTitle: e.target.value })}
              className="w-full h-9 px-3 text-sm rq-input rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Work Email
            </label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full h-9 px-3 text-sm rq-input rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Direct Dispatch Phone
            </label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full h-9 px-3 text-sm rq-input rounded-lg"
            />
          </div>
        </div>

        <div className="space-y-3 pt-2">
          <label className="flex items-center justify-between p-3.5 rounded-lg rq-card-elevated cursor-pointer">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                Morning Corridor Executive Digest
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Receive 06:00 CT summary of delayed corridors and PM maintenance risks
              </p>
            </div>
            <input
              type="checkbox"
              checked={form.emailDigestEnabled}
              onChange={(e) =>
                setForm({ ...form, emailDigestEnabled: e.target.checked })
              }
              className="w-4 h-4 accent-blue-600"
            />
          </label>

          <label className="flex items-center justify-between p-3.5 rounded-lg rq-card-elevated cursor-pointer">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                Real-Time SLA Breach Desk Alerts
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Surface high-severity corridor delays in the header notification feed
              </p>
            </div>
            <input
              type="checkbox"
              checked={form.desktopAlertsEnabled}
              onChange={(e) =>
                setForm({ ...form, desktopAlertsEnabled: e.target.checked })
              }
              className="w-4 h-4 accent-blue-600"
            />
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            <span>Save Profile</span>
          </button>
        </div>
      </div>
    </form>
  );
};

// -----------------------------------------------------------------------------
// MODULE 18: GENERAL SETTINGS
// -----------------------------------------------------------------------------
interface GeneralSettingsViewProps {
  settings: GeneralSettingsState;
  theme: ThemeMode;
  onSetTheme: (mode: ThemeMode) => void;
  onSave: (next: GeneralSettingsState) => void;
}

export const GeneralSettingsView: React.FC<GeneralSettingsViewProps> = ({
  settings,
  theme,
  onSetTheme,
  onSave,
}) => {
  const [form, setForm] = useState<GeneralSettingsState>(settings);
  const [savedToast, setSavedToast] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(form);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 3000);
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-4xl rq-card rounded-xl p-6 space-y-6">
      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700/70 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg rq-card-elevated">
            <Sliders className="w-5 h-5 text-slate-700 dark:text-slate-300" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Workspace &amp; Display Preferences
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Configure appearance theme, measurement units, and default analytics window
            </p>
          </div>
        </div>
        {savedToast && (
          <span className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="w-4 h-4" />
            Preferences Applied
          </span>
        )}
      </div>

      {/* Appearance Selector */}
      <div>
        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
          Interface Theme
        </label>
        <div className="grid grid-cols-2 gap-4 max-w-md">
          <button
            type="button"
            onClick={() => onSetTheme('light')}
            className={`flex items-center gap-3 p-3.5 rounded-xl border text-left transition-colors ${
              theme === 'light'
                ? 'border-blue-500 bg-blue-500/15'
                : 'rq-card-elevated hover:border-blue-500/40'
            }`}
          >
            <Sun className="w-5 h-5 text-amber-500" />
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Light Workspace
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                High-clarity daylight enterprise palette
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSetTheme('dark')}
            className={`flex items-center gap-3 p-3.5 rounded-xl border text-left transition-colors ${
              theme === 'dark'
                ? 'border-blue-500 bg-blue-500/15'
                : 'rq-card-elevated hover:border-blue-500/40'
            }`}
          >
            <Moon className="w-5 h-5 text-cyan-400" />
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Dark Command
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Low-glare dispatch room surface
              </p>
            </div>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4 pt-2">
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Distance &amp; Economy Units
          </label>
          <select
            value={form.distanceUnit}
            onChange={(e) =>
              setForm({
                ...form,
                distanceUnit: e.target.value as 'miles' | 'kilometers',
              })
            }
            className="w-full h-9 px-3 text-sm rq-input rounded-lg"
          >
            <option value="miles">Imperial (Miles / Gallons)</option>
            <option value="kilometers">Metric (Kilometers / Liters)</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Reporting Currency
          </label>
          <select
            value={form.currency}
            onChange={(e) =>
              setForm({
                ...form,
                currency: e.target.value as 'USD' | 'ETB' | 'EUR',
              })
            }
            className="w-full h-9 px-3 text-sm rq-input rounded-lg"
          >
            <option value="USD">USD ($)</option>
            <option value="ETB">ETB (Br) — demo rate</option>
            <option value="EUR">EUR (€)</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Default Analytics Window
          </label>
          <select
            value={form.defaultTimeframe}
            onChange={(e) =>
              setForm({
                ...form,
                defaultTimeframe: e.target.value as TimeframeOption,
              })
            }
            className="w-full h-9 px-3 text-sm rq-input rounded-lg"
          >
            <option value="Today">Today</option>
            <option value="7 Days">7 Days</option>
            <option value="30 Days">30 Days</option>
          </select>
        </div>
      </div>

      <div className="flex justify-end pt-2">
        <button
          type="submit"
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg flex items-center gap-2"
        >
          <Save className="w-4 h-4" />
          <span>Save General Settings</span>
        </button>
      </div>
    </form>
  );
};
