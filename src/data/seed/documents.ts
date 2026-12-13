import type { ComplianceDocument, DocumentCategory, FleetDriver, FleetVehicle } from '../../types/routeiq';
import { createRng, isoDate, daysAgo } from './helpers';

const AUTH: Partial<Record<DocumentCategory, string>> = {
  'Vehicle registration': 'Ethiopian Federal Transport Authority (illustrative)',
  Insurance: 'Ethiopian Insurance Corporation (illustrative)',
  'Inspection certificate': 'Federal Vehicle Inspection Center (illustrative)',
  'Operational permit': 'Transport Authority — freight permit (illustrative)',
  'Driving license': 'Driver & Vehicle Licensing Authority (illustrative)',
  'Medical fitness': 'Accredited clinic (illustrative)',
  'Training certificate': 'RouteIQ Driver Academy (illustrative)',
};

const doc = (
  id: string, name: string, category: DocumentCategory, now: Date, issueAgo: number, expiryIn: number | null,
  owner: { vehicleId?: string; driverId?: string }, verified: boolean,
): ComplianceDocument => {
  const created = daysAgo(now, issueAgo).toISOString();
  return {
    id, name, category, ...owner,
    issueDate: isoDate(daysAgo(now, issueAgo)),
    expiryDate: expiryIn === null ? undefined : isoDate(daysAgo(now, -expiryIn)),
    issuingAuthority: AUTH[category] ?? 'Issuer (illustrative)',
    verified,
    verifiedBy: verified ? 'Hanna Tesfaye' : undefined,
    verifiedAt: verified ? created : undefined,
    isDemo: true,
    history: [
      { at: created, action: 'Created', by: 'Seed data', note: 'Illustrative demo record' },
      ...(verified ? [{ at: created, action: 'Verified' as const, by: 'Hanna Tesfaye', note: 'Demo verification' }] : []),
    ],
    createdAt: created,
  };
};

const NEEDS_PERMIT = new Set(['Heavy-duty trucks', 'Tanker trucks', 'Cargo trucks', 'Refrigerated trucks', 'Buses']);

/**
 * Seed documents. Expiry dates mirror the vehicle/driver fields so Documents, Vehicles and Drivers agree.
 * A few records are deliberately missing or unverified so compliance screens have real work to show.
 */
export function buildDocuments(vehicles: FleetVehicle[], drivers: FleetDriver[], now: Date): ComplianceDocument[] {
  const rng = createRng(77231);
  const out: ComplianceDocument[] = [];
  const expiryIn = (iso?: string) => (iso ? Math.round((new Date(`${iso}T12:00:00`).getTime() - now.getTime()) / 86_400_000) : null);
  let n = 1;
  const id = () => `DOC-${String(n++).padStart(4, '0')}`;

  vehicles.forEach((v, i) => {
    const owner = { vehicleId: v.id };
    const skipInspection = i % 11 === 5;
    const skipInsurance = i % 17 === 9;
    const pending = (k: number) => i % 13 === k;
    out.push(doc(id(), `Registration — ${v.registrationNumber}`, 'Vehicle registration', now, 330, expiryIn(v.registrationExpiry), owner, !pending(2)));
    if (!skipInsurance) out.push(doc(id(), `Insurance policy — ${v.registrationNumber}`, 'Insurance', now, 200, expiryIn(v.insuranceExpiry), owner, !pending(7)));
    if (!skipInspection) out.push(doc(id(), `Annual inspection — ${v.id}`, 'Inspection certificate', now, rng.int(20, 300), rng.int(-5, 300) < 0 ? 15 : rng.int(25, 330), owner, true));
    if (NEEDS_PERMIT.has(v.category) && i % 4 !== 1) out.push(doc(id(), `Freight operating permit — ${v.id}`, 'Operational permit', now, 150, rng.int(-8, 360), owner, true));
    if (i % 3 === 0) out.push(doc(id(), `Purchase invoice — ${v.id}`, 'Purchase document', now, 700 + rng.int(0, 900), null, owner, true));
  });

  drivers.forEach((d, i) => {
    const owner = { driverId: d.id };
    out.push(doc(id(), `Driving license — ${d.name}`, 'Driving license', now, 900, expiryIn(d.licenseExpiry), owner, i % 14 !== 3));
    if (i % 9 !== 4) out.push(doc(id(), `Medical fitness — ${d.name}`, 'Medical fitness', now, 120, rng.int(-6, 280), owner, true));
    if (i % 2 === 0) out.push(doc(id(), `Defensive driving training — ${d.name}`, 'Training certificate', now, 260, rng.int(10, 600), owner, true));
  });
  return out;
}
