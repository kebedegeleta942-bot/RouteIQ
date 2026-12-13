import {
  FleetDriver,
  FleetVehicle,
  HubNode,
  VehicleCategory,
  VehicleConditionMap,
  VehicleType,
} from '../../types/routeiq';
import { CITY_COORDS, projectToMap } from '../ethiopia';
import { Rng, daysAgo, etbToUsd, isoDate, kmToMiles } from './helpers';

/* ------------------------------------------------------------------ */
/* Hubs                                                                */
/* ------------------------------------------------------------------ */

interface HubSeed {
  id: string;
  code: string;
  name: string;
  city: string;
  state: string;
  category: HubNode['category'];
  region: HubNode['region'];
  parking: number;
  docks: number;
  manager: string;
  phone: string;
  hours: string;
  services: string[];
  chargingPorts: number;
  jitter?: [number, number];
}

const HUB_SEEDS: HubSeed[] = [
  { id: 'hub-aaa', code: 'AAA-01', name: 'Kality Main Depot', city: 'Addis Ababa', state: 'Addis Ababa', category: 'Main Depot', region: 'Central', parking: 120, docks: 36, manager: 'Bekele Tadesse', phone: '+251 11 470 1201', hours: '24 hours', services: ['Fueling', 'Vehicle inspection', 'EV charging', 'Cross-docking', 'Driver lounge'], chargingPorts: 10, jitter: [-0.05, 0.02] },
  { id: 'hub-aak', code: 'AAK-02', name: 'Akaki Distribution Center', city: 'Addis Ababa', state: 'Addis Ababa', category: 'Distribution Center', region: 'Central', parking: 80, docks: 28, manager: 'Meseret Alemu', phone: '+251 11 439 5520', hours: '05:00 – 23:00', services: ['Cross-docking', 'Cold storage', 'Loading bays'], chargingPorts: 4, jitter: [-0.12, 0.0] },
  { id: 'hub-adm', code: 'ADM-03', name: 'Adama Regional Depot', city: 'Adama', state: 'Oromia', category: 'Regional Depot', region: 'Central', parking: 90, docks: 24, manager: 'Girma Wolde', phone: '+251 22 111 4408', hours: '24 hours', services: ['Fueling', 'Minor repairs', 'EV charging', 'Warehousing'], chargingPorts: 6 },
  { id: 'hub-bsh', code: 'BSH-04', name: 'Bishoftu Service & Maintenance Center', city: 'Bishoftu', state: 'Oromia', category: 'Service & Maintenance Center', region: 'Central', parking: 60, docks: 14, manager: 'Hailu Gebre', phone: '+251 11 433 2217', hours: '06:00 – 22:00', services: ['Engine workshop', 'Tire & brake bay', 'Diagnostics', 'Body repair'], chargingPorts: 2 },
  { id: 'hub-mdj', code: 'MDJ-05', name: 'Modjo Dry Port Logistics Center', city: 'Modjo', state: 'Oromia', category: 'Distribution Center', region: 'Central', parking: 100, docks: 40, manager: 'Samrawit Kebede', phone: '+251 22 114 0932', hours: '24 hours', services: ['Customs staging', 'Container handling', 'Cross-docking', 'Fueling'], chargingPorts: 0 },
  { id: 'hub-haw', code: 'HAW-06', name: 'Hawassa Regional Depot', city: 'Hawassa', state: 'Sidama', category: 'Regional Depot', region: 'South', parking: 70, docks: 20, manager: 'Tigist Haile', phone: '+251 46 220 7714', hours: '05:30 – 22:30', services: ['Fueling', 'Industrial park pickups', 'EV charging', 'Warehousing'], chargingPorts: 4 },
  { id: 'hub-sha', code: 'SHA-07', name: 'Shashamane EV Charging Facility', city: 'Shashamane', state: 'Oromia', category: 'Charging Station Facility', region: 'South', parking: 40, docks: 6, manager: 'Dawit Mengistu', phone: '+251 46 110 3305', hours: '24 hours', services: ['DC fast charging', 'Battery inspection', 'Driver rest area'], chargingPorts: 12 },
  { id: 'hub-dir', code: 'DIR-08', name: 'Dire Dawa Regional Depot', city: 'Dire Dawa', state: 'Dire Dawa', category: 'Regional Depot', region: 'East', parking: 65, docks: 18, manager: 'Abdi Mohammed', phone: '+251 25 111 6840', hours: '05:00 – 23:00', services: ['Fueling', 'Cross-border staging', 'Minor repairs', 'Warehousing'], chargingPorts: 2 },
  { id: 'hub-jim', code: 'JIM-09', name: 'Jimma Regional Depot', city: 'Jimma', state: 'Oromia', category: 'Regional Depot', region: 'West', parking: 55, docks: 16, manager: 'Chaltu Bekele', phone: '+251 47 111 2276', hours: '06:00 – 21:00', services: ['Coffee consolidation', 'Fueling', 'Warehousing'], chargingPorts: 2 },
  { id: 'hub-bhd', code: 'BHD-10', name: 'Bahir Dar Regional Depot', city: 'Bahir Dar', state: 'Amhara', category: 'Regional Depot', region: 'North', parking: 60, docks: 18, manager: 'Yohannes Abate', phone: '+251 58 220 4519', hours: '05:30 – 22:00', services: ['Fueling', 'EV charging', 'Warehousing', 'Minor repairs'], chargingPorts: 4 },
  { id: 'hub-mek', code: 'MEK-11', name: 'Mekelle Regional Depot', city: 'Mekelle', state: 'Tigray', category: 'Regional Depot', region: 'North', parking: 50, docks: 14, manager: 'Kidist Berhe', phone: '+251 34 441 0873', hours: '06:00 – 21:00', services: ['Fueling', 'Warehousing', 'Driver rest area'], chargingPorts: 0 },
  { id: 'hub-gon', code: 'GON-12', name: 'Gondar Vehicle Parking Facility', city: 'Gondar', state: 'Amhara', category: 'Vehicle Parking Facility', region: 'North', parking: 45, docks: 4, manager: 'Mulugeta Assefa', phone: '+251 58 111 8801', hours: '24 hours', services: ['Secure parking', 'Fueling', 'Driver rest area'], chargingPorts: 0 },
];

export function buildHubs(): HubNode[] {
  return HUB_SEEDS.map((h) => {
    const base = CITY_COORDS[h.city];
    const lat = base.lat + (h.jitter?.[0] ?? 0);
    const lng = base.lng + (h.jitter?.[1] ?? 0);
    const { x, y } = projectToMap(lat, lng);
    return {
      id: h.id,
      code: h.code,
      name: h.name,
      city: h.city,
      state: h.state,
      category: h.category,
      region: h.region,
      x,
      y,
      lat,
      lng,
      dockDoors: h.docks,
      activeDocks: 0,
      throughputTons: 0,
      turnaroundMinutes: 0,
      utilizationPct: 0,
      manager: h.manager,
      parkingCapacity: h.parking,
      contactPhone: h.phone,
      operatingHours: h.hours,
      services: h.services,
      chargingPorts: h.chargingPorts,
    };
  });
}

/* ------------------------------------------------------------------ */
/* Vehicles                                                            */
/* ------------------------------------------------------------------ */

type Fuel = FleetVehicle['fuelType'];

interface ModelSpec {
  prefix: string;
  make: string;
  model: string;
  category: VehicleCategory;
  type: VehicleType;
  fuel: Fuel;
  trans: string;
  mpg: number; // canonical fuel economy (mpg or mpge)
  capacityKg: number;
  count: number;
}

const MODEL_SPECS: ModelSpec[] = [
  { prefix: 'TRK', make: 'Volvo', model: 'FH 460 6x4 Tractor', category: 'Heavy-duty trucks', type: 'Class 8 Tractor', fuel: 'Diesel', trans: '12-Speed I-Shift', mpg: 7.4, capacityKg: 32000, count: 3 },
  { prefix: 'TRK', make: 'Mercedes-Benz', model: 'Actros 2645 Tractor', category: 'Heavy-duty trucks', type: 'Class 8 Tractor', fuel: 'Diesel', trans: '12-Speed PowerShift', mpg: 7.2, capacityKg: 32000, count: 2 },
  { prefix: 'TRK', make: 'Sinotruk', model: 'HOWO A7 6x4 Tipper', category: 'Heavy-duty trucks', type: 'Class 8 Tractor', fuel: 'Diesel', trans: '10-Speed Manual', mpg: 6.6, capacityKg: 30000, count: 3 },
  { prefix: 'TRK', make: 'Shacman', model: 'X3000 6x4 Tractor', category: 'Heavy-duty trucks', type: 'Class 8 Tractor', fuel: 'Diesel', trans: '12-Speed Manual', mpg: 6.8, capacityKg: 31000, count: 2 },
  { prefix: 'CGO', make: 'Isuzu', model: 'FVR 34 Cargo Truck', category: 'Cargo trucks', type: 'Flatbed Carrier', fuel: 'Diesel', trans: '6-Speed Manual', mpg: 9.4, capacityKg: 12000, count: 3 },
  { prefix: 'CGO', make: 'Hino', model: '500 FG Cargo Truck', category: 'Cargo trucks', type: 'Flatbed Carrier', fuel: 'Diesel', trans: '6-Speed Manual', mpg: 9.0, capacityKg: 10000, count: 2 },
  { prefix: 'CGO', make: 'FAW', model: 'J6 Cargo Truck', category: 'Cargo trucks', type: 'Flatbed Carrier', fuel: 'Diesel', trans: '8-Speed Manual', mpg: 8.4, capacityKg: 14000, count: 1 },
  { prefix: 'LPG', make: 'Tata', model: 'Prima LPT LPG Cargo', category: 'Cargo trucks', type: 'Flatbed Carrier', fuel: 'LPG', trans: '6-Speed Manual', mpg: 8.1, capacityKg: 9000, count: 1 },
  { prefix: 'CNG', make: 'Tata', model: 'Prima 4028 CNG', category: 'Cargo trucks', type: 'Class 8 Tractor', fuel: 'CNG', trans: '9-Speed Manual', mpg: 7.0, capacityKg: 28000, count: 1 },
  { prefix: 'RFR', make: 'Isuzu', model: 'FRR 90 Refrigerated Truck', category: 'Refrigerated trucks', type: 'Refrigerated Van', fuel: 'Diesel', trans: '6-Speed Manual', mpg: 8.6, capacityKg: 7000, count: 3 },
  { prefix: 'RFR', make: 'Hino', model: '300 Reefer Box', category: 'Refrigerated trucks', type: 'Refrigerated Van', fuel: 'Diesel', trans: '5-Speed Manual', mpg: 10.2, capacityKg: 3500, count: 2 },
  { prefix: 'VAN', make: 'Toyota', model: 'Hiace Panel Van', category: 'Delivery vans', type: 'Refrigerated Van', fuel: 'Diesel', trans: '6-Speed Manual', mpg: 22.0, capacityKg: 1200, count: 2 },
  { prefix: 'VAN', make: 'Foton', model: 'View CS2 Delivery Van', category: 'Delivery vans', type: 'Refrigerated Van', fuel: 'Diesel', trans: '5-Speed Manual', mpg: 20.5, capacityKg: 1500, count: 1 },
  { prefix: 'EV', make: 'BYD', model: 'T3 Electric Cargo Van', category: 'Delivery vans', type: 'Electric Box', fuel: 'Electric', trans: 'Single-speed Direct Drive', mpg: 98, capacityKg: 1000, count: 3 },
  { prefix: 'EV', make: 'Tata', model: 'Ace EV Mini Truck', category: 'Delivery vans', type: 'Electric Box', fuel: 'Electric', trans: 'Single-speed Direct Drive', mpg: 110, capacityKg: 700, count: 2 },
  { prefix: 'PKP', make: 'Toyota', model: 'Hilux Double Cab 4x4', category: 'Pickup trucks', type: 'Flatbed Carrier', fuel: 'Diesel', trans: '6-Speed Automatic', mpg: 26.0, capacityKg: 1000, count: 3 },
  { prefix: 'PKP', make: 'Isuzu', model: 'D-Max Double Cab', category: 'Pickup trucks', type: 'Flatbed Carrier', fuel: 'Diesel', trans: '6-Speed Manual', mpg: 27.0, capacityKg: 1100, count: 2 },
  { prefix: 'SUV', make: 'Toyota', model: 'Land Cruiser Prado', category: 'SUVs', type: 'Class 8 Tractor', fuel: 'Diesel', trans: '6-Speed Automatic', mpg: 24.0, capacityKg: 450, count: 2 },
  { prefix: 'SUV', make: 'Toyota', model: 'RAV4 Hybrid', category: 'SUVs', type: 'Class 8 Tractor', fuel: 'Hybrid', trans: 'eCVT', mpg: 38.0, capacityKg: 400, count: 2 },
  { prefix: 'EV', make: 'BYD', model: 'Tang EV Electric SUV', category: 'SUVs', type: 'Electric Box', fuel: 'Electric', trans: 'Single-speed Direct Drive', mpg: 85, capacityKg: 450, count: 1 },
  { prefix: 'SDN', make: 'Toyota', model: 'Corolla Sedan', category: 'Sedans', type: 'Electric Box', fuel: 'Petrol', trans: 'CVT', mpg: 34.0, capacityKg: 350, count: 2 },
  { prefix: 'SDN', make: 'Toyota', model: 'Corolla Cross Hybrid', category: 'Sedans', type: 'Electric Box', fuel: 'Hybrid', trans: 'eCVT', mpg: 45.0, capacityKg: 350, count: 1 },
  { prefix: 'EV', make: 'BYD', model: 'Seal Electric Sedan', category: 'Sedans', type: 'Electric Box', fuel: 'Electric', trans: 'Single-speed Direct Drive', mpg: 115, capacityKg: 350, count: 1 },
  { prefix: 'BUS', make: 'Toyota', model: 'Coaster 30-Seat', category: 'Buses', type: 'Class 8 Tractor', fuel: 'Diesel', trans: '5-Speed Manual', mpg: 14.0, capacityKg: 0, count: 2 },
  { prefix: 'EV', make: 'Yutong', model: 'E12 Electric Bus', category: 'Buses', type: 'Electric Box', fuel: 'Electric', trans: 'Single-speed Direct Drive', mpg: 40, capacityKg: 0, count: 1 },
  { prefix: 'TNK', make: 'Isuzu', model: 'FVZ Fuel Tanker 20kL', category: 'Tanker trucks', type: 'Class 8 Tractor', fuel: 'Diesel', trans: '6-Speed Manual', mpg: 6.9, capacityKg: 16000, count: 2 },
  { prefix: 'TNK', make: 'Mercedes-Benz', model: 'Actros Bulk Liquid Tanker', category: 'Tanker trucks', type: 'Class 8 Tractor', fuel: 'Diesel', trans: '12-Speed PowerShift', mpg: 6.7, capacityKg: 26000, count: 2 },
];

const PLATE_BY_HUB: Record<string, string> = {
  'AAA-01': 'AA', 'AAK-02': 'AA', 'ADM-03': 'OR', 'BSH-04': 'OR', 'MDJ-05': 'OR', 'HAW-06': 'SD',
  'SHA-07': 'OR', 'DIR-08': 'DD', 'JIM-09': 'OR', 'BHD-10': 'AM', 'MEK-11': 'TG', 'GON-12': 'AM',
};

const HEALTHY: VehicleConditionMap = {
  engine: 'Healthy', tires: 'Healthy', brakes: 'Healthy', battery: 'Healthy',
  transmission: 'Healthy', cooling: 'Healthy', suspension: 'Healthy',
};

export const FREIGHT_CATEGORIES: VehicleCategory[] = [
  'Heavy-duty trucks', 'Cargo trucks', 'Refrigerated trucks', 'Delivery vans',
  'Pickup trucks', 'Tanker trucks',
];

export interface BuiltFleet {
  vehicles: FleetVehicle[];
}

export function buildVehicles(rng: Rng, now: Date, hubs: HubNode[]): BuiltFleet {
  const vehicles: FleetVehicle[] = [];
  const usedIds = new Set<string>();
  const homeWeights: string[] = [
    'AAA-01', 'AAA-01', 'AAA-01', 'AAK-02', 'AAK-02', 'ADM-03', 'ADM-03', 'MDJ-05', 'MDJ-05',
    'HAW-06', 'HAW-06', 'DIR-08', 'DIR-08', 'JIM-09', 'BHD-10', 'BHD-10', 'MEK-11', 'GON-12',
    'BSH-04', 'SHA-07',
  ];

  let seq = 0;
  for (const spec of MODEL_SPECS) {
    for (let i = 0; i < spec.count; i++) {
      seq += 1;
      let num = rng.int(101, 899);
      while (usedIds.has(`${spec.prefix}-${num}`)) num = rng.int(101, 899);
      const id = `${spec.prefix}-${num}`;
      usedIds.add(id);

      const homeHubCode = rng.pick(homeWeights);
      const year = rng.pick([2021, 2022, 2023, 2023, 2024, 2024, 2025]);
      const ageYears = Math.max(1, 2026 - year);
      const isHeavy = spec.category === 'Heavy-duty trucks' || spec.category === 'Tanker trucks';
      const annualKm = isHeavy ? rng.int(70000, 110000) : spec.category === 'Sedans' ? rng.int(18000, 30000) : rng.int(35000, 70000);
      const odometerKm = Math.round(annualKm * (ageYears - 0.3 + rng.float(0, 0.6, 2)));
      const isEv = spec.fuel === 'Electric';
      const regCode = PLATE_BY_HUB[homeHubCode] ?? 'AA';
      const plateClass = spec.category === 'Sedans' || spec.category === 'SUVs' ? 3 : 2;
      const registrationNumber = `${regCode}-${plateClass}-${rng.int(10000, 99999)}`;
      const vin = `${rng.pick(['JTE', 'WDB', 'LZZ', 'YV2', 'MHF', 'LGX'])}${rng.int(100000, 999999)}${rng.pick(['A', 'B', 'C', 'D'])}${rng.int(1000000, 9999999)}`.slice(0, 17).padEnd(17, '0');
      const nextServiceKm = rng.int(600, 9200);

      vehicles.push({
        id,
        registrationNumber,
        vin,
        manufacturer: spec.make,
        makeModel: spec.model,
        year,
        category: spec.category,
        vehicleType: spec.type,
        fuelType: spec.fuel,
        transmission: spec.trans,
        status: 'Available',
        homeHubCode,
        currentRouteId: null,
        driverName: null,
        driverId: null,
        odometerMiles: kmToMiles(odometerKm),
        lastMaintenanceDate: isoDate(daysAgo(now, rng.int(8, 75))),
        fuelOrBatteryPct: rng.int(38, 96),
        avgMpgOrMpge: Number((spec.mpg * rng.float(0.94, 1.06, 2)).toFixed(1)),
        idleTimePct: rng.float(3, 14, 1),
        utilizationPct: rng.int(38, 78),
        harshEvents30d: rng.chance(0.55) ? 0 : rng.int(1, 5),
        nextServiceMiles: kmToMiles(nextServiceKm),
        conditions: { ...HEALTHY, battery: isEv ? 'Healthy' : 'Healthy' },
        assignedDriversHistory: [],
        deliveryHistory: [],
        insuranceExpiry: isoDate(daysAgo(now, -rng.int(-20, 320))),
        registrationExpiry: isoDate(daysAgo(now, -rng.int(-10, 340))),
        capacityKg: spec.capacityKg,
      });
    }
  }

  // Sprinkle minor condition issues so Fleet Health has a realistic spread.
  const keys: Array<keyof VehicleConditionMap> = ['engine', 'tires', 'brakes', 'battery', 'transmission', 'cooling', 'suspension'];
  for (const v of rng.shuffle(vehicles).slice(0, 16)) {
    const k = rng.pick(keys);
    v.conditions[k] = 'Needs attention';
    if (rng.chance(0.4)) v.conditions[rng.pick(keys)] = 'Needs attention';
  }

  // Acquisition and inspection records (illustrative).
  const PRICE_ETB: Record<string, number> = {
    'Heavy-duty trucks': 9_500_000, 'Cargo trucks': 4_200_000, 'Refrigerated trucks': 5_500_000, 'Delivery vans': 3_000_000,
    'Pickup trucks': 3_500_000, SUVs: 5_000_000, Sedans: 2_400_000, Buses: 7_000_000, 'Tanker trucks': 8_000_000,
  };
  const INSPECTORS = ['Eyob Tadesse', 'Selamawit Girma', 'Abdi Warsame', 'Tigist Haile'];
  vehicles.forEach((v, i) => {
    const bought = new Date(Math.min(now.getTime() - 40 * 86_400_000, new Date(v.year, rng.int(0, 11), rng.int(1, 27)).getTime()));
    v.purchaseDate = isoDate(bought);
    v.purchasePriceUsd = etbToUsd(Math.round(PRICE_ETB[v.category] * (v.fuelType === 'Electric' ? 1.25 : 1) * rng.float(0.9, 1.12, 2) / 1000) * 1000);
    v.engineNumber = v.fuelType === 'Electric' ? undefined : `ENG-${String(100000 + i * 137 + rng.int(0, 99)).slice(-6)}`;
    v.lifecycle = 'Active';
    v.inspections = Array.from({ length: rng.int(1, 2) }, (_, k) => ({
      id: `INS-${v.id}-${k + 1}`,
      date: isoDate(daysAgo(now, 40 + k * 170 + rng.int(0, 60))),
      inspector: rng.pick(INSPECTORS),
      result: rng.chance(0.85) ? 'Passed' : 'Passed with notes',
      odometerKm: Math.max(0, Math.round(v.odometerMiles * 1.609344 - (k + 1) * rng.int(4000, 9000))),
      notes: k === 0 ? 'Routine annual inspection (illustrative record).' : undefined,
    })) as FleetVehicle['inspections'];
  });

  // Keep hub code references valid.
  const codes = new Set(hubs.map((h) => h.code));
  for (const v of vehicles) if (!codes.has(v.homeHubCode)) v.homeHubCode = 'AAA-01';
  void seq;
  return { vehicles };
}

/* ------------------------------------------------------------------ */
/* Drivers                                                             */
/* ------------------------------------------------------------------ */

const FIRST_NAMES = ['Abebe', 'Dawit', 'Getachew', 'Henok', 'Kebede', 'Lemma', 'Mulugeta', 'Natnael', 'Samson', 'Tesfaye', 'Yonas', 'Biruk', 'Fikadu', 'Girma', 'Habtamu', 'Teshome', 'Tigist', 'Meron', 'Selam', 'Hanna', 'Almaz', 'Rahel', 'Ayele', 'Bereket', 'Eyob', 'Mekonnen', 'Solomon', 'Zerihun', 'Tadesse', 'Wondimu', 'Nebiyu', 'Surafel', 'Kalkidan', 'Betelhem', 'Ermias', 'Fitsum'];
const FATHER_NAMES = ['Bekele', 'Tadesse', 'Alemu', 'Gebre', 'Haile', 'Wolde', 'Assefa', 'Mengistu', 'Kebede', 'Abate', 'Desta', 'Negash', 'Tilahun', 'Worku', 'Lemma', 'Mamo', 'Getahun', 'Berhanu', 'Yimer', 'Shiferaw', 'Teklu', 'Fantahun', 'Demissie', 'Gizaw', 'Ayana'];

const LICENSE_GRADES = ['Grade 5 – Heavy Truck', 'Grade 4 – Medium Truck', 'Grade 3 – Light Vehicle', 'Public 1 – Bus'];
const ENDORSEMENTS = ['Hazmat · Tanker', 'Cold-chain handling', 'Long-haul 12h+', 'Defensive driving', 'First aid certified', 'Heavy equipment', 'Container handling', 'Passenger transport'];

export function buildDrivers(rng: Rng, now: Date, vehicles: FleetVehicle[]): FleetDriver[] {
  const names = new Set<string>();
  const drivers: FleetDriver[] = [];
  const total = 36;
  for (let i = 0; i < total; i++) {
    let name = '';
    do {
      name = `${rng.pick(FIRST_NAMES)} ${rng.pick(FATHER_NAMES)}`;
    } while (names.has(name));
    names.add(name);
    const home = rng.pick(['AAA-01', 'AAK-02', 'ADM-03', 'MDJ-05', 'HAW-06', 'DIR-08', 'JIM-09', 'BHD-10', 'MEK-11', 'AAA-01', 'ADM-03', 'GON-12']);
    drivers.push({
      id: `DRV-${101 + i}`,
      name,
      licenseClass: rng.pick(LICENSE_GRADES),
      homeHubCode: home,
      status: 'Available',
      assignedVehicleId: null,
      activeRouteId: null,
      hosRemainingHours: rng.float(4, 11, 1),
      safetyScore: rng.int(82, 99),
      onTimePct: rng.float(88, 99, 1),
      milesDriven30d: rng.int(1800, 9200),
      phone: `+251 9${rng.int(10, 29)} ${rng.int(100, 999)} ${rng.int(100, 999)}`,
      endorsements: rng.pick(ENDORSEMENTS),
      licenseNumber: `ETH-DL-${rng.int(100000, 999999)}`,
      licenseExpiry: isoDate(daysAgo(now, -rng.int(-12, 700))),
      hireDate: isoDate(daysAgo(now, rng.int(200, 2600))),
      completedTrips: rng.int(60, 640),
      completedDeliveries: rng.int(120, 1400),
    });
  }
  void vehicles;
  return drivers;
}

export function assignDriversToVehicles(
  drivers: FleetDriver[],
  vehicles: FleetVehicle[],
  rng: Rng
) {
  const freight = vehicles.filter((v) => FREIGHT_CATEGORIES.includes(v.category));
  const others = vehicles.filter((v) => !FREIGHT_CATEGORIES.includes(v.category));
  const pairing = [...freight, ...others];
  drivers.forEach((d, i) => {
    const v = pairing[i];
    if (!v) return;
    d.assignedVehicleId = v.id;
    v.driverName = d.name;
    v.driverId = d.id;
    v.assignedDriversHistory = [d.name];
    if (rng.chance(0.4)) {
      const other = drivers[(i + 7) % drivers.length];
      if (other && other.name !== d.name) v.assignedDriversHistory.push(other.name);
    }
  });
}
