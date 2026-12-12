import {
  CustomerDelivery,
  Dispatch,
  FleetDriver,
  FleetVehicle,
  FreightRoute,
  HubNode,
  RouteStatus,
} from '../../types/routeiq';
import { roadDistanceKm, roadPath } from '../ethiopia';
import {
  ETB_PER_USD,
  Rng,
  clockLabel,
  hoursFrom,
  isoDate,
  kgToLbs,
  kmToMiles,
  daysAgo,
} from './helpers';
import { FREIGHT_CATEGORIES } from './fleet';

const CUSTOMERS = [
  'Sheba Dairy PLC', 'Abay Beverages S.C.', 'Selam Pharma Distribution', 'Lucy Foods PLC',
  'Gojjam Agro Industries', 'Hawassa Apparel Park Tenants', 'Meskel Construction Supplies',
  'Zebra Retail Group', 'Entoto Cement Works', 'Jimma Highland Coffee Union',
  'Awash Valley Sugar Traders', 'Merkato Wholesale Traders', 'Rift Valley Flour Mills',
  'Tana Textile Co.', 'Blue Nile Hardware PLC', 'Harar Hills Trading',
  'Lalibela Tourism Supplies', 'Dallol Salt Traders', 'Axum Electronics', 'Unity Medical Supplies',
];

interface CargoTemplate {
  cargo: string;
  temp: string;
  kg: [number, number];
  qty: [number, number];
  priority?: CustomerDelivery['priority'];
}

const CARGO: Record<string, CargoTemplate[]> = {
  heavy: [
    { cargo: 'Portland Cement (50 kg bags)', temp: 'Ambient', kg: [18000, 28000], qty: [360, 560] },
    { cargo: 'Steel Rebar Bundles', temp: 'Ambient', kg: [16000, 26000], qty: [40, 90] },
    { cargo: 'Containerised Garments (export)', temp: 'Ambient', kg: [9000, 20000], qty: [1, 2] },
    { cargo: 'DAP Fertilizer Sacks', temp: 'Ambient', kg: [20000, 30000], qty: [400, 600] },
    { cargo: 'Sugar Sacks (50 kg)', temp: 'Ambient', kg: [15000, 25000], qty: [300, 500] },
  ],
  cargo: [
    { cargo: 'Packaged Beverage Pallets', temp: 'Ambient', kg: [5000, 9000], qty: [14, 24] },
    { cargo: 'Edible Oil Drums', temp: 'Ambient', kg: [4000, 8000], qty: [20, 40] },
    { cargo: 'Construction Tiles', temp: 'Ambient', kg: [6000, 9500], qty: [18, 30] },
    { cargo: 'Wholesale Consumer Goods', temp: 'Ambient', kg: [3000, 7000], qty: [60, 140] },
    { cargo: 'Flour & Pasta Cartons', temp: 'Ambient', kg: [4000, 8000], qty: [120, 260] },
  ],
  reefer: [
    { cargo: 'Fresh Dairy Cartons', temp: '2–6°C', kg: [1800, 3200], qty: [90, 160], priority: 'Cold-Chain Critical' },
    { cargo: 'Vaccines & Pharmaceuticals', temp: '2–8°C', kg: [600, 1800], qty: [30, 80], priority: 'Cold-Chain Critical' },
    { cargo: 'Fresh Vegetables & Fruit', temp: '4–8°C', kg: [2500, 3800], qty: [120, 220], priority: 'Priority' },
    { cargo: 'Frozen Meat Cuts', temp: '−18°C', kg: [2000, 3500], qty: [60, 110], priority: 'Cold-Chain Critical' },
  ],
  van: [
    { cargo: 'E-commerce Parcels', temp: 'Ambient', kg: [200, 700], qty: [40, 120] },
    { cargo: 'Office Supplies', temp: 'Ambient', kg: [150, 500], qty: [12, 40] },
    { cargo: 'Medical Consumables', temp: 'Ambient', kg: [120, 450], qty: [20, 60], priority: 'Priority' },
    { cargo: 'Retail Replenishment Boxes', temp: 'Ambient', kg: [250, 800], qty: [30, 90] },
  ],
  pickup: [
    { cargo: 'Spare Parts & Tools', temp: 'Ambient', kg: [150, 600], qty: [8, 30] },
    { cargo: 'Site Documents & Samples', temp: 'Ambient', kg: [40, 200], qty: [3, 12], priority: 'Priority' },
    { cargo: 'Electrical Fittings', temp: 'Ambient', kg: [200, 700], qty: [10, 40] },
  ],
  tanker: [
    { cargo: 'Diesel Bulk Load (20,000 L)', temp: 'Ambient', kg: [12000, 15000], qty: [1, 1] },
    { cargo: 'Bulk Edible Oil', temp: 'Ambient', kg: [10000, 15000], qty: [1, 1] },
    { cargo: 'Potable Water Bulk', temp: 'Ambient', kg: [12000, 20000], qty: [1, 1] },
  ],
};

function cargoGroup(v: FleetVehicle): keyof typeof CARGO {
  switch (v.category) {
    case 'Heavy-duty trucks': return 'heavy';
    case 'Cargo trucks': return 'cargo';
    case 'Refrigerated trucks': return 'reefer';
    case 'Delivery vans': return 'van';
    case 'Pickup trucks': return 'pickup';
    case 'Tanker trucks': return 'tanker';
    default: return 'van';
  }
}

const DELAY_REASONS = [
  'Road construction near Awash — single-lane traffic',
  'Heavy rain on the Jimma road slowing convoy speeds',
  'Checkpoint inspection queue at regional boundary',
  'Tire change at roadside (simulated incident)',
  'Loading delay at origin — pickup arrived 70 min late',
];

const DEVIATION_NOTES = [
  'Detoured around a bridge closure; rejoined planned path after 11 km',
  'Driver took alternate road after a livestock blockage (simulated)',
  'Unplanned fuel stop 6 km off the assigned route',
];

const FAIL_REASONS = [
  'Recipient unavailable at delivery address',
  'Incorrect address provided',
  'Access road closed — truck could not reach site',
  'Delivery refused: packaging damaged in transit',
];

export interface OperationsSeed {
  routes: FreightRoute[];
  dispatches: Dispatch[];
  deliveries: CustomerDelivery[];
}

function corridorTag(path: string[]): string {
  if (path.includes('hub-dir')) return 'Eastern Trade Corridor';
  if (path.includes('hub-haw') || path.includes('hub-sha')) return 'Southern Rift Valley Route';
  if (path.includes('hub-jim')) return 'Western Coffee Route';
  if (path.includes('hub-bhd') || path.includes('hub-gon') || path.includes('hub-mek')) return 'Northern Highway';
  return 'Addis–Adama Expressway';
}

function speedFor(v: FleetVehicle): number {
  switch (v.category) {
    case 'Heavy-duty trucks':
    case 'Tanker trucks': return 48;
    case 'Cargo trucks':
    case 'Refrigerated trucks': return 54;
    default: return 62;
  }
}

export function categoryEnergyCostEtbPerKm(v: FleetVehicle): number {
  switch (v.fuelType) {
    case 'Electric': return 9;
    case 'Hybrid': return 22;
    case 'Petrol': return 30;
    case 'LPG':
    case 'CNG': return 40;
    default:
      return v.category === 'Heavy-duty trucks' || v.category === 'Tanker trucks' ? 52 : v.category === 'Cargo trucks' || v.category === 'Refrigerated trucks' ? 38 : 18;
  }
}

export function buildOperations(
  rng: Rng,
  now: Date,
  hubs: HubNode[],
  vehicles: FleetVehicle[],
  drivers: FleetDriver[]
): OperationsSeed {
  const hubByCode = new Map(hubs.map((h) => [h.code, h]));
  const hubById = new Map(hubs.map((h) => [h.id, h]));
  const driverById = new Map(drivers.map((d) => [d.id, d]));
  const routes: FreightRoute[] = [];
  const dispatches: Dispatch[] = [];
  const deliveries: CustomerDelivery[] = [];

  let routeSeq = 4091;
  let dispatchSeq = 2400;
  let deliverySeq = 9040;

  const freightWithDriver = vehicles.filter(
    (v) => FREIGHT_CATEGORIES.includes(v.category) && v.driverId
  );
  const shuffled = rng.shuffle(freightWithDriver);
  const transit = shuffled.slice(0, 24);
  const rest = shuffled.slice(24);
  const maintenanceFreight = rest.slice(0, 5);
  const evRest = vehicles.filter((v) => v.fuelType === 'Electric' && !transit.includes(v) && !maintenanceFreight.includes(v));
  const charging = evRest.slice(0, 3);
  const scheduledVehicles = rest
    .filter((v) => !maintenanceFreight.includes(v) && !charging.includes(v))
    .slice(0, 6);
  const passenger = vehicles.filter((v) => !FREIGHT_CATEGORIES.includes(v.category) && !charging.includes(v));
  const maintenancePassenger = passenger.slice(0, 2);

  const pickDestination = (v: FleetVehicle, origin: HubNode): HubNode => {
    const isEv = v.fuelType === 'Electric';
    const [min, max] =
      isEv ? [25, 170]
      : v.category === 'Heavy-duty trucks' || v.category === 'Tanker trucks' ? [60, 800]
      : v.category === 'Cargo trucks' ? [45, 600]
      : v.category === 'Refrigerated trucks' ? [40, 520]
      : [20, 340];
    const options = hubs.filter((h) => {
      if (h.id === origin.id) return false;
      const km = roadDistanceKm(origin.id, h.id);
      return km >= min && km <= max;
    });
    return options.length ? rng.pick(options) : hubs.find((h) => h.id !== origin.id)!;
  };

  const makeDeliveries = (
    v: FleetVehicle,
    origin: HubNode,
    dest: HubNode,
    count: number,
    status: CustomerDelivery['status'],
    routeId: string,
    dispatchId: string,
    driverId: string,
    createdBase: Date,
    slaBase: Date,
    km: number
  ) => {
    const out: CustomerDelivery[] = [];
    const group = cargoGroup(v);
    const budgetKg = Math.max(100, (v.capacityKg ?? 1000) * 0.85);
    let used = 0;
    for (let i = 0; i < count; i++) {
      const t = rng.pick(CARGO[group]);
      let kg = rng.int(t.kg[0], t.kg[1]);
      if (used + kg > budgetKg) kg = Math.max(80, Math.floor((budgetKg - used) / (count - i)));
      used += kg;
      deliverySeq += 1;
      const sla = new Date(slaBase.getTime() + i * 45 * 60_000);
      out.push({
        id: `DEL-${deliverySeq}`,
        trackingNumber: `RQ-${rng.int(80000, 99999)}-ET`,
        customerName: rng.pick(CUSTOMERS),
        routeId,
        originCity: origin.city,
        destinationCity: dest.city,
        originHubId: origin.id,
        destinationHubId: dest.id,
        cargoSummary: `${t.cargo}${t.qty[1] > 1 ? ` (${rng.int(t.qty[0], t.qty[1])} units)` : ''}`,
        weightLbs: kgToLbs(kg),
        tempRequirement: t.temp,
        slaWindow: `${isoDate(sla) === isoDate(now) ? 'Today' : isoDate(sla) === isoDate(daysAgo(now, -1)) ? 'Tomorrow' : isoDate(sla)} · ${clockLabel(sla)}`,
        status,
        priority: t.priority ?? rng.pick(['Standard', 'Standard', 'Standard', 'Priority'] as const),
        dispatchId,
        vehicleId: v.id,
        driverId,
        createdAt: createdBase.toISOString(),
        distanceKm: km,
        quantity: rng.int(Math.max(1, t.qty[0]), Math.max(1, t.qty[1])),
        contactPhone: `+251 9${rng.int(10, 29)} ${rng.int(100, 999)} ${rng.int(100, 999)}`,
      });
    }
    return out;
  };

  const buildRoute = (
    v: FleetVehicle,
    origin: HubNode,
    dest: HubNode,
    status: RouteStatus,
    progress: number,
    departure: Date,
    driverName: string,
    driverId: string,
    dispatchId: string
  ): FreightRoute => {
    routeSeq += 1;
    const path = roadPath(origin.id, dest.id);
    const km = roadDistanceKm(origin.id, dest.id);
    const hours = Number((km / speedFor(v) + 0.4 * (path.length - 1)).toFixed(1));
    const arrival = hoursFrom(departure, hours);
    const waypoints = path.slice(1, -1);
    const energyEtb = Math.round(km * categoryEnergyCostEtbPerKm(v));
    const tollEtb = path.some((p) => p === 'hub-bsh' || p === 'hub-mdj') ? 280 : 90;
    const nextIdx = path.findIndex((_, j) => j > 0 && (j / Math.max(1, path.length - 1)) * 100 > progress);
    const stops = path.map((id, idx) => {
      const h = hubById.get(id)!;
      const frac = idx / Math.max(1, path.length - 1);
      let stopStatus: 'Departed' | 'In Transit' | 'Pending';
      if (progress >= 100 || idx === 0) stopStatus = 'Departed';
      else if (idx === nextIdx) stopStatus = status === 'Scheduled' ? 'Pending' : 'In Transit';
      else stopStatus = frac * 100 <= progress ? 'Departed' : 'Pending';
      return {
        hubId: id,
        hubCode: h.code,
        city: h.city,
        eta: clockLabel(hoursFrom(departure, hours * frac)),
        status: stopStatus,
      };
    });
    const corridor = `${origin.city} → ${dest.city} · ${corridorTag(path)}`;
    return {
      id: `RT-${routeSeq}`,
      corridor,
      region: dest.region === 'Central' ? origin.region : dest.region,
      originId: origin.id,
      destinationId: dest.id,
      waypointIds: waypoints,
      stops,
      status,
      progressPct: progress,
      vehicleId: v.id,
      vehicleType: v.vehicleType,
      driverName,
      driverId,
      dispatchId,
      cargoCategory: CARGO[cargoGroup(v)][0].cargo.split(' (')[0],
      distanceMiles: kmToMiles(km),
      estimatedHours: hours,
      etaTime: clockLabel(arrival),
      fuelCostUsd: Math.round(energyEtb / ETB_PER_USD),
      tollCostUsd: Math.round(tollEtb / ETB_PER_USD),
      loadFactorPct: rng.int(62, 98),
      mpg: v.avgMpgOrMpge,
      onTimeProbability: status === 'Delayed' ? rng.int(58, 78) : rng.int(90, 99),
      departureAt: departure.toISOString(),
    };
  };

  const driverFor = (v: FleetVehicle) => driverById.get(v.driverId ?? '') ?? drivers[0];

  /* ---------- Active trips ---------- */
  const delayedSet = new Set(rng.shuffle(transit).slice(0, 4).map((v) => v.id));
  const deviationSet = new Set(rng.shuffle(transit).slice(0, 3).map((v) => v.id));
  for (const v of transit) {
    const driver = driverFor(v);
    const origin = hubByCode.get(v.homeHubCode)!;
    const dest = pickDestination(v, origin);
    const progress = rng.int(10, 92);
    const km = roadDistanceKm(origin.id, dest.id);
    const hrs = km / speedFor(v);
    const departure = new Date(now.getTime() - (progress / 100) * hrs * 3_600_000);
    const isDelayed = delayedSet.has(v.id);
    dispatchSeq += 1;
    const dId = `DSP-${dispatchSeq}`;
    const route = buildRoute(v, origin, dest, isDelayed ? 'Delayed' : rng.chance(0.5) ? 'On Schedule' : 'En Route', progress, departure, driver.name, driver.id, dId);
    if (isDelayed) route.delayReason = rng.pick(DELAY_REASONS);
    if (deviationSet.has(v.id)) {
      route.deviationKm = rng.float(2.5, 14, 1);
      route.deviationNote = rng.pick(DEVIATION_NOTES);
    }
    routes.push(route);

    const count = rng.int(1, 3);
    const dStatus: CustomerDelivery['status'] = isDelayed ? 'At Risk' : progress > 85 ? 'Out for Delivery' : 'In Transit';
    const dels = makeDeliveries(v, origin, dest, count, dStatus, route.id, dId, driver.id, hoursFrom(departure, -20), hoursFrom(departure, hrs + 1.5), km);
    deliveries.push(...dels);
    dispatches.push({
      id: dId,
      reference: `DSP-2026-${String(dispatchSeq).padStart(4, '0')}`,
      routeId: route.id,
      deliveryIds: dels.map((d) => d.id),
      vehicleId: v.id,
      driverId: driver.id,
      originHubId: origin.id,
      destinationHubId: dest.id,
      priority: dels.some((d) => d.priority !== 'Standard') ? 'High' : 'Standard',
      status: isDelayed ? 'Delayed' : 'In Progress',
      scheduledDeparture: departure.toISOString(),
      expectedArrival: hoursFrom(departure, route.estimatedHours).toISOString(),
      startedAt: departure.toISOString(),
      plannedDistanceKm: km,
      delayReason: route.delayReason,
      createdAt: hoursFrom(departure, -22).toISOString(),
      instructions: 'Confirm cargo seals at pickup; call dispatch before entering the destination hub.',
    });

    v.status = 'In Transit';
    v.currentRouteId = route.id;
    v.utilizationPct = rng.int(82, 97);
    driver.status = 'On Duty - Driving';
    driver.activeRouteId = route.id;
    v.deliveryHistory = [
      { id: dels[0].id, date: isoDate(now), lane: `${origin.city} → ${dest.city}`, status: dStatus },
    ];
  }

  /* ---------- Status for non-transit vehicles/drivers ---------- */
  for (const v of maintenanceFreight.concat(maintenancePassenger)) {
    v.status = 'Maintenance';
    v.utilizationPct = rng.int(5, 25);
  }
  for (const v of charging) {
    v.status = 'Charging';
    v.fuelOrBatteryPct = rng.int(22, 55);
  }
  const idleDrivers = drivers.filter((d) => d.status === 'Available');
  const mix = ['Available', 'Available', 'Available', 'Available', 'Available', 'Available', 'Off Duty', 'Off Duty', 'Off Duty', 'Sleeper Berth', 'Sleeper Berth', 'Sleeper Berth'] as const;
  idleDrivers.forEach((d, i) => {
    d.status = mix[i % mix.length];
  });

  /* ---------- Scheduled dispatches (not yet started) ---------- */
  const availDrivers = drivers.filter((d) => d.status === 'Available');
  scheduledVehicles.forEach((v, i) => {
    const driver = availDrivers[i] ?? driverFor(v);
    const origin = hubByCode.get(v.homeHubCode)!;
    const dest = pickDestination(v, origin);
    const departure = hoursFrom(now, rng.int(3, 34));
    const km = roadDistanceKm(origin.id, dest.id);
    dispatchSeq += 1;
    const dId = `DSP-${dispatchSeq}`;
    const route = buildRoute(v, origin, dest, 'Scheduled', 0, departure, driver.name, driver.id, dId);
    routes.push(route);
    const dels = makeDeliveries(v, origin, dest, rng.int(1, 2), 'Assigned', route.id, dId, driver.id, hoursFrom(now, -rng.int(6, 40)), hoursFrom(departure, route.estimatedHours + 2), km);
    deliveries.push(...dels);
    dispatches.push({
      id: dId,
      reference: `DSP-2026-${String(dispatchSeq).padStart(4, '0')}`,
      routeId: route.id,
      deliveryIds: dels.map((d) => d.id),
      vehicleId: v.id,
      driverId: driver.id,
      originHubId: origin.id,
      destinationHubId: dest.id,
      priority: rng.pick(['Standard', 'High', 'Urgent'] as const),
      status: i < 3 ? 'Approved' : 'Pending',
      scheduledDeparture: departure.toISOString(),
      expectedArrival: hoursFrom(departure, route.estimatedHours).toISOString(),
      plannedDistanceKm: km,
      createdAt: hoursFrom(now, -rng.int(2, 30)).toISOString(),
      instructions: 'Pre-trip inspection required before departure.',
    });
  });

  /* ---------- Completed history (≈55 days) ---------- */
  const histVehicles = vehicles.filter((v) => FREIGHT_CATEGORIES.includes(v.category) && v.driverId);
  for (let i = 0; i < 26; i++) {
    const v = rng.pick(histVehicles);
    const driver = driverFor(v);
    const origin = hubByCode.get(v.homeHubCode)!;
    const dest = pickDestination(v, origin);
    const km = roadDistanceKm(origin.id, dest.id);
    const dep = daysAgo(now, rng.int(1, 55), rng.int(5, 14), rng.pick([0, 15, 30, 45]));
    dispatchSeq += 1;
    const dId = `DSP-${dispatchSeq}`;
    const route = buildRoute(v, origin, dest, 'Completed', 100, dep, driver.name, driver.id, dId);
    const late = rng.chance(0.09);
    const actualKm = Math.round(km * rng.float(0.98, 1.06, 2));
    const actualHours = Number((route.estimatedHours * (late ? rng.float(1.15, 1.4, 2) : rng.float(0.92, 1.08, 2))).toFixed(1));
    const completedAt = hoursFrom(dep, actualHours);
    route.completedAt = completedAt.toISOString();
    route.actualDistanceMiles = kmToMiles(actualKm);
    route.progressPct = 100;
    routes.push(route);

    const dels = makeDeliveries(v, origin, dest, rng.int(1, 3), 'Delivered', route.id, dId, driver.id, hoursFrom(dep, -26), completedAt, km);
    dels.forEach((d, idx) => {
      d.deliveredAt = hoursFrom(completedAt, idx * 0.4).toISOString();
      d.onTime = !late && rng.chance(0.96);
    });
    deliveries.push(...dels);
    dispatches.push({
      id: dId,
      reference: `DSP-2026-${String(dispatchSeq).padStart(4, '0')}`,
      routeId: route.id,
      deliveryIds: dels.map((d) => d.id),
      vehicleId: v.id,
      driverId: driver.id,
      originHubId: origin.id,
      destinationHubId: dest.id,
      priority: dels.some((d) => d.priority !== 'Standard') ? 'High' : 'Standard',
      status: 'Completed',
      scheduledDeparture: dep.toISOString(),
      expectedArrival: hoursFrom(dep, route.estimatedHours).toISOString(),
      startedAt: dep.toISOString(),
      completedAt: completedAt.toISOString(),
      plannedDistanceKm: km,
      actualDistanceKm: actualKm,
      actualDurationHours: actualHours,
      delayReason: late ? rng.pick(DELAY_REASONS) : undefined,
      createdAt: hoursFrom(dep, -30).toISOString(),
      notes: late ? 'Arrived behind SLA window — delay recorded.' : 'Trip completed without incident.',
    });
    v.deliveryHistory.push({ id: dels[0].id, date: isoDate(dep), lane: `${origin.city} → ${dest.city}`, status: 'Delivered' });
  }

  /* ---------- Failed / returned / cancelled / pending ---------- */
  const completedRoutes = routes.filter((r) => r.status === 'Completed');
  for (let i = 0; i < 4; i++) {
    const r = rng.pick(completedRoutes);
    const v = vehicles.find((x) => x.id === r.vehicleId)!;
    const origin = hubById.get(r.originId)!;
    const dest = hubById.get(r.destinationId)!;
    const [d] = makeDeliveries(v, origin, dest, 1, i === 3 ? 'Returned' : 'Failed', r.id, r.dispatchId ?? '', r.driverId ?? '', daysAgo(now, rng.int(2, 40)), daysAgo(now, rng.int(1, 38)), 0);
    d.failureReason = rng.pick(FAIL_REASONS);
    d.onTime = false;
    deliveries.push(d);
  }
  const unassignedHubs = hubs.filter((h) => ['AAA-01', 'AAK-02', 'ADM-03', 'MDJ-05', 'HAW-06'].includes(h.code));
  const sampleVehicles = vehicles.filter((v) => FREIGHT_CATEGORIES.includes(v.category));
  for (let i = 0; i < 18; i++) {
    const v = rng.pick(sampleVehicles);
    const origin = rng.pick(unassignedHubs);
    let dest = pickDestination(v, origin);
    if (dest.id === origin.id) dest = hubs.find((h) => h.id !== origin.id)!;
    const km = roadDistanceKm(origin.id, dest.id);
    const status: CustomerDelivery['status'] = i >= 15 ? 'Cancelled' : 'Pending';
    const [d] = makeDeliveries(v, origin, dest, 1, status, '', '', '', hoursFrom(now, -rng.int(1, 70)), hoursFrom(now, rng.int(10, 90)), km);
    d.dispatchId = '';
    d.vehicleId = undefined;
    d.driverId = undefined;
    // Pending deliveries must fit a plausible vehicle class: keep them modest.
    d.weightLbs = Math.min(d.weightLbs, kgToLbs(12000));
    deliveries.push(d);
  }
  // Pad with extra historical deliveries until we pass 110 records.
  while (deliveries.length < 112) {
    const r = rng.pick(completedRoutes);
    const v = vehicles.find((x) => x.id === r.vehicleId)!;
    const [d] = makeDeliveries(v, hubById.get(r.originId)!, hubById.get(r.destinationId)!, 1, 'Delivered', r.id, r.dispatchId ?? '', r.driverId ?? '', daysAgo(now, 20), daysAgo(now, 10), 0);
    d.deliveredAt = r.completedAt;
    d.onTime = rng.chance(0.93);
    deliveries.push(d);
    const disp = dispatches.find((x) => x.id === r.dispatchId);
    disp?.deliveryIds.push(d.id);
  }

  void clockLabel;
  return { routes, dispatches, deliveries };
}
