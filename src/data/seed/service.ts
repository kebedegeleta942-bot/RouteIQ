import {
  EnergyManagementAlert,
  EvBatteryMonitorRecord,
  EvChargingSession,
  EvChargingStation,
  EvConnectorType,
  FleetDriver,
  FleetVehicle,
  FuelTransaction,
  HubNode,
  HybridVehicleEnergyRecord,
  MaintenanceCategory,
  MaintenanceOrder,
  RepairStatus,
  RepairTicket,
  VehicleConditionMap,
} from '../../types/routeiq';
import {
  ETB_PER_USD,
  Rng,
  clockLabel,
  daysAgo,
  hoursFrom,
  isoDate,
  kmToMiles,
  relativeStamp,
} from './helpers';

/* ------------------------------------------------------------------ */
/* Maintenance                                                         */
/* ------------------------------------------------------------------ */

interface MaintTemplate {
  service: string;
  problem: string;
  repair: string;
  parts: string[];
  etb: [number, number];
}

const MAINT_TEMPLATES: Record<MaintenanceCategory, MaintTemplate[]> = {
  'Engine Maintenance': [
    { service: 'Engine Oil & Filter Replacement', problem: 'Oil change interval reached based on odometer.', repair: 'Drain, replace oil and oil filter, inspect for leaks.', parts: ['15W-40 Engine Oil', 'Oil Filter', 'Drain Plug Gasket'], etb: [5500, 14000] },
    { service: 'Engine Diagnostics & Injector Service', problem: 'Reduced pulling power on grades; manual inspection notes smoke at load.', repair: 'Clean/replace injectors and inspect turbocharger boost line.', parts: ['Injector Set', 'Fuel Filter', 'Air Filter'], etb: [28000, 95000] },
    { service: 'Engine Overhaul Inspection', problem: 'Higher than expected oil consumption recorded by workshop.', repair: 'Compression test and top-end inspection; replace worn gaskets.', parts: ['Head Gasket Kit', 'Valve Cover Gasket'], etb: [60000, 190000] },
  ],
  'Tire Maintenance': [
    { service: 'Tire Replacement & Wheel Balancing', problem: 'Tread depth below service limit on drive axle (manual measurement).', repair: 'Replace worn tires, balance wheels and set pressures.', parts: ['Tire 11R22.5 x2', 'Valve Stems', 'Balancing Weights'], etb: [38000, 96000] },
    { service: 'Tire Rotation & Wheel Alignment', problem: 'Uneven wear pattern reported at last walk-around.', repair: 'Rotate tires and re-align front axle.', parts: ['Alignment Shims'], etb: [4500, 12000] },
  ],
  'Brake System': [
    { service: 'Brake Pad Replacement & Disc Inspection', problem: 'Pad lining measured below threshold at pre-trip inspection.', repair: 'Replace pads, measure rotor thickness, bleed circuit.', parts: ['Brake Pad Set', 'Brake Fluid DOT 4'], etb: [14000, 52000] },
    { service: 'Brake System Repair', problem: 'Driver reported soft pedal feel during descent.', repair: 'Inspect master cylinder and calipers; replace seals.', parts: ['Caliper Seal Kit', 'Brake Hose'], etb: [22000, 78000] },
  ],
  'Transmission & Gearbox': [
    { service: 'Gearbox Inspection & Fluid Service', problem: 'Hard shifting recorded by driver on cold start.', repair: 'Drain and replace transmission fluid, inspect synchronizers.', parts: ['Gear Oil 75W-90', 'Gasket Kit'], etb: [12000, 40000] },
    { service: 'Clutch Replacement', problem: 'Clutch slipping under load.', repair: 'Replace clutch kit and release bearing.', parts: ['Clutch Kit', 'Release Bearing'], etb: [45000, 120000] },
  ],
  'Electrical System': [
    { service: 'Battery Replacement', problem: 'Slow cranking and low voltage on manual test.', repair: 'Replace battery set and clean terminals.', parts: ['12V 150Ah Battery x2', 'Terminal Clamps'], etb: [18000, 42000] },
    { service: 'Alternator & Wiring Repair', problem: 'Intermittent charging warning light.', repair: 'Replace alternator and repair harness corrosion.', parts: ['Alternator', 'Wiring Loom Section'], etb: [20000, 58000] },
  ],
  'Cooling System': [
    { service: 'Cooling System Service', problem: 'Coolant temperature rising on long climbs.', repair: 'Flush system, replace thermostat and inspect radiator.', parts: ['Coolant', 'Thermostat', 'Radiator Hose'], etb: [9000, 36000] },
  ],
  'Suspension & Steering': [
    { service: 'Suspension & Steering Inspection', problem: 'Vibration and play in steering reported on rough roads.', repair: 'Replace worn bushings and tie-rod ends; re-align.', parts: ['Tie Rod End', 'Bushing Kit', 'Shock Absorber'], etb: [16000, 64000] },
  ],
};

const TECHNICIANS = ['Eshetu Bekele', 'Almaz Tefera', 'Yared Mulu', 'Berhanu Gashaw', 'Zelalem Dessie', 'Selamawit Hagos', 'Mikias Tsegaye'];
const CATEGORIES = Object.keys(MAINT_TEMPLATES) as MaintenanceCategory[];

const CONDITION_KEY: Record<MaintenanceCategory, keyof VehicleConditionMap> = {
  'Engine Maintenance': 'engine',
  'Tire Maintenance': 'tires',
  'Brake System': 'brakes',
  'Transmission & Gearbox': 'transmission',
  'Electrical System': 'battery',
  'Cooling System': 'cooling',
  'Suspension & Steering': 'suspension',
};

const etbToUsdRound = (etb: number) => Math.round(etb / ETB_PER_USD);

export function buildMaintenance(rng: Rng, now: Date, vehicles: FleetVehicle[]) {
  const orders: MaintenanceOrder[] = [];
  const tickets: RepairTicket[] = [];
  let mSeq = 3100;
  let rSeq = 500;

  const make = (
    v: FleetVehicle,
    category: MaintenanceCategory,
    priority: MaintenanceOrder['priority'],
    scheduled: Date,
    completed?: Date
  ): MaintenanceOrder => {
    const t = rng.pick(MAINT_TEMPLATES[category]);
    mSeq += 1;
    const est = etbToUsdRound(rng.int(t.etb[0], t.etb[1]));
    const hub = v.category === 'Heavy-duty trucks' || v.category === 'Tanker trucks' ? 'BSH-04' : v.homeHubCode;
    return {
      id: `MNT-${mSeq}`,
      vehicleId: v.id,
      vehicleModel: `${v.manufacturer} ${v.makeModel}`,
      registrationNumber: v.registrationNumber,
      category,
      serviceType: t.service,
      description: `${t.service}. Workshop record — manually entered, not an automated diagnostic.`,
      identifiedProblem: t.problem,
      recommendedRepair: t.repair,
      requiredParts: t.parts,
      hubCode: hub,
      scheduledDate: isoDate(scheduled),
      nextServiceDate: isoDate(hoursFrom(completed ?? scheduled, 24 * rng.int(90, 180))),
      completedDate: completed ? isoDate(completed) : undefined,
      odometerAtService: Math.max(0, Math.round(v.odometerMiles - rng.int(200, 9000))),
      estimatedCostUsd: est,
      finalCostUsd: completed ? Math.round(est * rng.float(0.88, 1.18, 2)) : undefined,
      priority,
      technician: rng.pick(TECHNICIANS),
    };
  };

  // Open critical work for vehicles currently in the shop.
  const inShop = vehicles.filter((v) => v.status === 'Maintenance');
  const statusCycle: RepairStatus[] = ['In Progress', 'Awaiting Parts', 'Inspection', 'Approved', 'In Progress', 'Reported', 'In Progress'];
  inShop.forEach((v, i) => {
    const cat = rng.pick(CATEGORIES);
    const o = make(v, cat, 'Critical', daysAgo(now, rng.int(0, 3)));
    orders.push(o);
    v.conditions[CONDITION_KEY[cat]] = 'Critical';
    rSeq += 1;
    tickets.push({
      id: `RPR-${rSeq}`,
      vehicleId: v.id,
      vehicleModel: o.vehicleModel,
      component: cat,
      problemDescription: o.identifiedProblem,
      priority: rng.pick(['Critical', 'High'] as const),
      status: statusCycle[i % statusCycle.length],
      technician: o.technician,
      requiredParts: o.requiredParts,
      estimatedCostUsd: o.estimatedCostUsd,
      reportedDate: o.scheduledDate,
    });
  });

  const pool = rng.shuffle(vehicles.filter((v) => v.status !== 'Maintenance'));
  // Overdue preventive maintenance.
  pool.slice(0, 4).forEach((v) => {
    const cat = rng.pick(CATEGORIES);
    orders.push(make(v, cat, 'Overdue', daysAgo(now, rng.int(4, 18))));
    v.conditions[CONDITION_KEY[cat]] = 'Needs attention';
  });
  // Upcoming scheduled work.
  pool.slice(4, 14).forEach((v) => {
    orders.push(make(v, rng.pick(CATEGORIES), 'Scheduled', daysAgo(now, -rng.int(1, 24))));
  });
  // Completed history.
  for (let i = 0; i < 36; i++) {
    const v = rng.pick(vehicles);
    const completed = daysAgo(now, rng.int(1, 58), rng.int(9, 16));
    const cat = rng.pick(CATEGORIES);
    const o = make(v, cat, 'Completed', hoursFrom(completed, -24 * rng.int(0, 3)), completed);
    orders.push(o);
    if (i < 8) {
      rSeq += 1;
      tickets.push({
        id: `RPR-${rSeq}`,
        vehicleId: v.id,
        vehicleModel: o.vehicleModel,
        component: cat,
        problemDescription: o.identifiedProblem,
        priority: rng.pick(['High', 'Medium', 'Low'] as const),
        status: i === 7 ? 'Cancelled' : 'Completed',
        technician: o.technician,
        requiredParts: o.requiredParts,
        estimatedCostUsd: o.estimatedCostUsd,
        finalCostUsd: i === 7 ? undefined : o.finalCostUsd,
        reportedDate: o.scheduledDate,
        completedDate: i === 7 ? undefined : o.completedDate,
      });
    }
  }
  return { orders, tickets };
}

/* ------------------------------------------------------------------ */
/* Fuel & energy                                                       */
/* ------------------------------------------------------------------ */

const STATION_STYLES = ['Highway Fuel Station', 'Ring Road Fuel Station', 'Express Fuel Stop', 'Terminal Fuel Station', 'Trade Corridor Station'];
const PAYMENTS: NonNullable<FuelTransaction['paymentMethod']>[] = ['Fleet Card', 'Corporate Account', 'Depot Account', 'Mobile RFID'];

function literRange(v: FleetVehicle): [number, number] {
  switch (v.category) {
    case 'Heavy-duty trucks': return [180, 420];
    case 'Tanker trucks': return [150, 380];
    case 'Cargo trucks': return [90, 220];
    case 'Refrigerated trucks': return [70, 150];
    case 'Buses': return [90, 160];
    case 'Delivery vans': return [35, 70];
    case 'Pickup trucks': return [40, 80];
    case 'SUVs': return [40, 65];
    default: return [30, 45];
  }
}

const EV_CAPACITY_KWH: Record<string, number> = {
  'T3 Electric Cargo Van': 50.3,
  'Ace EV Mini Truck': 21.3,
  'Tang EV Electric SUV': 86.4,
  'Seal Electric Sedan': 82.5,
  'E12 Electric Bus': 281,
};

function evCapacity(v: FleetVehicle) {
  const key = Object.keys(EV_CAPACITY_KWH).find((k) => v.makeModel.includes(k));
  return key ? EV_CAPACITY_KWH[key] : 60;
}

function connectorFor(v: FleetVehicle): EvConnectorType {
  if (v.manufacturer === 'Yutong') return 'GB/T';
  if (v.manufacturer === 'Tata') return 'Type 2';
  return 'CCS';
}

export function buildFuel(
  rng: Rng,
  now: Date,
  vehicles: FleetVehicle[],
  drivers: FleetDriver[],
  hubs: HubNode[]
): FuelTransaction[] {
  const txs: FuelTransaction[] = [];
  const driverById = new Map(drivers.map((d) => [d.id, d]));
  const hubByCode = new Map(hubs.map((h) => [h.code, h]));
  let seq = 7600;
  const sample = vehicles.filter((v) => v.driverId || v.status === 'In Transit');
  const total = 126;
  for (let i = 0; i < total; i++) {
    const v = rng.pick(sample);
    const when = daysAgo(now, Math.min(46, Math.floor(rng.next() ** 1.3 * 47)), rng.int(5, 21), rng.int(0, 59));
    const home = hubByCode.get(v.homeHubCode)!;
    const stationCity = rng.chance(0.65) ? home.city : rng.pick(hubs).city;
    const isEv = v.fuelType === 'Electric';
    const isHybrid = v.fuelType === 'Hybrid';
    const electric = isEv || (isHybrid && rng.chance(0.3));
    const driver = v.driverId ? driverById.get(v.driverId) : undefined;

    let fuelType: FuelTransaction['fuelType'];
    let unitLabel: FuelTransaction['unitLabel'];
    let qty: number;
    let unitEtb: number;
    let category: NonNullable<FuelTransaction['energyCategory']>;
    if (electric) {
      const cap = isEv ? evCapacity(v) : 12;
      qty = Number((cap * rng.float(0.35, 0.85, 2)).toFixed(1));
      const dc = isEv && rng.chance(0.55);
      fuelType = dc ? 'DC Fast Charge (kWh)' : 'Level 2 AC (kWh)';
      unitEtb = dc ? rng.float(9, 12, 2) : rng.float(5.5, 7.5, 2);
      unitLabel = 'kWh';
      category = isHybrid ? 'Hybrid Electric' : 'Electricity';
    } else {
      const [lo, hi] = literRange(v);
      qty = Number(rng.float(lo, hi, 1));
      unitLabel = 'L';
      if (v.fuelType === 'Petrol' || v.fuelType === 'Hybrid') {
        const prem = rng.chance(0.15);
        fuelType = prem ? 'Premium Petrol' : 'Petrol';
        unitEtb = prem ? rng.float(116, 122, 2) : rng.float(104, 112, 2);
      } else if (v.fuelType === 'LPG') {
        fuelType = 'LPG';
        unitEtb = rng.float(58, 66, 2);
      } else if (v.fuelType === 'CNG') {
        fuelType = 'CNG';
        unitEtb = rng.float(44, 52, 2);
      } else {
        const ulsd = rng.chance(0.12);
        fuelType = ulsd ? 'Ultra-Low Sulfur Diesel' : 'Diesel';
        unitEtb = ulsd ? rng.float(104, 110, 2) : rng.float(97, 104, 2);
      }
      category = isHybrid ? 'Hybrid Fuel' : 'Fuel';
    }

    const anomaly = !electric && rng.chance(0.06);
    const baseline = v.avgMpgOrMpge;
    seq += 1;
    txs.push({
      id: `FUL-${seq}`,
      vehicleId: v.id,
      driverName: driver?.name ?? v.driverName ?? rng.pick(drivers).name,
      stationCity: `${stationCity} ${rng.pick(STATION_STYLES)} · ${stationCity}`,
      fuelType,
      volumeUnits: qty,
      unitLabel,
      litersQuantity: unitLabel === 'L' ? qty : undefined,
      unitPriceUsd: Number((unitEtb / ETB_PER_USD).toFixed(3)),
      totalCostUsd: Number(((qty * unitEtb) / ETB_PER_USD).toFixed(2)),
      efficiencyMpg: Number((baseline * (anomaly ? rng.float(0.7, 0.8, 2) : rng.float(0.93, 1.07, 2))).toFixed(1)),
      odometerMiles: Math.max(1000, Math.round(v.odometerMiles - i * rng.int(40, 140))),
      date: isoDate(when),
      paymentMethod: rng.pick(PAYMENTS),
      energyCategory: category,
      timestamp: relativeStamp(when, now),
      flaggedAnomaly: anomaly || undefined,
    });
  }
  txs.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
  // Re-number newest first so IDs read in descending order.
  txs.forEach((t, i) => {
    t.id = `FUL-${7600 + txs.length - i}`;
  });
  for (const v of vehicles) {
    const latest = txs.find((t) => t.vehicleId === v.id);
    if (latest) v.lastFuelDate = latest.date;
  }
  return txs;
}

/* ------------------------------------------------------------------ */
/* EV stations / sessions / batteries / hybrids / alerts               */
/* ------------------------------------------------------------------ */

export function buildEnergyInfra(
  rng: Rng,
  now: Date,
  vehicles: FleetVehicle[],
  drivers: FleetDriver[],
  hubs: HubNode[],
  fuelTx: FuelTransaction[]
) {
  const driverById = new Map(drivers.map((d) => [d.id, d]));
  const stationHubs = ['AAA-01', 'ADM-03', 'HAW-06', 'SHA-07', 'BHD-10', 'DIR-08'];
  const imgs = [
    '/src/assets/images/energy_ev_hub_station_1796934527119.jpg',
    '/src/assets/images/energy_ev_charging_car_1796934526833.jpg',
  ];
  const speeds: Array<[EvChargingStation['speedCategory'], number, EvConnectorType[]]> = [
    ['High-Power DC Charging', 350, ['CCS', 'Type 2']],
    ['DC Fast Charging', 150, ['CCS', 'GB/T']],
    ['DC Fast Charging', 120, ['CCS', 'CHAdeMO']],
    ['High-Power DC Charging', 240, ['CCS', 'GB/T', 'Type 2']],
    ['Level 2 AC', 22, ['Type 2', 'Type 1']],
    ['DC Fast Charging', 60, ['GB/T', 'CCS']],
  ];

  const stations: EvChargingStation[] = stationHubs.map((code, i) => {
    const hub = hubs.find((h) => h.code === code)!;
    const [cat, kw, conns] = speeds[i];
    return {
      id: `STN-${code}`,
      name: `${hub.city} ${cat === 'Level 2 AC' ? 'AC Charging Bay' : 'Fleet Fast-Charge Hub'}`,
      location: `${code} · ${hub.name} · ${hub.city}`,
      hubCode: code,
      totalPorts: Math.max(2, hub.chargingPorts ?? 4),
      availablePorts: 0,
      occupiedPorts: 0,
      chargingSpeedKw: kw,
      speedCategory: cat,
      connectorTypes: conns,
      operationalStatus: 'Operational',
      imageUrl: imgs[i % imgs.length],
      recentSessionCount: 0,
    };
  });

  const evs = vehicles.filter((v) => v.fuelType === 'Electric');
  const sessions: EvChargingSession[] = [];
  let sSeq = 300;
  const stationFor = (v: FleetVehicle) =>
    stations.find((s) => s.hubCode === v.homeHubCode) ?? rng.pick(stations);

  const mk = (
    v: FleetVehicle,
    status: EvChargingSession['status'],
    start: Date,
    before: number,
    current: number,
    target: number,
    station = stationFor(v)
  ): EvChargingSession => {
    const cap = evCapacity(v);
    const energy = Number((cap * Math.max(0, current - before) / 100).toFixed(1));
    const rate = Math.min(station.chargingSpeedKw, cap * 1.8);
    const remainingKwh = (cap * Math.max(0, target - current)) / 100;
    const driver = v.driverId ? driverById.get(v.driverId) : undefined;
    sSeq += 1;
    const priceEtb = station.speedCategory === 'Level 2 AC' ? 6.2 : 10.4;
    return {
      id: `CHG-${sSeq}`,
      vehicleId: v.id,
      registrationNumber: v.registrationNumber,
      vehicleModel: `${v.manufacturer} ${v.makeModel}`,
      driverName: driver?.name ?? v.driverName ?? 'Unassigned',
      stationId: station.id,
      stationName: station.name,
      connectorType: station.connectorTypes.includes(connectorFor(v)) ? connectorFor(v) : station.connectorTypes[0],
      batteryBeforePct: before,
      currentBatteryPct: current,
      targetBatteryPct: target,
      energyDeliveredKwh: energy,
      maxRateKw: Math.round(rate),
      startTime: status === 'Completed' ? relativeStamp(start, now) : clockLabel(start),
      estimatedCompletionTime: status === 'Completed' ? clockLabel(hoursFrom(start, energy / Math.max(rate, 1) + 0.1)) : clockLabel(hoursFrom(now, remainingKwh / Math.max(rate, 1))),
      chargingCostUsd: Number(((energy * priceEtb) / ETB_PER_USD).toFixed(2)),
      status,
      isSimulated: true,
    };
  };

  // Live sessions.
  const chargingVehicles = vehicles.filter((v) => v.status === 'Charging');
  chargingVehicles.forEach((v) => {
    const cur = v.fuelOrBatteryPct;
    sessions.push(mk(v, 'Charging', hoursFrom(now, -rng.float(0.2, 0.9, 2)), Math.max(8, cur - rng.int(18, 30)), cur, 90));
  });
  const spare = evs.filter((v) => v.status !== 'Charging' && v.status !== 'Maintenance');
  if (spare[0]) sessions.push(mk(spare[0], 'Connected', hoursFrom(now, -0.05), spare[0].fuelOrBatteryPct, spare[0].fuelOrBatteryPct, 90));
  if (spare[1]) sessions.push(mk(spare[1], 'Interrupted', hoursFrom(now, -1.4), 24, 41, 85));
  if (spare[2]) {
    const s = mk(spare[2], 'Fault Detected', hoursFrom(now, -0.7), 30, 38, 90);
    sessions.push(s);
    const st = stations.find((x) => x.id === s.stationId);
    if (st) st.operationalStatus = 'Maintenance';
  }
  // Historical sessions.
  for (let i = 0; i < 30; i++) {
    const v = rng.pick(evs);
    const start = daysAgo(now, rng.int(1, 30), rng.int(5, 20), rng.int(0, 59));
    const before = rng.int(12, 40);
    sessions.push(mk(v, 'Completed', start, before, 90, 90));
  }

  stations.forEach((s) => {
    const live = sessions.filter((x) => x.stationId === s.id && ['Charging', 'Connected'].includes(x.status)).length;
    s.occupiedPorts = Math.min(s.totalPorts, live + (s.operationalStatus === 'Maintenance' ? 1 : rng.int(0, 2)));
    s.availablePorts = Math.max(0, s.totalPorts - s.occupiedPorts);
    s.recentSessionCount = sessions.filter((x) => x.stationId === s.id).length;
    if (s.occupiedPorts / s.totalPorts > 0.65 && s.operationalStatus === 'Operational') s.operationalStatus = 'High Demand';
  });

  // Battery records.
  const batteries: EvBatteryMonitorRecord[] = evs.map((v) => {
    const cap = evCapacity(v);
    const kwh100mi = Number((3370 / v.avgMpgOrMpge).toFixed(0));
    const last = sessions.find((s) => s.vehicleId === v.id);
    const health = rng.int(90, 99);
    return {
      vehicleId: v.id,
      capacityKwh: cap,
      currentPct: v.fuelOrBatteryPct,
      estimatedRangeMiles: Math.round(((cap * v.fuelOrBatteryPct) / 100 / kwh100mi) * 100),
      batteryHealthPct: health,
      healthLabel: health >= 96 ? 'Optimal' : health >= 92 ? 'Good' : 'Monitor',
      chargingStatus: last && ['Charging', 'Connected', 'Interrupted', 'Fault Detected'].includes(last.status) ? last.status : 'Available',
      lastChargingSession: last ? `${last.startTime} at ${last.stationName} (${last.energyDeliveredKwh} kWh)` : 'No sessions recorded',
      avgConsumptionKwhPer100Mi: kwh100mi,
      history: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map((label) => ({
        label,
        kwhAdded: Math.round(cap * rng.float(0.4, 0.9, 2)),
        kwhConsumed: Math.round(cap * rng.float(0.35, 0.85, 2)),
      })),
      isSimulated: true,
    };
  });

  // Hybrid records (derived from recorded transactions).
  const hybrids: HybridVehicleEnergyRecord[] = vehicles
    .filter((v) => v.fuelType === 'Hybrid')
    .map((v) => {
      const mine = fuelTx.filter((t) => t.vehicleId === v.id);
      const fuel = mine.filter((t) => t.energyCategory === 'Hybrid Fuel');
      const elec = mine.filter((t) => t.energyCategory === 'Hybrid Electric');
      return {
        vehicleId: v.id,
        fuelConsumptionLiters: Number(fuel.reduce((s, t) => s + t.volumeUnits, 0).toFixed(1)),
        electricityConsumptionKwh: Number(elec.reduce((s, t) => s + t.volumeUnits, 0).toFixed(1)),
        batteryPct: v.fuelOrBatteryPct,
        electricDrivingRangeMiles: rng.int(28, 46),
        fuelEfficiencyMpg: v.avgMpgOrMpge,
        fuelExpenseUsd: Math.round(fuel.reduce((s, t) => s + t.totalCostUsd, 0)),
        electricExpenseUsd: Math.round(elec.reduce((s, t) => s + t.totalCostUsd, 0)),
      };
    });

  return { stations, sessions, batteries, hybrids };
}

export function buildEnergyAlerts(
  vehicles: FleetVehicle[],
  fuelTx: FuelTransaction[],
  sessions: EvChargingSession[],
  stations: EvChargingStation[]
): EnergyManagementAlert[] {
  const alerts: EnergyManagementAlert[] = [];
  let n = 0;
  const add = (a: Omit<EnergyManagementAlert, 'id' | 'acknowledged'>) => {
    n += 1;
    alerts.push({ id: `EAL-${String(n).padStart(2, '0')}`, acknowledged: false, ...a });
  };
  for (const v of vehicles.filter((x) => x.fuelType !== 'Electric' && x.fuelOrBatteryPct < 20).slice(0, 2)) {
    add({ severity: 'Critical', category: 'Low Fuel', assetId: v.id, title: `Low fuel on ${v.id} (${v.fuelOrBatteryPct}%)`, description: `${v.manufacturer} ${v.makeModel} is below the 20% reserve threshold. Plan a refuel stop.`, timestamp: '12 mins ago' });
  }
  for (const v of vehicles.filter((x) => x.fuelType === 'Electric' && x.fuelOrBatteryPct < 25).slice(0, 2)) {
    add({ severity: 'Warning', category: 'Low EV Battery', assetId: v.id, title: `Low battery on ${v.id} (${v.fuelOrBatteryPct}%)`, description: 'Recorded battery level is under the 25% planning threshold (simulated telemetry).', timestamp: '26 mins ago' });
  }
  for (const t of fuelTx.filter((x) => x.flaggedAnomaly).slice(0, 2)) {
    add({ severity: 'Warning', category: 'Unusual Consumption', assetId: t.vehicleId, title: `Unusual fuel burn on ${t.vehicleId}`, description: `${t.id}: ${t.volumeUnits} ${t.unitLabel} at ${t.efficiencyMpg} MPG vs the unit's rolling baseline. Review for leaks or driving behaviour.`, timestamp: '48 mins ago' });
  }
  for (const s of sessions.filter((x) => x.status === 'Interrupted' || x.status === 'Fault Detected').slice(0, 2)) {
    add({
      severity: s.status === 'Fault Detected' ? 'Critical' : 'Warning',
      category: s.status === 'Fault Detected' ? 'Station Fault' : 'Session Interrupted',
      assetId: s.status === 'Fault Detected' ? s.stationId : s.vehicleId,
      title: s.status === 'Fault Detected' ? `Connector fault at ${s.stationName}` : `Charging interrupted on ${s.vehicleId}`,
      description: `Simulated session ${s.id} halted. Check the connector and restart the session.`,
      timestamp: '35 mins ago',
    });
  }
  const busy = stations.find((s) => s.operationalStatus === 'High Demand');
  if (busy) add({ severity: 'Info', category: 'High Charging Cost', assetId: busy.id, title: `Peak demand at ${busy.name}`, description: 'Most ports occupied — consider shifting sessions to off-peak hours.', timestamp: '1 hour ago' });
  return alerts;
}
