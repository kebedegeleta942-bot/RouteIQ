/**
 * Simulated fleet telemetry.
 *
 * Nothing here comes from a GPS device. Positions are interpolated along the
 * seeded Ethiopian road graph from each route's progress, and speeds, signal
 * ages and safety events are generated deterministically from record ids so the
 * demo is stable. Every consumer must label the output as simulated.
 */
import { journeyPath, speedKmh } from '../store/builders';
import type { FleetState } from '../store/fleetReducer';
import type { Dispatch, FleetVehicle, FreightRoute, Geofence, HubNode } from '../types/routeiq';

export interface LatLng {
  lat: number;
  lng: number;
}
export interface PathPoint extends LatLng {
  /** Cumulative distance from the start, km. */
  km: number;
  hubId?: string;
}

/* ---------- deterministic noise ---------- */
export function hash01(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 100000;
}

export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/* ---------- paths ---------- */
export function routeHubIds(route: FreightRoute): string[] {
  return [route.originId, ...route.waypointIds, route.destinationId];
}

export function routePath(route: FreightRoute, hubs: HubNode[]): PathPoint[] {
  const byId = new Map(hubs.map((h) => [h.id, h]));
  const ids = journeyPath(routeHubIds(route)).filter((id) => byId.get(id)?.lat !== undefined);
  const out: PathPoint[] = [];
  let km = 0;
  ids.forEach((id, i) => {
    const h = byId.get(id)!;
    const pt = { lat: h.lat!, lng: h.lng! };
    if (i > 0) km += haversineKm(out[i - 1], pt);
    out.push({ ...pt, km, hubId: id });
  });
  return out;
}

export function pathLengthKm(path: PathPoint[]): number {
  return path.length ? path[path.length - 1].km : 0;
}

export function pointAtFraction(path: PathPoint[], f: number): LatLng & { heading: number } {
  if (!path.length) return { lat: 9.03, lng: 38.74, heading: 0 };
  if (path.length === 1) return { ...path[0], heading: 0 };
  const total = pathLengthKm(path) || 1;
  const target = Math.min(1, Math.max(0, f)) * total;
  let i = 1;
  while (i < path.length - 1 && path[i].km < target) i++;
  const a = path[i - 1];
  const b = path[i];
  const span = b.km - a.km || 1;
  const t = Math.min(1, Math.max(0, (target - a.km) / span));
  const heading = (Math.atan2(b.lng - a.lng, b.lat - a.lat) * 180) / Math.PI;
  return { lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t, heading };
}

/** Planned path up to a fraction, resampled so partial paths render smoothly. */
export function sliceBetween(path: PathPoint[], from: number, to: number, steps = 40): Array<LatLng & { f: number }> {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const f = from + ((to - from) * i) / steps;
    const p = pointAtFraction(path, f);
    return { lat: p.lat, lng: p.lng, f };
  });
}

export function nearestHub(p: LatLng, hubs: HubNode[]): { hub: HubNode; km: number } | null {
  let best: { hub: HubNode; km: number } | null = null;
  hubs.forEach((h) => {
    if (h.lat === undefined || h.lng === undefined) return;
    const km = haversineKm(p, { lat: h.lat, lng: h.lng });
    if (!best || km < best.km) best = { hub: h, km };
  });
  return best;
}

export function describeLocation(p: LatLng, hubs: HubNode[]): string {
  const n = nearestHub(p, hubs);
  if (!n) return `${p.lat.toFixed(3)}, ${p.lng.toFixed(3)}`;
  return n.km < 3 ? `At ${n.hub.city} (${n.hub.code})` : `${Math.round(n.km)} km from ${n.hub.city}`;
}

/* ---------- live telemetry ---------- */
export type TrackingStatus = 'Moving' | 'Paused' | 'Stationary' | 'Parked' | 'In workshop' | 'Charging' | 'Signal delayed';

export interface VehicleTelemetry {
  vehicleId: string;
  lat: number;
  lng: number;
  heading: number;
  speedKmh: number;
  status: TrackingStatus;
  secondsSinceUpdate: number;
  routeId: string | null;
  dispatch: Dispatch | null;
  progressPct: number;
  destinationHubId: string | null;
  etaIso: string | null;
  remainingKm: number;
  deviationKm: number;
  locationLabel: string;
}

const TICK_MS = 30_000;

export function buildTelemetry(state: FleetState, now = Date.now()): VehicleTelemetry[] {
  const bucket = Math.floor(now / TICK_MS);
  const routes = new Map(state.routes.map((r) => [r.id, r]));
  const hubs = state.hubs;
  const hubByCode = new Map(hubs.map((h) => [h.code, h]));
  return state.vehicles.map((v) => {
    const route = v.currentRouteId ? routes.get(v.currentRouteId) ?? null : null;
    const dispatch = route ? state.dispatches.find((d) => d.routeId === route.id && ['In Progress', 'Paused', 'Delayed'].includes(d.status)) ?? null : null;
    const onTrip = !!route && route.status !== 'Completed' && route.status !== 'Scheduled' && !!dispatch;
    if (onTrip && route) {
      const path = routePath(route, hubs);
      const f = Math.min(0.995, Math.max(0.01, route.progressPct / 100));
      const pos = pointAtFraction(path, f);
      const total = pathLengthKm(path);
      const remainingKm = total * (1 - f);
      const paused = dispatch!.status === 'Paused';
      const noise = hash01(`${v.id}:${bucket}`);
      const limit = speedKmh(v);
      let speed = paused ? 0 : Math.round(limit * (0.82 + noise * 0.36));
      if (route.status === 'Delayed' && !paused) speed = Math.round(speed * 0.7);
      const delayedSignal = !paused && hash01(`${v.id}:sig`) < 0.07;
      const secondsSinceUpdate = delayedSignal ? 420 + Math.round(hash01(`${v.id}:${bucket}:s`) * 300) : paused ? 90 + Math.round(noise * 120) : 4 + Math.round(noise * 24);
      const hoursLeft = speed > 5 ? remainingKm / Math.max(20, speed) : remainingKm / limit;
      return {
        vehicleId: v.id, lat: pos.lat, lng: pos.lng, heading: pos.heading, speedKmh: speed,
        status: delayedSignal ? 'Signal delayed' : paused ? 'Paused' : speed < 4 ? 'Stationary' : 'Moving',
        secondsSinceUpdate, routeId: route.id, dispatch, progressPct: route.progressPct,
        destinationHubId: route.destinationId, etaIso: new Date(now + hoursLeft * 3_600_000).toISOString(), remainingKm,
        deviationKm: route.deviationKm ?? 0, locationLabel: describeLocation(pos, hubs),
      };
    }
    const home = hubByCode.get(v.homeHubCode) ?? hubs[0];
    const jitter = (k: string) => (hash01(`${v.id}:${k}`) - 0.5) * 0.012;
    const lat = (home?.lat ?? 9.03) + jitter('lat');
    const lng = (home?.lng ?? 38.74) + jitter('lng');
    const status: TrackingStatus = v.status === 'Maintenance' ? 'In workshop' : v.status === 'Charging' ? 'Charging' : 'Parked';
    return {
      vehicleId: v.id, lat, lng, heading: 0, speedKmh: 0, status,
      secondsSinceUpdate: 120 + Math.round(hash01(`${v.id}:${bucket}`) * 900), routeId: null, dispatch: null, progressPct: 0,
      destinationHubId: null, etaIso: null, remainingKm: 0, deviationKm: 0, locationLabel: home ? `At ${home.city} (${home.code})` : 'Depot',
    };
  });
}

export function formatAge(seconds: number): string {
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} min ago`;
  return `${Math.round(seconds / 3600)} h ago`;
}

/* ---------- planned vs actual path (deviation) ---------- */
export interface DeviationView {
  routeId: string;
  vehicleId: string;
  driverName: string;
  deviationKm: number;
  note: string;
  startedAt: string;
  planned: LatLng[];
  actual: LatLng[];
  status: 'Active' | 'Returned to route';
}

export function buildDeviations(state: FleetState, now = Date.now()): DeviationView[] {
  const out: DeviationView[] = [];
  state.routes.forEach((r) => {
    if (!r.deviationKm || r.status === 'Completed') return;
    const path = routePath(r, state.hubs);
    const p = Math.max(0.05, r.progressPct / 100);
    const window = Math.min(0.2, p);
    const planned = sliceBetween(path, 0, p, 50);
    const actual = planned.map((pt, i) => {
      const t = (pt.f - (p - window)) / window;
      if (t <= 0) return { lat: pt.lat, lng: pt.lng };
      const next = planned[Math.min(planned.length - 1, i + 1)];
      const prev = planned[Math.max(0, i - 1)];
      const dx = next.lng - prev.lng;
      const dy = next.lat - prev.lat;
      const len = Math.hypot(dx, dy) || 1;
      const mag = (r.deviationKm! / 111) * Math.sin(Math.min(1, t) * Math.PI * 0.5);
      return { lat: pt.lat + (dx / len) * mag, lng: pt.lng - (dy / len) * mag };
    });
    const dep = r.departureAt ? new Date(r.departureAt).getTime() : now - r.estimatedHours * 3_600_000 * p;
    const startedAt = new Date(dep + (p - window) * r.estimatedHours * 3_600_000).toISOString();
    out.push({ routeId: r.id, vehicleId: r.vehicleId, driverName: r.driverName, deviationKm: r.deviationKm, note: r.deviationNote ?? 'Vehicle left the planned corridor (simulated).', startedAt, planned, actual, status: 'Active' });
  });
  return out;
}

/* ---------- trip history and replay ---------- */
export interface HistoryEvent {
  fraction: number;
  type: 'Stop' | 'Idle';
  label: string;
  minutes: number;
  at: string;
}

export interface TripRecord {
  routeId: string;
  dispatchRef: string;
  vehicleId: string;
  driverName: string;
  startedAt: string;
  endedAt: string;
  inProgress: boolean;
  originLabel: string;
  destinationLabel: string;
  distanceKm: number;
  durationHours: number;
  movingHours: number;
  maxSpeed: number;
  avgSpeed: number;
  path: PathPoint[];
  events: HistoryEvent[];
  /** Fraction of the planned path covered (1 for completed trips). */
  coverage: number;
}

export function buildTripRecords(state: FleetState, now = Date.now()): TripRecord[] {
  const routes = new Map(state.routes.map((r) => [r.id, r]));
  const hubCity = (id: string) => state.hubs.find((h) => h.id === id)?.city ?? id;
  const out: TripRecord[] = [];
  state.dispatches.forEach((d) => {
    if (!['Completed', 'In Progress', 'Paused', 'Delayed'].includes(d.status)) return;
    const r = routes.get(d.routeId);
    if (!r || !d.startedAt) return;
    const path = routePath(r, state.hubs);
    if (path.length < 2) return;
    const done = d.status === 'Completed';
    const coverage = done ? 1 : Math.max(0.02, r.progressPct / 100);
    const startMs = new Date(d.startedAt).getTime();
    const endMs = done && d.completedAt ? new Date(d.completedAt).getTime() : now;
    const durationH = Math.max(0.2, (endMs - startMs) / 3_600_000);
    const km = d.actualDistanceKm ?? pathLengthKm(path) * coverage;
    // Stops at intermediate hubs, plus deterministic idle periods.
    const total = pathLengthKm(path) || 1;
    const events: HistoryEvent[] = [];
    path.slice(1, -1).forEach((pt) => {
      const f = pt.km / total;
      if (f < coverage) events.push({ fraction: f, type: 'Stop', label: `Stop at ${hubCity(pt.hubId ?? '')}`, minutes: 18 + Math.round(hash01(`${d.id}:${pt.hubId}`) * 22), at: '' });
    });
    const idleCount = 1 + Math.round(hash01(`${d.id}:idleN`) * 1.4);
    for (let i = 0; i < idleCount; i++) {
      const f = (0.15 + 0.7 * hash01(`${d.id}:idle${i}`)) * coverage;
      events.push({ fraction: f, type: 'Idle', label: 'Idle period (traffic or rest)', minutes: 7 + Math.round(hash01(`${d.id}:im${i}`) * 18), at: '' });
    }
    events.sort((a, b) => a.fraction - b.fraction);
    const dwellMin = events.reduce((s, e) => s + e.minutes, 0);
    const movingH = Math.max(0.1, durationH - dwellMin / 60);
    let dwellBefore = 0;
    events.forEach((e) => {
      const driveMin = movingH * 60 * (e.fraction / coverage);
      e.at = new Date(startMs + (driveMin + dwellBefore) * 60_000).toISOString();
      dwellBefore += e.minutes;
    });
    const avg = km / durationH;
    out.push({
      routeId: r.id, dispatchRef: d.reference, vehicleId: d.vehicleId, driverName: r.driverName,
      startedAt: d.startedAt, endedAt: new Date(endMs).toISOString(), inProgress: !done,
      originLabel: hubCity(r.originId), destinationLabel: hubCity(r.destinationId),
      distanceKm: km, durationHours: durationH, movingHours: movingH,
      maxSpeed: Math.round(speedLimitFor(state.vehicles, d.vehicleId) * (1.08 + hash01(`${d.id}:max`) * 0.22)),
      avgSpeed: Math.round(avg), path, events, coverage,
    });
  });
  return out.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

function speedLimitFor(vehicles: FleetVehicle[], id: string): number {
  const v = vehicles.find((x) => x.id === id);
  return v ? speedKmh(v) : 60;
}

/** State of a trip at a replay fraction (0–1 of the covered path). */
export function replayAt(trip: TripRecord, f: number) {
  const frac = Math.min(1, Math.max(0, f));
  const pathFraction = frac * trip.coverage;
  const pos = pointAtFraction(trip.path, pathFraction);
  const startMs = new Date(trip.startedAt).getTime();
  const driveMin = trip.movingHours * 60 * frac;
  let dwell = 0;
  let current: HistoryEvent | null = null;
  trip.events.forEach((e) => {
    const rel = e.fraction / trip.coverage;
    if (rel < frac) dwell += e.minutes;
    else if (rel <= frac + 0.002) current = e;
  });
  const timeMs = startMs + (driveMin + dwell) * 60_000;
  const seed = Math.floor(frac * 60);
  const speed = current ? 0 : Math.round(trip.avgSpeed * (0.75 + hash01(`${trip.routeId}:${seed}`) * 0.5));
  return { ...pos, timeIso: new Date(timeMs).toISOString(), speedKmh: speed, event: current as HistoryEvent | null, passed: trip.events.filter((e) => e.fraction / trip.coverage < frac) };
}

/* ---------- geofencing ---------- */
export interface GeofenceEvent {
  id: string;
  geofenceId: string;
  geofenceName: string;
  vehicleId: string;
  type: 'Entered' | 'Exited';
  at: string;
  alert: boolean;
}

export function insideGeofence(p: LatLng, g: Geofence): boolean {
  return haversineKm(p, g) <= g.radiusKm;
}

/** Entry/exit events derived from each active or recent trip's simulated position history. */
export function buildGeofenceEvents(state: FleetState, now = Date.now()): GeofenceEvent[] {
  const events: GeofenceEvent[] = [];
  const active = state.geofences.filter((g) => g.active);
  if (!active.length) return events;
  const routes = new Map(state.routes.map((r) => [r.id, r]));
  state.dispatches.forEach((d) => {
    if (!['In Progress', 'Paused', 'Delayed'].includes(d.status) || !d.startedAt) return;
    const r = routes.get(d.routeId);
    if (!r) return;
    const path = routePath(r, state.hubs);
    const cov = Math.max(0.02, r.progressPct / 100);
    const startMs = new Date(d.startedAt).getTime();
    const durMs = Math.max(1, now - startMs);
    const steps = 160;
    active.forEach((g) => {
      let was = false;
      for (let i = 0; i <= steps; i++) {
        const f = (i / steps) * cov;
        const inside = insideGeofence(pointAtFraction(path, f), g);
        // A trip that starts inside the depot fence has implicitly "entered" before departure.
        if (i === 0) { was = inside; continue; }
        if (inside !== was) {
          const type = inside ? 'Entered' : 'Exited';
          events.push({
            id: `${g.id}:${d.id}:${i}`, geofenceId: g.id, geofenceName: g.name, vehicleId: d.vehicleId, type,
            at: new Date(startMs + (i / steps) * durMs).toISOString(), alert: type === 'Entered' ? g.alertOnEntry : g.alertOnExit,
          });
          was = inside;
        }
      }
    });
  });
  return events.sort((a, b) => b.at.localeCompare(a.at));
}

/* ---------- safety monitoring (simulated telematics) ---------- */
export type SafetyEventType = 'Overspeeding' | 'Harsh braking' | 'Excessive idling' | 'Unusual movement' | 'SOS (demo)';

export interface SafetyEvent {
  id: string;
  type: SafetyEventType;
  severity: 'critical' | 'warning' | 'info';
  vehicleId: string;
  driverName: string | null;
  at: string;
  detail: string;
  location: string;
}

export function buildSafetyEvents(state: FleetState, telemetry: VehicleTelemetry[], now = Date.now()): SafetyEvent[] {
  const out: SafetyEvent[] = [];
  const tele = new Map(telemetry.map((t) => [t.vehicleId, t]));
  const at = (id: string, maxHours = 72) => new Date(now - hash01(id) * maxHours * 3_600_000).toISOString();
  state.vehicles.forEach((v) => {
    const t = tele.get(v.id);
    const loc = t?.locationLabel ?? 'Unknown';
    const driver = v.driverName;
    const limit = speedKmh(v);
    const harsh = Math.min(3, Math.round(v.harshEvents30d / 5));
    for (let i = 0; i < harsh; i++) {
      const id = `harsh:${v.id}:${i}`;
      const g = (0.38 + hash01(`${id}:g`) * 0.3).toFixed(2);
      out.push({ id, type: 'Harsh braking', severity: Number(g) > 0.58 ? 'warning' : 'info', vehicleId: v.id, driverName: driver, at: at(id), detail: `Deceleration ${g} g (simulated)`, location: loc });
    }
    const overspeedN = ['Heavy-duty trucks', 'Cargo trucks', 'Tanker trucks', 'Refrigerated trucks'].includes(v.category) ? Math.round(hash01(`${v.id}:over`) * 2) : Math.round(hash01(`${v.id}:over`) * 1.4);
    for (let i = 0; i < overspeedN; i++) {
      const id = `over:${v.id}:${i}`;
      const kmh = Math.round(limit + 18 + hash01(`${id}:s`) * 28);
      out.push({ id, type: 'Overspeeding', severity: kmh - limit > 35 ? 'critical' : 'warning', vehicleId: v.id, driverName: driver, at: at(id), detail: `${kmh} km/h against a ${limit + 12} km/h demo limit (simulated)`, location: loc });
    }
    if (v.idleTimePct > 28) {
      const id = `idle:${v.id}:0`;
      out.push({ id, type: 'Excessive idling', severity: 'info', vehicleId: v.id, driverName: driver, at: at(id, 48), detail: `Engine idle ${22 + Math.round(hash01(id) * 48)} min while stationary (simulated)`, location: loc });
    }
    if (v.status === 'Available' && hash01(`${v.id}:unusual`) < 0.06) {
      const id = `unusual:${v.id}:0`;
      out.push({ id, type: 'Unusual movement', severity: 'warning', vehicleId: v.id, driverName: driver, at: at(id, 24), detail: 'Movement detected outside scheduled hours (simulated)', location: loc });
    }
  });
  state.sosDemos.forEach((s) => {
    out.push({ id: `sos:${s.id}`, type: 'SOS (demo)', severity: s.status === 'Active' ? 'critical' : 'info', vehicleId: s.vehicleId, driverName: state.vehicles.find((v) => v.id === s.vehicleId)?.driverName ?? null, at: s.at, detail: s.status === 'Active' ? 'Demo emergency state — no emergency service contacted' : 'Demo emergency resolved', location: tele.get(s.vehicleId)?.locationLabel ?? 'Unknown' });
  });
  return out.sort((a, b) => b.at.localeCompare(a.at));
}
