import { CustomerDelivery, Dispatch, FleetDriver, FleetVehicle, FreightRoute, HubNode, RouteStatus } from '../types/routeiq';
import { roadDistanceKm, roadPath } from '../data/ethiopia';
import { categoryEnergyCostEtbPerKm } from '../data/seed/operations';
import { ETB_PER_USD, kmToMiles } from '../data/seed/helpers';

export function speedKmh(v: FleetVehicle): number {
  switch (v.category) {
    case 'Heavy-duty trucks':
    case 'Tanker trucks':
      return 48;
    case 'Cargo trucks':
    case 'Refrigerated trucks':
      return 54;
    default:
      return 62;
  }
}

const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

/** Ordered hub ids for a multi-stop journey (origin → stops...), following the road graph. */
export function journeyPath(hubIds: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < hubIds.length - 1; i++) {
    const seg = roadPath(hubIds[i], hubIds[i + 1]);
    seg.forEach((id, idx) => {
      if (!(idx === 0 && out.length && out[out.length - 1] === id)) out.push(id);
    });
  }
  return out.length ? out : hubIds;
}

export function journeyDistanceKm(hubIds: string[]): number {
  let km = 0;
  for (let i = 0; i < hubIds.length - 1; i++) km += roadDistanceKm(hubIds[i], hubIds[i + 1]);
  return km;
}

export interface RouteBuildInput {
  routeId: string;
  vehicle: FleetVehicle;
  driver: FleetDriver;
  hubs: HubNode[];
  /** origin first, destination last, optional stops between. */
  stopHubIds: string[];
  departure: Date;
  status: RouteStatus;
  dispatchId?: string;
  cargo?: string;
  loadFactorPct?: number;
}

export function buildRoute(i: RouteBuildInput): FreightRoute {
  const byId = new Map(i.hubs.map((h) => [h.id, h]));
  const path = journeyPath(i.stopHubIds);
  const km = journeyDistanceKm(i.stopHubIds);
  const hours = Number((km / speedKmh(i.vehicle) + 0.4 * Math.max(0, i.stopHubIds.length - 1)).toFixed(1));
  const origin = byId.get(i.stopHubIds[0])!;
  const dest = byId.get(i.stopHubIds[i.stopHubIds.length - 1])!;
  const energyEtb = Math.round(km * categoryEnergyCostEtbPerKm(i.vehicle));
  const tollEtb = path.some((p) => p === 'hub-bsh' || p === 'hub-mdj') ? 280 : 90;
  const tag = path.includes('hub-dir')
    ? 'Eastern Trade Corridor'
    : path.includes('hub-haw') || path.includes('hub-sha')
      ? 'Southern Rift Valley Route'
      : path.includes('hub-jim')
        ? 'Western Coffee Route'
        : path.some((p) => ['hub-bhd', 'hub-gon', 'hub-mek'].includes(p))
          ? 'Northern Highway'
          : 'Addis–Adama Expressway';
  const arrival = new Date(i.departure.getTime() + hours * 3_600_000);
  return {
    id: i.routeId,
    corridor: `${origin.city} → ${dest.city} · ${tag}`,
    region: dest.region === 'Central' ? origin.region : dest.region,
    originId: origin.id,
    destinationId: dest.id,
    waypointIds: path.slice(1, -1),
    stops: path.map((id, idx) => ({
      hubId: id,
      hubCode: byId.get(id)!.code,
      city: byId.get(id)!.city,
      eta: hhmm(new Date(i.departure.getTime() + (hours * idx * 3_600_000) / Math.max(1, path.length - 1))),
      status: idx === 0 && i.status !== 'Scheduled' ? 'Departed' : 'Pending',
    })),
    status: i.status,
    progressPct: 0,
    vehicleId: i.vehicle.id,
    vehicleType: i.vehicle.vehicleType,
    driverName: i.driver.name,
    driverId: i.driver.id,
    dispatchId: i.dispatchId,
    cargoCategory: i.cargo ?? 'Mixed cargo',
    distanceMiles: kmToMiles(km),
    estimatedHours: hours,
    etaTime: hhmm(arrival),
    fuelCostUsd: Math.round(energyEtb / ETB_PER_USD),
    tollCostUsd: Math.round(tollEtb / ETB_PER_USD),
    loadFactorPct: i.loadFactorPct ?? 70,
    mpg: i.vehicle.avgMpgOrMpge,
    onTimeProbability: 94,
    departureAt: i.departure.toISOString(),
  };
}

export function buildDispatchRecord(args: {
  id: string;
  reference: string;
  route: FreightRoute;
  deliveries: CustomerDelivery[];
  vehicle: FleetVehicle;
  driver: FleetDriver;
  originHubId: string;
  destinationHubId: string;
  priority: Dispatch['priority'];
  departure: string;
  arrival: string;
  instructions?: string;
  createdAt: string;
}): Dispatch {
  return {
    id: args.id,
    reference: args.reference,
    routeId: args.route.id,
    deliveryIds: args.deliveries.map((d) => d.id),
    vehicleId: args.vehicle.id,
    driverId: args.driver.id,
    originHubId: args.originHubId,
    destinationHubId: args.destinationHubId,
    priority: args.priority,
    status: 'Pending',
    scheduledDeparture: args.departure,
    expectedArrival: args.arrival,
    plannedDistanceKm: roadDistanceKm(args.originHubId, args.destinationHubId),
    instructions: args.instructions,
    createdAt: args.createdAt,
  };
}
