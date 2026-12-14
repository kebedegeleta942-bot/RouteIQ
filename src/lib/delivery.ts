import type { AgreementStatus, Customer, CustomerDelivery, CustomerFeedback, DeliveryEvent, DeliveryMessage, DeliveryStatus, ServiceAgreement } from '../types/routeiq';

export const DELIVERY_STATUSES: DeliveryStatus[] = ['Pending', 'Assigned', 'Picked Up', 'In Transit', 'Out for Delivery', 'Delivered', 'Delayed', 'At Risk', 'Failed', 'Returned', 'Cancelled'];

/** Manual lifecycle steps. Delivered always goes through proof of delivery; Failed asks for a reason. */
export const NEXT_DELIVERY: Record<DeliveryStatus, DeliveryStatus[]> = {
  Pending: ['Cancelled'],
  Assigned: ['Picked Up'],
  'Picked Up': ['In Transit', 'Failed'],
  'In Transit': ['Out for Delivery', 'Delayed', 'Delivered', 'Failed'],
  'Out for Delivery': ['Delayed', 'Delivered', 'Failed'],
  Delayed: ['In Transit', 'Out for Delivery', 'Delivered', 'Failed'],
  'At Risk': ['In Transit', 'Out for Delivery', 'Delivered', 'Failed'],
  Failed: ['Returned'],
  Returned: [],
  Delivered: [],
  Cancelled: [],
};

export const FAILURE_REASONS = ['Recipient unavailable at delivery address', 'Incorrect or incomplete address', 'Access road closed or site not reachable', 'Delivery refused by recipient', 'Goods damaged in transit', 'Payment or paperwork issue', 'Other'];
export const HANDLING_OPTIONS = ['Fragile', 'Temperature controlled', 'This way up', 'Keep dry', 'Hazardous goods', 'Two-person handling'];

export const STATUS_TONE: Record<DeliveryStatus, string> = {
  Pending: 'bg-slate-500/15 text-slate-600 dark:text-slate-300',
  Assigned: 'bg-blue-500/15 text-blue-600 dark:text-blue-300',
  'Picked Up': 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300',
  'In Transit': 'bg-blue-500/15 text-blue-600 dark:text-blue-300',
  'Out for Delivery': 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300',
  Delivered: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300',
  Delayed: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  'At Risk': 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  Failed: 'bg-rose-500/15 text-rose-600 dark:text-rose-300',
  Returned: 'bg-rose-500/10 text-rose-500',
  Cancelled: 'bg-slate-500/15 text-slate-500',
};

export const isActive = (d: CustomerDelivery) => !['Delivered', 'Failed', 'Returned', 'Cancelled'].includes(d.status);
export const isDelayed = (d: CustomerDelivery) => d.status === 'Delayed' || d.status === 'At Risk';

export function deliveryKpis(ds: CustomerDelivery[]) {
  const c = (...st: DeliveryStatus[]) => ds.filter((d) => st.includes(d.status)).length;
  const delivered = ds.filter((d) => d.status === 'Delivered' && d.onTime !== undefined);
  const onTime = delivered.length ? Math.round((delivered.filter((d) => d.onTime).length / delivered.length) * 100) : 0;
  return { total: ds.length, pending: c('Pending'), assigned: c('Assigned'), pickedUp: c('Picked Up'), inTransit: c('In Transit', 'Out for Delivery'), completed: c('Delivered'), delayed: c('Delayed', 'At Risk'), cancelled: c('Cancelled'), failed: c('Failed', 'Returned'), onTime };
}

/** Timeline events: recorded history, falling back to the dates held on the delivery itself. */
export function timelineOf(d: CustomerDelivery): DeliveryEvent[] {
  if (d.history?.length) return [...d.history].sort((a, b) => a.at.localeCompare(b.at));
  const out: DeliveryEvent[] = [];
  if (d.createdAt) out.push({ at: d.createdAt, status: 'Created' });
  if (d.deliveredAt) out.push({ at: d.deliveredAt, status: d.status === 'Delivered' ? 'Delivered' : d.status });
  return out;
}

export function makeMessage(d: CustomerDelivery, customer: Customer | undefined, subject: string, body: string, channel: 'SMS' | 'Email', at: string, index: number): DeliveryMessage {
  const to = channel === 'SMS' ? (d.recipientPhone ?? customer?.phone ?? d.contactPhone ?? '') : (customer?.email ?? '');
  return { id: `MSG-${d.id}-${Date.parse(at).toString(36)}-${index}`, at, channel, to, subject, body, simulated: true };
}

export const STATUS_MESSAGE: Partial<Record<DeliveryStatus, [string, string]>> = {
  Assigned: ['Delivery scheduled', 'Your delivery {t} has been assigned to a vehicle and driver.'],
  'Picked Up': ['Picked up', 'Your delivery {t} has been picked up.'],
  'In Transit': ['On the way', 'Your delivery {t} is in transit.'],
  'Out for Delivery': ['Out for delivery', 'Your delivery {t} is out for delivery and will arrive soon.'],
  Delayed: ['Delivery delayed', 'Your delivery {t} is delayed. We will keep you updated.'],
  Delivered: ['Delivered', 'Your delivery {t} was delivered.'],
  Failed: ['Delivery attempt failed', 'We could not complete delivery {t}.'],
  Returned: ['Returned to origin', 'Your delivery {t} is being returned to the sender.'],
  Cancelled: ['Delivery cancelled', 'Your delivery {t} was cancelled.'],
};

export function agreementStatusOf(a: ServiceAgreement, now = Date.now()): AgreementStatus {
  if (a.status === 'Terminated' || a.status === 'Pending') return a.status;
  return new Date(a.endDate + 'T23:59:59').getTime() < now ? 'Expired' : 'Active';
}
export const AGREEMENT_TONE: Record<AgreementStatus, string> = {
  Pending: 'bg-blue-500/15 text-blue-600 dark:text-blue-300', Active: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300',
  Expired: 'bg-amber-500/15 text-amber-700 dark:text-amber-300', Terminated: 'bg-rose-500/15 text-rose-600 dark:text-rose-300',
};
export const CUSTOMER_TONE: Record<Customer['status'], string> = {
  Active: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300', Inactive: 'bg-slate-500/15 text-slate-500', Suspended: 'bg-rose-500/15 text-rose-600 dark:text-rose-300',
};
export const FEEDBACK_TONE: Record<CustomerFeedback['resolution'], string> = {
  Open: 'bg-rose-500/15 text-rose-600 dark:text-rose-300', Acknowledged: 'bg-amber-500/15 text-amber-700 dark:text-amber-300', Resolved: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300',
};

export function customerStats(c: Customer, deliveries: CustomerDelivery[], feedback: CustomerFeedback[]) {
  const mine = deliveries.filter((d) => d.customerId === c.id);
  const ratings = feedback.filter((f) => f.customerId === c.id);
  return {
    deliveries: mine, active: mine.filter(isActive), completed: mine.filter((d) => d.status === 'Delivered'), failed: mine.filter((d) => d.status === 'Failed' || d.status === 'Returned'),
    avgRating: ratings.length ? ratings.reduce((s, f) => s + f.rating, 0) / ratings.length : null, ratings,
  };
}
