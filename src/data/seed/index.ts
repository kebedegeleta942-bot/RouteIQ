import {
  ActivityRecord,
  AppNotification,
  CorridorMetric,
  CustomerDelivery,
  Dispatch,
  EnergyManagementAlert,
  EvBatteryMonitorRecord,
  EvChargingSession,
  EvChargingStation,
  FleetDriver,
  FleetSnapshot,
  FleetVehicle,
  FreightRoute,
  FuelTransaction,
  HubNode,
  HubVisit,
  HybridVehicleEnergyRecord,
  MaintenanceOrder,
  RepairTicket,
} from '../../types/routeiq';
import { createRng, clockLabel, daysAgo, hoursFrom, isoDate, kmToMiles, relativeStamp } from './helpers';
import { assignDriversToVehicles, buildDrivers, buildHubs, buildVehicles } from './fleet';
import { buildOperations } from './operations';
import { buildEnergyAlerts, buildEnergyInfra, buildFuel, buildMaintenance } from './service';

export interface FleetSeed {
  hubs: HubNode[];
  routes: FreightRoute[];
  vehicles: FleetVehicle[];
  drivers: FleetDriver[];
  deliveries: CustomerDelivery[];
  dispatches: Dispatch[];
  maintenanceOrders: MaintenanceOrder[];
  repairTickets: RepairTicket[];
  fuelTransactions: FuelTransaction[];
  evStations: EvChargingStation[];
  evSessions: EvChargingSession[];
  evBatteries: EvBatteryMonitorRecord[];
  hybridEnergy: HybridVehicleEnergyRecord[];
  energyAlerts: EnergyManagementAlert[];
  notifications: AppNotification[];
  activities: ActivityRecord[];
  hubVisits: HubVisit[];
  snapshots: FleetSnapshot[];
  corridorMetrics: CorridorMetric[];
}

/** Recompute derived hub statistics from the visit log (open visits = parked vehicles). */
export function recomputeHubStats(hubs: HubNode[], visits: HubVisit[]): HubNode[] {
  return hubs.map((h) => {
    const open = visits.filter((v) => v.hubId === h.id && !v.departure).length;
    const closed = visits.filter((v) => v.hubId === h.id && v.departure);
    const cap = Math.max(1, h.parkingCapacity ?? 1);
    const avgStay = closed.length
      ? Math.round(closed.reduce((s, v) => s + (new Date(v.departure!).getTime() - new Date(v.arrival).getTime()) / 60000, 0) / closed.length)
      : 40;
    return {
      ...h,
      utilizationPct: Math.min(100, Math.round((open / cap) * 100)),
      activeDocks: Math.min(h.dockDoors, Math.round((open / cap) * h.dockDoors)),
      turnaroundMinutes: Math.min(240, Math.max(15, avgStay)),
      throughputTons: Math.round(visits.filter((v) => v.hubId === h.id).length * 7.5),
    };
  });
}

const CORRIDOR_CONGESTION: Record<string, CorridorMetric['congestionLevel']> = {
  'Addis–Adama Expressway': 'Moderate',
  'Eastern Trade Corridor': 'Elevated',
  'Southern Rift Valley Route': 'Low',
  'Western Coffee Route': 'Moderate',
  'Northern Highway': 'Low',
};

function buildCorridorMetrics(routes: FreightRoute[]): CorridorMetric[] {
  const tag = (r: FreightRoute) => r.corridor.split(' · ')[1] ?? r.corridor;
  const tags = Array.from(new Set(routes.map(tag)));
  return tags.map((t) => {
    const mine = routes.filter((r) => tag(r) === t);
    const active = mine.filter((r) => r.status !== 'Completed' && r.status !== 'Scheduled');
    const done = mine.filter((r) => r.status === 'Completed');
    const delayed = mine.filter((r) => r.status === 'Delayed').length;
    const miles = mine.reduce((s, r) => s + r.distanceMiles, 0) || 1;
    const cost = mine.reduce((s, r) => s + r.fuelCostUsd + r.tollCostUsd, 0);
    const region = mine[0]?.region ?? 'Central';
    return {
      corridor: t,
      region,
      activeRoutes: active.length,
      onTimePct: Number((100 - ((delayed + done.length * 0.08) / Math.max(1, mine.length)) * 100).toFixed(1)),
      avgSpeedMph: Number((mine.reduce((s, r) => s + r.distanceMiles / Math.max(r.estimatedHours, 1), 0) / mine.length).toFixed(1)),
      costPerMile: Number((cost / miles).toFixed(2)),
      fuelEfficiencyMpg: Number((mine.reduce((s, r) => s + r.mpg, 0) / mine.length).toFixed(1)),
      congestionLevel: CORRIDOR_CONGESTION[t] ?? 'Moderate',
    };
  });
}

export function buildSeed(now: Date = new Date()): FleetSeed {
  const rng = createRng(20261211);
  const hubs = buildHubs();
  const { vehicles } = buildVehicles(rng, now, hubs);
  const drivers = buildDrivers(rng, now, vehicles);
  assignDriversToVehicles(drivers, vehicles, rng);

  const { routes, dispatches, deliveries } = buildOperations(rng, now, hubs, vehicles, drivers);

  // Low fuel / battery situations for the alert feed.
  const moving = vehicles.filter((v) => v.status === 'In Transit');
  moving.filter((v) => v.fuelType !== 'Electric').slice(0, 2).forEach((v) => (v.fuelOrBatteryPct = rng.int(11, 18)));
  moving.filter((v) => v.fuelType === 'Electric').slice(0, 1).forEach((v) => (v.fuelOrBatteryPct = 17));

  const { orders: maintenanceOrders, tickets: repairTickets } = buildMaintenance(rng, now, vehicles);
  const fuelTransactions = buildFuel(rng, now, vehicles, drivers, hubs);
  const infra = buildEnergyInfra(rng, now, vehicles, drivers, hubs, fuelTransactions);
  const energyAlerts = buildEnergyAlerts(vehicles, fuelTransactions, infra.sessions, infra.stations);

  /* ---------- Hub visits ---------- */
  const hubByCode = new Map(hubs.map((h) => [h.code, h]));
  const visits: HubVisit[] = [];
  const slotCount = new Map<string, number>();
  let vSeq = 800;
  const nextSlot = (hubId: string) => {
    const n = (slotCount.get(hubId) ?? 0) + 1;
    slotCount.set(hubId, n);
    return `P-${String(n).padStart(2, '0')}`;
  };
  for (const v of vehicles.filter((x) => x.status !== 'In Transit')) {
    const hub = hubByCode.get(v.homeHubCode)!;
    vSeq += 1;
    visits.push({
      id: `HV-${vSeq}`,
      hubId: hub.id,
      vehicleId: v.id,
      driverId: v.driverId ?? null,
      arrival: hoursFrom(now, -rng.int(2, 60)).toISOString(),
      parkingSlot: nextSlot(hub.id),
      reason: v.status === 'Maintenance' ? 'Workshop service' : v.status === 'Charging' ? 'EV charging' : 'Idle parking',
    });
  }
  for (const d of dispatches.filter((x) => x.status === 'Completed')) {
    const arrival = new Date(d.completedAt!);
    vSeq += 1;
    visits.push({
      id: `HV-${vSeq}`,
      hubId: d.destinationHubId,
      vehicleId: d.vehicleId,
      driverId: d.driverId,
      arrival: arrival.toISOString(),
      departure: hoursFrom(arrival, rng.float(0.6, 5, 1)).toISOString(),
      parkingSlot: `P-${String(rng.int(1, 12)).padStart(2, '0')}`,
      reason: rng.pick(['Cargo unloading', 'Cross-docking', 'Driver rest', 'Refuel & inspection']),
    });
  }
  const openCounts = new Map<string, number>();
  visits.filter((v) => !v.departure).forEach((v) => openCounts.set(v.hubId, (openCounts.get(v.hubId) ?? 0) + 1));
  hubs.forEach((h) => {
    h.parkingCapacity = Math.max(6, Math.ceil((openCounts.get(h.id) ?? 0) * 1.4) + (h.category === 'Main Depot' ? 6 : 2));
  });
  const hubsWithStats = recomputeHubStats(hubs, visits);

  /* ---------- Snapshots (60 days of simulated history) ---------- */
  const total = vehicles.length;
  const cur = {
    active: vehicles.filter((v) => v.status === 'In Transit').length,
    avail: vehicles.filter((v) => v.status === 'Available' || v.status === 'Charging').length,
    maint: vehicles.filter((v) => v.status === 'Maintenance').length,
    drvActive: drivers.filter((d) => d.status === 'On Duty - Driving').length,
    drvAvail: drivers.filter((d) => d.status === 'Available').length,
  };
  const snapshots: FleetSnapshot[] = [];
  for (let day = 60; day >= 0; day--) {
    const wobble = (n: number, amp: number) => Math.max(0, Math.round(n + (day === 0 ? 0 : (rng.next() - 0.5) * 2 * amp * Math.min(1, day / 6))));
    const maint = Math.min(total, wobble(cur.maint, 3));
    const active = Math.min(total - maint, wobble(cur.active, 5));
    snapshots.push({
      date: isoDate(daysAgo(now, day)),
      activeVehicles: active,
      availableVehicles: Math.max(0, total - maint - active),
      maintenanceVehicles: maint,
      activeDrivers: wobble(cur.drvActive, 5),
      availableDrivers: wobble(cur.drvAvail, 4),
      utilizationPct: Math.round((active / Math.max(1, total - maint)) * 100),
    });
  }

  /* ---------- Notifications and activity feed ---------- */
  const notifications: AppNotification[] = [];
  const delayed = routes.filter((r) => r.status === 'Delayed');
  delayed.slice(0, 3).forEach((r, i) => {
    notifications.push({
      id: `NOTIF-${notifications.length + 1}`,
      category: 'Delay Alerts',
      severity: i === 0 ? 'High' : 'Medium',
      title: `${r.id} delayed on ${r.corridor.split(' · ')[1] ?? r.corridor}`,
      message: `${r.vehicleId} (${r.driverName}) — ${r.delayReason ?? 'Delay recorded by dispatcher'}.`,
      timestamp: `${12 + i * 17} mins ago`,
      read: i > 1,
      targetSection: 'live-tracking',
      at: hoursFrom(now, -(0.2 + i * 0.3)).toISOString(),
    });
  });
  maintenanceOrders.filter((m) => m.priority === 'Critical' || m.priority === 'Overdue').slice(0, 4).forEach((m, i) => {
    notifications.push({
      id: `NOTIF-${notifications.length + 1}`,
      category: 'Maintenance',
      severity: m.priority === 'Critical' ? 'High' : 'Medium',
      title: `${m.priority} maintenance — ${m.vehicleId}`,
      message: `${m.serviceType} at ${m.hubCode}. ${m.identifiedProblem}`,
      timestamp: `${1 + i} hour${i ? 's' : ''} ago`,
      read: i > 1,
      targetSection: 'maintenance',
      at: hoursFrom(now, -(1 + i)).toISOString(),
    });
  });
  const busiest = [...hubsWithStats].sort((a, b) => b.utilizationPct - a.utilizationPct)[0];
  notifications.push({
    id: `NOTIF-${notifications.length + 1}`,
    category: 'Hub Capacity',
    severity: busiest.utilizationPct > 80 ? 'High' : 'Medium',
    title: `${busiest.code} parking at ${busiest.utilizationPct}%`,
    message: `${busiest.name} has the highest parking utilization. Consider redirecting returning vehicles.`,
    timestamp: '2 hours ago',
    read: true,
    targetSection: 'hubs',
    at: hoursFrom(now, -2).toISOString(),
  });
  fuelTransactions.filter((t) => t.flaggedAnomaly).slice(0, 2).forEach((t, i) => {
    notifications.push({
      id: `NOTIF-${notifications.length + 1}`,
      category: 'Fuel & Billing',
      severity: 'Medium',
      title: `Fuel variance flagged on ${t.vehicleId}`,
      message: `${t.id}: ${t.volumeUnits} ${t.unitLabel} recorded at ${t.efficiencyMpg} MPG, below the vehicle baseline.`,
      timestamp: `${3 + i} hours ago`,
      read: true,
      targetSection: 'fuel',
      at: hoursFrom(now, -(3 + i)).toISOString(),
    });
  });

  const acts: ActivityRecord[] = [];
  const pushAct = (a: Omit<ActivityRecord, 'id' | 'timestamp'>) =>
    acts.push({ ...a, id: `ACT-${acts.length + 1}`, timestamp: clockLabel(new Date(a.at)) });
  dispatches.filter((d) => d.status === 'In Progress' || d.status === 'Delayed').slice(0, 5).forEach((d) => {
    const dr = drivers.find((x) => x.id === d.driverId)!;
    pushAct({ at: d.startedAt!, category: 'Dispatch', title: `${d.reference} departed ${hubsWithStats.find((h) => h.id === d.originHubId)!.code}`, detail: `${d.vehicleId} · ${dr.name} · ${d.deliveryIds.length} deliveries en route`, entityId: d.id });
  });
  dispatches.filter((d) => d.status === 'Completed').sort((a, b) => b.completedAt!.localeCompare(a.completedAt!)).slice(0, 4).forEach((d) => {
    pushAct({ at: d.completedAt!, category: 'Delivery', title: `${d.reference} completed at ${hubsWithStats.find((h) => h.id === d.destinationHubId)!.code}`, detail: `${d.vehicleId} · ${d.actualDistanceKm} km · ${d.deliveryIds.length} deliveries delivered`, entityId: d.id });
  });
  fuelTransactions.slice(0, 3).forEach((t) => {
    pushAct({ at: daysAgo(now, Math.max(0, Math.round((now.getTime() - new Date(t.date + 'T12:00:00').getTime()) / 86_400_000)), 11).toISOString(), category: 'Fuel', title: `${t.energyCategory?.includes('Electric') || t.energyCategory === 'Electricity' ? 'Charging' : 'Fuel'} recorded for ${t.vehicleId}`, detail: `${t.volumeUnits} ${t.unitLabel} · ${t.stationCity.split(' · ')[0]}`, entityId: t.id });
  });
  maintenanceOrders.filter((m) => m.priority === 'Critical').slice(0, 2).forEach((m) => {
    pushAct({ at: hoursFrom(now, -rng.int(2, 20)).toISOString(), category: 'Maintenance', title: `${m.vehicleId} entered workshop at ${m.hubCode}`, detail: m.serviceType, entityId: m.id });
  });
  delayed.slice(0, 2).forEach((r) => {
    pushAct({ at: hoursFrom(now, -rng.float(0.3, 2, 1)).toISOString(), category: 'Alert', title: `${r.id} flagged as delayed`, detail: r.delayReason ?? 'Delay recorded', entityId: r.id });
  });
  acts.sort((a, b) => b.at.localeCompare(a.at));

  void kmToMiles;
  void relativeStamp;
  return {
    hubs: hubsWithStats,
    routes: routes.sort((a, b) => b.id.localeCompare(a.id)),
    vehicles,
    drivers,
    deliveries,
    dispatches: dispatches.sort((a, b) => b.id.localeCompare(a.id)),
    maintenanceOrders,
    repairTickets,
    fuelTransactions,
    evStations: infra.stations,
    evSessions: infra.sessions,
    evBatteries: infra.batteries,
    hybridEnergy: infra.hybrids,
    energyAlerts,
    notifications,
    activities: acts,
    hubVisits: visits,
    snapshots,
    corridorMetrics: buildCorridorMetrics(routes),
  };
}
