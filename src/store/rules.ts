import {
  LeaveRecord,
  CustomerDelivery,
  Dispatch,
  FleetDriver,
  FleetVehicle,
  HubVisit,
  VehicleCategory,
} from '../types/routeiq';
import { roadDistanceKm } from '../data/ethiopia';
import { LBS_PER_KG } from '../data/seed/helpers';

export const OPEN_DISPATCH_STATUSES: Dispatch['status'][] = ['Pending', 'Approved', 'In Progress', 'Paused', 'Delayed'];
export const ACTIVE_DISPATCH_STATUSES: Dispatch['status'][] = ['In Progress', 'Paused', 'Delayed'];

const DEFAULT_CAPACITY_KG: Record<VehicleCategory, number> = {
  'Heavy-duty trucks': 30000,
  'Cargo trucks': 10000,
  'Refrigerated trucks': 5000,
  'Delivery vans': 1200,
  'Pickup trucks': 1000,
  'SUVs': 450,
  'Sedans': 350,
  'Buses': 0,
  'Tanker trucks': 20000,
};

export function vehicleCapacityKg(v: FleetVehicle): number {
  return v.capacityKg ?? DEFAULT_CAPACITY_KG[v.category];
}

export const deliveryWeightKg = (d: CustomerDelivery) => d.weightLbs / LBS_PER_KG;

export const isColdChain = (d: CustomerDelivery) => d.tempRequirement.trim().toLowerCase() !== 'ambient';
export const isBulkLiquid = (d: CustomerDelivery) => /diesel|bulk|potable water/i.test(d.cargoSummary);

export interface DispatchInput {
  deliveryIds: string[];
  vehicleId: string;
  driverId: string;
  originHubId: string;
  destinationHubId: string;
  scheduledDeparture: string;
  expectedArrival: string;
}

export interface ValidationResult {
  errors: string[];
  warnings: string[];
}

interface ValidationContext {
  vehicles: FleetVehicle[];
  drivers: FleetDriver[];
  deliveries: CustomerDelivery[];
  dispatches: Dispatch[];
  leaves?: LeaveRecord[];
}

export function validateDispatch(ctx: ValidationContext, input: DispatchInput, now = new Date()): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const vehicle = ctx.vehicles.find((v) => v.id === input.vehicleId);
  const driver = ctx.drivers.find((d) => d.id === input.driverId);
  const dels = input.deliveryIds.map((id) => ctx.deliveries.find((d) => d.id === id)).filter((d): d is CustomerDelivery => Boolean(d));

  if (!dels.length) errors.push('Select at least one unassigned delivery.');
  dels.forEach((d) => {
    if (d.status !== 'Pending') errors.push(`${d.id} is ${d.status} and cannot be dispatched again.`);
  });
  if (!input.originHubId || !input.destinationHubId) errors.push('Choose a pickup hub and a destination hub.');
  else if (input.originHubId === input.destinationHubId) errors.push('Pickup and destination hubs must be different.');

  const dep = new Date(input.scheduledDeparture);
  const arr = new Date(input.expectedArrival);
  if (Number.isNaN(dep.getTime()) || Number.isNaN(arr.getTime())) errors.push('Enter a valid departure and expected arrival time.');
  else {
    if (arr <= dep) errors.push('Expected arrival must be after the scheduled departure.');
    if (dep.getTime() < now.getTime() - 3_600_000) warnings.push('Scheduled departure is more than an hour in the past.');
  }

  if (!vehicle) errors.push('Select a vehicle.');
  else {
    if (vehicle.lifecycle === 'Inactive' || vehicle.lifecycle === 'Retired') errors.push(`${vehicle.id} is ${vehicle.lifecycle.toLowerCase()} and cannot be dispatched.`);
    if (vehicle.status !== 'Available') {
      errors.push(
        vehicle.status === 'Maintenance'
          ? `${vehicle.id} is under maintenance and cannot be assigned.`
          : vehicle.status === 'In Transit'
            ? `${vehicle.id} is already on an active trip.`
            : `${vehicle.id} is ${vehicle.status.toLowerCase()} — complete charging before dispatch.`
      );
    }
    const cap = vehicleCapacityKg(vehicle);
    const totalKg = dels.reduce((s, d) => s + deliveryWeightKg(d), 0);
    if (cap === 0) errors.push(`${vehicle.category} are passenger vehicles and cannot carry cargo.`);
    else if (totalKg > cap) errors.push(`Load ${Math.round(totalKg).toLocaleString()} kg exceeds ${vehicle.id} capacity of ${cap.toLocaleString()} kg.`);
    else if (totalKg > cap * 0.9) warnings.push(`Load uses ${Math.round((totalKg / cap) * 100)}% of vehicle capacity.`);
    if (dels.some(isColdChain) && vehicle.category !== 'Refrigerated trucks')
      errors.push('Temperature-controlled cargo requires a refrigerated truck.');
    if (dels.some(isBulkLiquid) && vehicle.category !== 'Tanker trucks') errors.push('Bulk liquid cargo requires a tanker.');
    if (vehicle.category === 'Tanker trucks' && dels.some((d) => !isBulkLiquid(d))) errors.push('Tankers can only carry bulk liquid cargo.');
    if (vehicle.fuelOrBatteryPct < 20) warnings.push(`${vehicle.id} is at ${vehicle.fuelOrBatteryPct}% fuel/battery — refuel or charge first.`);
    if (vehicle.fuelType === 'Electric' && input.originHubId && input.destinationHubId) {
      const km = roadDistanceKm(input.originHubId, input.destinationHubId);
      const rangeKm = (vehicle.fuelOrBatteryPct / 100) * 170;
      if (km > rangeKm) warnings.push(`Estimated EV range ≈ ${Math.round(rangeKm)} km (simulated) is below the ${km} km trip.`);
    }
    const expired = [vehicle.insuranceExpiry, vehicle.registrationExpiry].some((d) => d && new Date(d) < now);
    if (expired) warnings.push(`${vehicle.id} has an expired insurance or registration document.`);
  }

  if (!driver) errors.push('Select a driver.');
  else {
    if (driver.employment === 'Inactive' || driver.employment === 'On Leave') errors.push(`${driver.name} is ${driver.employment === 'Inactive' ? 'inactive' : 'on leave'} and cannot be dispatched.`);
    const depDay = Number.isNaN(dep.getTime()) ? '' : dep.toISOString().slice(0, 10);
    const leave = depDay ? ctx.leaves?.find((l) => !l.cancelled && l.driverId === driver.id && l.start <= depDay && depDay <= l.end) : undefined;
    if (leave) errors.push(`${driver.name} has ${leave.type.toLowerCase()} scheduled from ${leave.start} to ${leave.end}.`);
    if (driver.status !== 'Available') errors.push(`${driver.name} is ${driver.status} and not available.`);
    if (driver.licenseExpiry && !Number.isNaN(dep.getTime()) && new Date(driver.licenseExpiry) < dep)
      errors.push(`${driver.name}'s license expires before the scheduled departure.`);
    if (vehicle && ['Heavy-duty trucks', 'Tanker trucks'].includes(vehicle.category) && !/Grade [45]/.test(driver.licenseClass))
      warnings.push(`${driver.name}'s license (${driver.licenseClass}) may not cover heavy-duty vehicles.`);
    if (vehicle && vehicle.driverId && vehicle.driverId !== driver.id) warnings.push(`${vehicle.id} is normally assigned to ${vehicle.driverName}.`);
  }

  if (!Number.isNaN(dep.getTime()) && !Number.isNaN(arr.getTime())) {
    ctx.dispatches
      .filter((x) => OPEN_DISPATCH_STATUSES.includes(x.status))
      .forEach((x) => {
        const xs = new Date(x.scheduledDeparture).getTime();
        const xe = new Date(x.expectedArrival).getTime();
        const overlap = dep.getTime() < xe && arr.getTime() > xs;
        if (!overlap) return;
        if (x.vehicleId === input.vehicleId) errors.push(`${x.vehicleId} already has ${x.reference} in that time window.`);
        if (x.driverId === input.driverId) errors.push(`${driver?.name ?? input.driverId} already has ${x.reference} in that time window.`);
      });
  }
  return { errors: Array.from(new Set(errors)), warnings };
}

export function nextParkingSlot(visits: HubVisit[], hubId: string): string {
  const used = new Set(visits.filter((v) => v.hubId === hubId && !v.departure).map((v) => v.parkingSlot));
  for (let i = 1; i < 500; i++) {
    const slot = `P-${String(i).padStart(2, '0')}`;
    if (!used.has(slot)) return slot;
  }
  return 'P-999';
}

export type HealthTier = 'Excellent' | 'Good' | 'Requires inspection' | 'Under maintenance' | 'Critical';

/** Derived from manually recorded condition entries — not a diagnostic result. */
export function vehicleHealthTier(v: FleetVehicle): HealthTier {
  const c = Object.values(v.conditions);
  if (v.status === 'Maintenance') return 'Under maintenance';
  if (c.includes('Critical')) return 'Critical';
  const warn = c.filter((x) => x === 'Needs attention').length;
  if (warn >= 2) return 'Requires inspection';
  if (warn === 1) return 'Good';
  return 'Excellent';
}

export function nextId(prefix: string, ids: string[], start: number): string {
  let max = start;
  for (const id of ids) {
    if (!id.startsWith(prefix)) continue;
    const n = parseInt(id.slice(prefix.length).replace(/\D/g, ''), 10);
    if (!Number.isNaN(n) && n > max) max = n;
  }
  return `${prefix}${max + 1}`;
}
