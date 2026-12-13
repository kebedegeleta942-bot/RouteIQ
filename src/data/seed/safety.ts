import type {
  CorrectiveAction, CustomerDelivery, Dispatch, DriverFeedback, FleetDriver, FleetVehicle, Incident, IncidentCategory,
  IncidentNote, IncidentSeverity, IncidentStatus, LeaveRecord, MaintenanceOrder, TrainingRecord, TrainingCategory,
} from '../../types/routeiq';
import { createRng, daysAgo, hoursFrom, isoDate } from './helpers';

const STREETS = ['Bole Road, Addis Ababa', 'Addis–Adama Expressway, near Dukem', 'A1 Highway near Modjo', 'Hawassa road near Shashamane', 'Jimma road near Welkite', 'Bahir Dar–Gondar road', 'Dire Dawa corridor near Awash', 'Mekelle road near Alamata', 'Kality Main Depot yard', 'Adama Regional Depot gate', 'Hawassa industrial park', 'Debre Berhan road'];
const REPORTERS = ['Bekele Tadesse', 'Meseret Alemu', 'Girma Wolde', 'Hailu Gebre', 'Hanna Tesfaye'];
const INVESTIGATORS = ['Samrawit Kebede', 'Dawit Mengistu', 'Tigist Haile', 'Abdi Mohammed'];

const TEXT: Record<IncidentCategory, string[]> = {
  'Road accident': ['Rear-end collision at a junction; no injuries reported, bumper and lights damaged.', 'Side-swipe with a minibus while overtaking on a narrow section.', 'Vehicle slid off the shoulder on a wet road and was recovered by a tow truck.'],
  'Vehicle breakdown': ['Engine overheated on a long climb; vehicle stopped until cooling was restored.', 'Gearbox fault left the vehicle unable to change gear.', 'Flat rear tires on a heavily loaded trip, spare was unsuitable.'],
  'Vehicle damage': ['Cargo door hinge broken during loading at the dock.', 'Windscreen cracked by a stone on the highway.', 'Side mirror and panel damage found during the daily walk-around.'],
  'Driver safety violation': ['Speeding recorded through a town section above the company limit.', 'Driver exceeded the rest-hour limit before reporting for the next shift.', 'Seat belt not worn during a depot spot check.'],
  'Property damage': ['Depot gate post struck while reversing.', 'Customer warehouse shutter scraped during unloading.'],
  'Delivery-related incident': ['Cargo shifted in transit and part of the load was damaged.', 'Refrigeration unit stopped; temperature excursion recorded for part of the trip.', 'Wrong consignee signed for the goods; correction required.'],
  'Emergency event': ['Road blocked by a protest; vehicle held for several hours.', 'Driver felt unwell on the road and the vehicle was parked safely.'],
  'Other operational incident': ['Fuel card declined at a remote station, delaying refuelling.', 'Navigation sent the vehicle down a closed road, causing a detour.'],
};
const CORRECTIVE: Record<IncidentCategory, string[]> = {
  'Road accident': ['Refresher defensive-driving session', 'Inspect and repair damaged parts'],
  'Vehicle breakdown': ['Bring service forward and inspect cooling and gearbox', 'Review pre-trip checklist for this vehicle'],
  'Vehicle damage': ['Repair and re-inspect the vehicle', 'Brief loading crew on safe dock procedure'],
  'Driver safety violation': ['Counselling session with driver', 'Assign speed-management training'],
  'Property damage': ['Agree repair with the property owner', 'Add a spotter for reversing at this site'],
  'Delivery-related incident': ['Review load securing method', 'Confirm consignee identity before release'],
  'Emergency event': ['Review the emergency contact procedure with the driver'],
  'Other operational incident': ['Update the route and fuel-card guidance'],
};
const SEV_BY_CAT: Record<IncidentCategory, IncidentSeverity[]> = {
  'Road accident': ['Medium', 'High', 'High', 'Critical'],
  'Vehicle breakdown': ['Low', 'Medium', 'Medium', 'High'],
  'Vehicle damage': ['Low', 'Medium', 'Medium'],
  'Driver safety violation': ['Low', 'Medium', 'High'],
  'Property damage': ['Low', 'Medium'],
  'Delivery-related incident': ['Low', 'Medium', 'High'],
  'Emergency event': ['Medium', 'High', 'Critical'],
  'Other operational incident': ['Low', 'Low', 'Medium'],
};
const CATS = Object.keys(TEXT) as IncidentCategory[];

export function buildIncidents(
  vehicles: FleetVehicle[], drivers: FleetDriver[], dispatches: Dispatch[], orders: MaintenanceOrder[], now: Date,
): Incident[] {
  const rng = createRng(40412);
  const out: Incident[] = [];
  const total = 30;
  for (let i = 0; i < total; i++) {
    const daysBack = i < 5 ? rng.int(0, 4) : rng.int(3, 120);
    const category = i === 0 ? 'Road accident' : rng.pick(CATS);
    const severity: IncidentSeverity = i === 0 ? 'Critical' : rng.pick(SEV_BY_CAT[category]);
    const driver = rng.pick(drivers.filter((d) => d.assignedVehicleId));
    const vehicle = vehicles.find((v) => v.id === driver.assignedVehicleId)!;
    const occurredAt = hoursFrom(daysAgo(now, daysBack), -rng.int(0, 10));
    const disp = dispatches.find((d) => d.driverId === driver.id && d.status === 'Completed');
    const status: IncidentStatus = daysBack < 2 ? rng.pick(['Reported', 'Under Review']) : daysBack < 14 ? rng.pick(['Under Review', 'Investigation', 'Action Required']) : daysBack < 40 ? rng.pick(['Investigation', 'Action Required', 'Resolved', 'Closed']) : rng.pick(['Resolved', 'Closed', 'Closed']);
    const created = hoursFrom(occurredAt, 1).toISOString();
    const reporter = rng.pick(REPORTERS);
    const wo = ['Vehicle damage', 'Vehicle breakdown', 'Road accident'].includes(category) ? orders.find((o) => o.vehicleId === vehicle.id) : undefined;
    const linked = wo && rng.chance(0.4) ? wo.id : undefined;
    const investigator = status === 'Reported' ? undefined : rng.pick(INVESTIGATORS);
    const notes: IncidentNote[] = [{ id: `n-${i}-0`, at: created, by: reporter, kind: 'System', text: 'Incident reported.' }];
    const actions: CorrectiveAction[] = [];
    let findings: string | undefined;
    let resolution: string | undefined;
    let closedAt: string | undefined;
    if (investigator) notes.push({ id: `n-${i}-1`, at: hoursFrom(occurredAt, 5).toISOString(), by: investigator, kind: 'Note', text: 'Statements collected from the driver and the depot supervisor.' });
    if (['Action Required', 'Resolved', 'Closed'].includes(status)) {
      findings = category === 'Driver safety violation' ? 'Driver confirmed the event. Contributing factor was schedule pressure.' : 'Cause identified during review. Contributing factor was wear and a missed pre-trip check.';
      notes.push({ id: `n-${i}-2`, at: hoursFrom(occurredAt, 26).toISOString(), by: investigator!, kind: 'Finding', text: findings });
      CORRECTIVE[category].forEach((t, k) => {
        const done = status === 'Resolved' || status === 'Closed' || (status === 'Action Required' && k === 0 && rng.chance(0.5));
        actions.push({ id: `a-${i}-${k}`, description: t, owner: investigator!, dueDate: isoDate(hoursFrom(occurredAt, 24 * (7 + k * 7))), done, doneAt: done ? hoursFrom(occurredAt, 24 * (5 + k * 5)).toISOString() : undefined });
      });
    }
    if (status === 'Resolved' || status === 'Closed') {
      resolution = 'Corrective actions completed and the vehicle returned to service.';
      if (status === 'Closed') closedAt = hoursFrom(occurredAt, 24 * rng.int(8, 25)).toISOString();
    }
    const cost = linked ? undefined : severity === 'Low' && category !== 'Property damage' ? undefined : Math.round((severity === 'Critical' ? rng.int(900, 4200) : severity === 'High' ? rng.int(350, 1500) : rng.int(40, 400)));
    out.push({
      id: `INC-${1001 + i}`, category, severity, status, occurredAt: occurredAt.toISOString(), location: rng.pick(STREETS),
      vehicleId: vehicle.id, driverId: driver.id, routeId: disp?.routeId, description: rng.pick(TEXT[category]), reportedBy: reporter,
      source: 'Demo data', investigator, notes, findings, actions, resolution, estimatedCostUsd: cost, linkedWorkOrderId: linked,
      evidence: [], createdAt: created, closedAt, isDemo: true,
    });
  }
  return out.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
}

const TRAINING_TITLES: Array<[string, TrainingCategory, string, number | null]> = [
  ['Defensive driving course', 'Defensive driving', 'RouteIQ Driver Academy (illustrative)', 730],
  ['First aid and roadside emergency', 'First aid', 'Ethiopian Red Cross (illustrative)', 730],
  ['Hazardous goods and tanker handling', 'Hazmat & tanker', 'Transport Safety Institute (illustrative)', 365],
  ['Cold-chain handling basics', 'Cold-chain handling', 'RouteIQ Driver Academy (illustrative)', null],
  ['Vehicle safety walk-around', 'Vehicle safety', 'RouteIQ Driver Academy (illustrative)', 365],
  ['Speed management refresher', 'Speed management', 'RouteIQ Driver Academy (illustrative)', 365],
];

export function buildTraining(drivers: FleetDriver[], now: Date): TrainingRecord[] {
  const rng = createRng(40413);
  const out: TrainingRecord[] = [];
  drivers.forEach((d) => {
    const n = rng.int(1, 3);
    const picks = [...TRAINING_TITLES].sort(() => rng.next() - 0.5).slice(0, n);
    picks.forEach(([title, category, provider, validDays], k) => {
      const ago = rng.int(30, 700);
      out.push({
        id: `TRN-${d.id.slice(4)}-${k + 1}`, driverId: d.id, title, category, provider,
        completedAt: isoDate(daysAgo(now, ago)), expiresAt: validDays ? isoDate(daysAgo(now, ago - validDays)) : undefined, isDemo: true,
      });
    });
  });
  return out;
}

export function buildLeaves(drivers: FleetDriver[], now: Date): LeaveRecord[] {
  const rng = createRng(40414);
  const out: LeaveRecord[] = [];
  drivers.filter((d) => d.employment === 'On Leave').forEach((d, i) => {
    out.push({ id: `LV-${i + 1}`, driverId: d.id, type: i === 0 ? 'Sick leave' : 'Annual leave', start: isoDate(daysAgo(now, 2)), end: isoDate(daysAgo(now, -rng.int(3, 9))), note: 'Approved by the depot manager (demo).', createdAt: daysAgo(now, 4).toISOString() });
  });
  const upcoming = drivers.filter((d) => d.employment === 'Active' && !d.activeRouteId);
  for (let i = 0; i < 6; i++) {
    const d = upcoming[i * 3 % upcoming.length];
    if (!d) continue;
    const st = rng.int(2, 10);
    out.push({ id: `LV-${out.length + 1}`, driverId: d.id, type: rng.pick(['Annual leave', 'Training', 'Rest day']), start: isoDate(daysAgo(now, -st)), end: isoDate(daysAgo(now, -(st + rng.int(0, 3)))), createdAt: daysAgo(now, 3).toISOString() });
  }
  return out;
}

const COMMENTS: Record<number, string[]> = {
  5: ['Arrived early and handled the cargo carefully.', 'Very professional and kept us updated.'],
  4: ['On time and polite.', 'Good delivery, small delay at the gate.'],
  3: ['Delivery was acceptable but late by about an hour.'],
  2: ['Late and hard to reach by phone.'],
};
export function buildFeedback(drivers: FleetDriver[], deliveries: CustomerDelivery[], now: Date): DriverFeedback[] {
  const rng = createRng(40415);
  const out: DriverFeedback[] = [];
  deliveries.filter((d) => d.status === 'Delivered' && d.driverId).slice(0, 90).forEach((d, i) => {
    if (!drivers.some((x) => x.id === d.driverId)) return;
    const base = d.onTime === false ? rng.pick([2, 3, 3, 4]) : rng.pick([4, 5, 5, 5, 4]);
    out.push({ id: `FB-${i + 1}`, driverId: d.driverId!, deliveryId: d.id, customerName: d.customerName, rating: base, comment: rng.pick(COMMENTS[base] ?? COMMENTS[4]), at: d.deliveredAt ?? daysAgo(now, rng.int(1, 30)).toISOString(), isDemo: true });
  });
  return out;
}

const ADDRESS = ['Bole Sub-city, Addis Ababa', 'Kirkos Sub-city, Addis Ababa', 'Adama, Oromia', 'Hawassa, Sidama', 'Dire Dawa', 'Bahir Dar, Amhara', 'Jimma, Oromia', 'Mekelle, Tigray', 'Gondar, Amhara'];
const EMERGENCY = ['Almaz', 'Selam', 'Tigist', 'Mulu', 'Abebech', 'Genet', 'Yared', 'Bruk'];

/** Adds profile, employment and emergency-contact fields. Leave and inactive states only land on idle drivers. */
export function enrichDrivers(drivers: FleetDriver[], vehicles: FleetVehicle[], now: Date): { drivers: FleetDriver[]; vehicles: FleetVehicle[] } {
  const rng = createRng(40411);
  const idle = drivers.filter((d) => d.status === 'Available' && !d.activeRouteId);
  const leaveIds = new Set(idle.slice(0, 3).map((d) => d.id));
  const inactiveId = idle[4]?.id;
  const out = drivers.map((d, i) => {
    const first = d.name.split(' ')[0].toLowerCase();
    const employment = leaveIds.has(d.id) ? 'On Leave' : d.id === inactiveId ? 'Inactive' : 'Active';
    return {
      ...d,
      employment,
      employmentReason: employment === 'On Leave' ? 'Approved leave (demo)' : employment === 'Inactive' ? 'Contract ended (demo)' : undefined,
      employmentAt: employment === 'Active' ? undefined : daysAgo(now, 2).toISOString(),
      address: rng.pick(ADDRESS),
      email: `${first}.${d.id.slice(4)}@routeiq.example`,
      jobTitle: /Bus|Public/.test(d.licenseClass) ? 'Bus driver' : /Grade 5|Grade 4/.test(d.licenseClass) ? 'Truck driver' : 'Delivery driver',
      employmentType: (i % 9 === 0 ? 'Contract' : i % 13 === 0 ? 'Probation' : 'Permanent') as FleetDriver['employmentType'],
      emergencyContactName: `${rng.pick(EMERGENCY)} ${d.name.split(' ')[1]}`,
      emergencyContactPhone: `+251 9${rng.int(10, 29)} ${rng.int(100, 999)} ${rng.int(100, 999)}`,
    } as FleetDriver;
  });
  const outVehicles = vehicles.map((v) => (v.driverId === inactiveId ? { ...v, driverId: null, driverName: null } : v));
  return { drivers: out.map((d) => (d.id === inactiveId ? { ...d, assignedVehicleId: null } : d)), vehicles: outVehicles };
}
