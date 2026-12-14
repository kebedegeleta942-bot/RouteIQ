import type { Customer, CustomerFeedback, CustomerDelivery, DeliveryEvent, DeliveryMessage, HubNode, ProofOfDelivery, ServiceAgreement, AgreementStatus } from '../../types/routeiq';
import { createRng, daysAgo, isoDate } from './helpers';

type Meta = Pick<Customer, 'name' | 'type' | 'city'> & { contact: string };
const META: Meta[] = [
  { name: 'Sheba Dairy PLC', type: 'Manufacturer', city: 'Addis Ababa', contact: 'Meron Tadesse' },
  { name: 'Abay Beverages S.C.', type: 'Manufacturer', city: 'Bahir Dar', contact: 'Yonas Bekele' },
  { name: 'Selam Pharma Distribution', type: 'Business', city: 'Addis Ababa', contact: 'Hiwot Girma' },
  { name: 'Lucy Foods PLC', type: 'Manufacturer', city: 'Adama', contact: 'Dagim Alemu' },
  { name: 'Gojjam Agro Industries', type: 'Manufacturer', city: 'Debre Markos', contact: 'Tsegaye Worku' },
  { name: 'Hawassa Apparel Park Tenants', type: 'Business', city: 'Hawassa', contact: 'Rahel Mengistu' },
  { name: 'Meskel Construction Supplies', type: 'Business', city: 'Addis Ababa', contact: 'Fikru Desta' },
  { name: 'Zebra Retail Group', type: 'Retailer', city: 'Addis Ababa', contact: 'Saron Habte' },
  { name: 'Entoto Cement Works', type: 'Manufacturer', city: 'Addis Ababa', contact: 'Kidus Assefa' },
  { name: 'Jimma Highland Coffee Union', type: 'Business', city: 'Jimma', contact: 'Bezawit Lemma' },
  { name: 'Awash Valley Sugar Traders', type: 'Business', city: 'Adama', contact: 'Nahom Tilahun' },
  { name: 'Merkato Wholesale Traders', type: 'Retailer', city: 'Addis Ababa', contact: 'Abebe Kassa' },
  { name: 'Rift Valley Flour Mills', type: 'Manufacturer', city: 'Adama', contact: 'Selamawit Eyob' },
  { name: 'Tana Textile Co.', type: 'Manufacturer', city: 'Bahir Dar', contact: 'Mulugeta Fenta' },
  { name: 'Blue Nile Hardware PLC', type: 'Retailer', city: 'Gondar', contact: 'Eden Wondimu' },
  { name: 'Harar Hills Trading', type: 'Business', city: 'Dire Dawa', contact: 'Ibrahim Abdi' },
  { name: 'Lalibela Tourism Supplies', type: 'Business', city: 'Mekelle', contact: 'Tigist Haile' },
  { name: 'Dallol Salt Traders', type: 'Business', city: 'Mekelle', contact: 'Gebre Mehari' },
  { name: 'Axum Electronics', type: 'Retailer', city: 'Mekelle', contact: 'Hagos Berhe' },
  { name: 'Unity Medical Supplies', type: 'Business', city: 'Addis Ababa', contact: 'Liya Solomon' },
  { name: 'Adama City Water Utility', type: 'Government', city: 'Adama', contact: 'Getachew Negash' },
  { name: 'Wondimu Household Goods', type: 'Individual', city: 'Hawassa', contact: 'Wondimu Tadesse' },
];

const slug = (n: string) => n.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 14);

export function buildCustomers(now: Date): Customer[] {
  const rng = createRng(50511);
  return META.map((m, i) => {
    const status: Customer['status'] = i === 17 ? 'Inactive' : i === 20 ? 'Active' : i === 21 ? 'Suspended' : 'Active';
    return {
      id: `CUS-${1001 + i}`, name: m.name, type: m.type, contactPerson: m.contact,
      phone: `+251 9${rng.int(11, 99)} ${rng.int(100, 999)} ${rng.int(100, 999)}`,
      email: `${m.contact.split(' ')[0].toLowerCase()}@${slug(m.name)}.example`,
      address: `${rng.pick(['Industrial Zone', 'Main Road', 'Market Area', 'Commercial District'])}, ${m.city}`,
      city: m.city, status, registeredAt: isoDate(daysAgo(now, rng.int(120, 900))),
      notes: status === 'Suspended' ? 'Account on hold pending payment review (demo).' : status === 'Inactive' ? 'No orders in the last 6 months (demo).' : undefined, isDemo: true,
    };
  });
}

const SERVICE_TYPES = ['Regular freight', 'Cold-chain delivery', 'Distribution contract', 'Bulk materials haulage'];
export function buildAgreements(customers: Customer[], now: Date): ServiceAgreement[] {
  const rng = createRng(50512);
  const out: ServiceAgreement[] = [];
  customers.forEach((c, i) => {
    if (c.type === 'Individual' || i % 3 === 2) return;
    const startAgo = rng.int(30, 500);
    const length = rng.pick([180, 365, 365, 730]);
    const start = daysAgo(now, startAgo);
    const end = new Date(start.getTime() + length * 86400000);
    const status: AgreementStatus = end.getTime() < now.getTime() ? 'Expired' : i === 9 ? 'Terminated' : 'Active';
    out.push({
      id: `AGR-${out.length + 1}`, reference: `SA-${new Date(start).getFullYear()}-${String(out.length + 1).padStart(3, '0')}`, customerId: c.id, serviceType: rng.pick(SERVICE_TYPES),
      startDate: isoDate(start), endDate: isoDate(end), valueUsd: rng.int(8, 120) * 1000,
      conditions: 'Deliveries within the agreed corridor windows; 48-hour notice for rescheduling; damage claims within 7 days (demo terms).', status, documents: [], isDemo: true,
    });
  });
  return out;
}

const COMMENTS: Record<number, string[]> = {
  5: ['Delivered early and the goods arrived in perfect condition.', 'Driver was professional and kept us informed.'],
  4: ['Good service overall, small delay at the gate.', 'On time. Paperwork took a while.'],
  3: ['Arrived later than the agreed window.', 'Goods fine but we were not told about the delay.'],
  2: ['Two attempts needed before the delivery was completed.', 'Packaging was scuffed on arrival.'],
};
export function buildCustomerFeedback(deliveries: CustomerDelivery[], customers: Customer[], now: Date): CustomerFeedback[] {
  const rng = createRng(50513);
  const out: CustomerFeedback[] = [];
  deliveries.filter((d) => d.status === 'Delivered').slice(0, 60).forEach((d, i) => {
    if (i % 2) return;
    const c = customers.find((x) => x.name === d.customerName);
    if (!c) return;
    const low = d.onTime === false || out.length % 6 === 2;
    const rating = low ? rng.pick([2, 3, 3]) : rng.pick([4, 5, 5, 5]);
    const at = d.deliveredAt ?? daysAgo(now, rng.int(1, 30)).toISOString();
    const resolution: CustomerFeedback['resolution'] = rating <= 3 ? rng.pick(['Open', 'Acknowledged', 'Resolved'] as const) : 'Resolved';
    out.push({ id: `CFB-${out.length + 1}`, customerId: c.id, deliveryId: d.id, rating, comment: rng.pick(COMMENTS[rating]), at, resolution, resolutionNote: resolution === 'Resolved' && rating <= 3 ? 'Account manager called the customer and agreed corrective steps (demo).' : undefined, isDemo: true });
  });
  return out;
}

export const signatureSvg = (name: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="80" viewBox="0 0 240 80"><path d="M12 55 C30 10 45 70 62 35 S90 20 100 50 S130 65 150 30 S190 40 228 28" fill="none" stroke="#1e3a8a" stroke-width="2.5" stroke-linecap="round"/><title>${name.replace(/[<>&]/g, '')}</title></svg>`)}`;

const ev = (at: Date | string, status: DeliveryEvent['status'], note?: string): DeliveryEvent => ({ at: typeof at === 'string' ? at : at.toISOString(), status, note });

/** Adds customer links, package details, lifecycle history, simulated messages, attempts and demo proof of delivery. */
export function enrichDeliveries(deliveries: CustomerDelivery[], customers: Customer[], hubs: HubNode[], now: Date): CustomerDelivery[] {
  const rng = createRng(50514);
  const hubById = new Map(hubs.map((h) => [h.id, h]));
  return deliveries.map((d) => {
    const c = customers.find((x) => x.name === d.customerName);
    const o = d.originHubId ? hubById.get(d.originHubId) : undefined;
    const t = d.destinationHubId ? hubById.get(d.destinationHubId) : undefined;
    const created = d.createdAt ? new Date(d.createdAt) : daysAgo(now, 2);
    const delivered = d.deliveredAt ? new Date(d.deliveredAt) : undefined;
    const history: DeliveryEvent[] = [ev(created, 'Created', 'Delivery request recorded')];
    const order: Array<[DeliveryStatus, number]> = [['Assigned', 1], ['Picked Up', 3], ['In Transit', 4]];
    type DeliveryStatus = CustomerDelivery['status'];
    const reach: DeliveryStatus[] = ['Pending', 'Assigned', 'Picked Up', 'In Transit', 'Out for Delivery', 'Delivered', 'Delayed', 'At Risk', 'Failed', 'Returned', 'Cancelled'];
    const idx = reach.indexOf(d.status);
    if (d.status === 'Cancelled') history.push(ev(new Date(created.getTime() + 3600000 * 5), 'Cancelled', 'Cancelled before assignment (demo)'));
    else if (d.status !== 'Pending') {
      order.forEach(([st, h]) => { if (idx >= reach.indexOf(st) || ['Delayed', 'At Risk', 'Failed', 'Returned'].includes(d.status)) history.push(ev(new Date(created.getTime() + 3600000 * h), st)); });
      if (d.status === 'Delivered' && delivered) history.push(ev(delivered, 'Delivered'));
      if (['Delayed', 'At Risk'].includes(d.status)) history.push(ev(new Date(now.getTime() - 3600000 * 2), d.status, 'Delay reported on the corridor (simulated)'));
      if (['Failed', 'Returned'].includes(d.status)) history.push(ev(delivered ?? new Date(created.getTime() + 3600000 * 9), 'Failed', d.failureReason));
      if (d.status === 'Returned') history.push(ev(new Date((delivered ?? created).getTime() + 3600000 * 20), 'Returned', 'Returned to origin hub'));
    }
    const attempts = ['Failed', 'Returned'].includes(d.status) ? [{ at: (delivered ?? created).toISOString(), outcome: 'Failed' as const, reason: d.failureReason ?? 'Recipient unavailable' }] : undefined;
    const messages: DeliveryMessage[] = [];
    const msg = (at: Date, subject: string, body: string) => messages.push({ id: `MSG-${d.id}-${messages.length + 1}`, at: at.toISOString(), channel: rng.chance(0.6) ? 'SMS' : 'Email', to: c?.phone ?? d.contactPhone ?? '', subject, body, simulated: true });
    if (d.status !== 'Pending') msg(new Date(created.getTime() + 3600000), 'Delivery scheduled', `Your delivery ${d.trackingNumber} has been scheduled.`);
    if (d.status === 'Delivered' && delivered) msg(delivered, 'Delivered', `Your delivery ${d.trackingNumber} was delivered.`);
    if (attempts) msg(new Date(attempts[0].at), 'Delivery attempt failed', `We could not complete delivery ${d.trackingNumber}: ${attempts[0].reason}.`);
    const recipient = rng.pick(['Store manager', 'Warehouse lead', 'Receiving clerk', 'Site foreman']);
    const pod: ProofOfDelivery | undefined = d.status === 'Delivered' && delivered && rng.chance(0.7)
      ? { recipientName: `${c?.contactPerson ?? 'Recipient'} (${recipient})`, deliveredAt: delivered.toISOString(), signatureDataUrl: signatureSvg(c?.contactPerson ?? 'Recipient'), notes: 'Goods received in good condition (demo record).', confirmation: 'Confirmed', isDemo: true } : undefined;
    const [pname] = d.cargoSummary.split(' (');
    return {
      ...d, customerId: c?.id, packageName: pname, pickupAddress: o ? `${o.name}, ${o.city}` : d.originCity, destinationAddress: t ? `${t.name}, ${t.city}` : d.destinationCity,
      recipientName: c?.contactPerson, recipientPhone: c?.phone ?? d.contactPhone, fragile: /glass|electronic|ceramic|pharma|medical/i.test(d.cargoSummary) || undefined,
      handling: d.tempRequirement && !/ambient/i.test(d.tempRequirement) ? ['Temperature controlled'] : undefined, attempts, pod, history, messages,
    };
  });
}
