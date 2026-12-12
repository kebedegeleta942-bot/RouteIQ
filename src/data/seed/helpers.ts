/** Deterministic helpers shared by the demo seed generators. */

export function createRng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number) => Math.floor(next() * (max - min + 1)) + min;
  const float = (min: number, max: number, digits = 1) =>
    Number((next() * (max - min) + min).toFixed(digits));
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(next() * arr.length)];
  const chance = (p: number) => next() < p;
  const shuffle = <T,>(arr: readonly T[]): T[] => {
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  return { next, int, float, pick, chance, shuffle };
}

export type Rng = ReturnType<typeof createRng>;

/** Demo exchange rate used when converting between canonical USD and ETB. */
export const ETB_PER_USD = 140;
export const KM_PER_MILE = 1.609344;
export const LBS_PER_KG = 2.20462;
export const LITERS_PER_GALLON = 3.78541;

export const etbToUsd = (etb: number) => Math.round((etb / ETB_PER_USD) * 100) / 100;
export const kmToMiles = (km: number) => Math.round((km / KM_PER_MILE) * 10) / 10;
export const kgToLbs = (kg: number) => Math.round(kg * LBS_PER_KG);

const DAY_MS = 86_400_000;

export function isoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function daysAgo(now: Date, days: number, hour = 9, minute = 0): Date {
  const d = new Date(now.getTime() - days * DAY_MS);
  d.setHours(hour, minute, 0, 0);
  return d;
}

export function hoursFrom(base: Date, hours: number): Date {
  return new Date(base.getTime() + hours * 3_600_000);
}

export function pad(n: number, len = 2) {
  return String(n).padStart(len, '0');
}

export function clockLabel(d: Date) {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Today · 10:18", "Yesterday · 16:40", "Dec 08 · 14:22" */
export function relativeStamp(d: Date, now: Date) {
  const startOfDay = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((startOfDay(now) - startOfDay(d)) / DAY_MS);
  const clock = clockLabel(d);
  if (diff === 0) return `Today · ${clock}`;
  if (diff === 1) return `Yesterday · ${clock}`;
  return `${MONTHS[d.getMonth()]} ${pad(d.getDate())} · ${clock}`;
}
