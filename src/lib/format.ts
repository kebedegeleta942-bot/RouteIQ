import { GeneralSettingsState } from '../types/routeiq';
import { ETB_PER_USD, KM_PER_MILE, LBS_PER_KG } from '../data/seed/helpers';

const EUR_PER_USD = 0.92;

export interface Formatter {
  currency: GeneralSettingsState['currency'];
  distanceUnit: GeneralSettingsState['distanceUnit'];
  /** Convert canonical USD into the display currency (number only). */
  convertMoney: (usd: number) => number;
  /** "$1,240" / "Br 173,600" / "€1,140". */
  money: (usd: number, opts?: { compact?: boolean; decimals?: number }) => string;
  moneySymbol: string;
  /** Canonical km → display distance string. */
  km: (km: number, decimals?: number) => string;
  /** Canonical miles → display distance string. */
  miles: (mi: number, decimals?: number) => string;
  distanceLabel: string;
  weightKg: (kg: number) => string;
  weightLbs: (lbs: number) => string;
  /** Cost per canonical km expressed in display currency and unit. */
  costPerKm: (usdPerKm: number) => string;
}

const nf = (n: number, d = 0) =>
  n.toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d });

function compactNumber(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${nf(n / 1_000_000, 2)}M`;
  if (abs >= 10_000) return `${nf(n / 1_000, 1)}K`;
  return nf(n, 0);
}

export function makeFormatter(settings: GeneralSettingsState): Formatter {
  const { currency, distanceUnit } = settings;
  const rate = currency === 'ETB' ? ETB_PER_USD : currency === 'EUR' ? EUR_PER_USD : 1;
  const symbol = currency === 'ETB' ? 'Br ' : currency === 'EUR' ? '€' : '$';
  const metric = distanceUnit === 'kilometers';
  const convertMoney = (usd: number) => usd * rate;
  return {
    currency,
    distanceUnit,
    convertMoney,
    moneySymbol: symbol.trim(),
    money: (usd, opts) => {
      const v = convertMoney(usd);
      const sign = v < 0 ? '-' : '';
      const body = opts?.compact ? compactNumber(Math.abs(v)) : nf(Math.abs(v), opts?.decimals ?? 0);
      return `${sign}${symbol}${body}`;
    },
    km: (km, d = 0) => `${nf(metric ? km : km / KM_PER_MILE, d)} ${metric ? 'km' : 'mi'}`,
    miles: (mi, d = 0) => `${nf(metric ? mi * KM_PER_MILE : mi, d)} ${metric ? 'km' : 'mi'}`,
    distanceLabel: metric ? 'km' : 'mi',
    weightKg: (kg) => (metric ? `${nf(kg)} kg` : `${nf(kg * LBS_PER_KG)} lb`),
    weightLbs: (lbs) => (metric ? `${nf(lbs / LBS_PER_KG)} kg` : `${nf(lbs)} lb`),
    costPerKm: (usdPerKm) => {
      const perUnit = metric ? usdPerKm : usdPerKm * KM_PER_MILE;
      return `${symbol}${nf(convertMoney(perUnit), currency === 'ETB' ? 1 : 2)}/${metric ? 'km' : 'mi'}`;
    },
  };
}

export function formatDateTime(iso: string | undefined, withDate = true): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const time = d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false });
  if (!withDate) return time;
  return `${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · ${time}`;
}

export function toLocalInput(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Speed from canonical km/h in the display distance unit. */
export function speedText(kmh: number, unit: GeneralSettingsState['distanceUnit']): string {
  return unit === 'kilometers' ? `${Math.round(kmh)} km/h` : `${Math.round(kmh / 1.609344)} mph`;
}
