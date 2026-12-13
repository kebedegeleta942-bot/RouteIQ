import type { ComplianceDocument, DocumentCategory, DocumentSettings, DocumentStatus, FleetDriver, FleetVehicle } from '../types/routeiq';

const DAY = 86_400_000;

export const DOCUMENT_CATEGORIES: DocumentCategory[] = [
  'Vehicle registration', 'Insurance', 'Inspection certificate', 'Maintenance certificate', 'Driving license',
  'Medical fitness', 'Training certificate', 'Operational permit', 'Employment document', 'Service agreement', 'Purchase document', 'Other',
];

export const VEHICLE_CATEGORIES_DOCS: DocumentCategory[] = ['Vehicle registration', 'Insurance', 'Inspection certificate', 'Maintenance certificate', 'Operational permit', 'Purchase document', 'Service agreement', 'Other'];
export const DRIVER_CATEGORIES_DOCS: DocumentCategory[] = ['Driving license', 'Medical fitness', 'Training certificate', 'Employment document', 'Other'];

/** Categories that always carry an expiry date. */
export const EXPIRING_CATEGORIES: DocumentCategory[] = ['Vehicle registration', 'Insurance', 'Inspection certificate', 'Driving license', 'Medical fitness', 'Operational permit'];

export const ACCEPTED_MIME = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
export const ACCEPT_ATTR = '.pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp';
/** Uploads are kept in browser storage in this demo, so files stay small. */
export const MAX_FILE_KB = 1500;

export const DEFAULT_DOCUMENT_SETTINGS: DocumentSettings = { reminderDays: 30, includeInAlerts: true };

export function daysUntil(iso: string | undefined, now = Date.now()): number | null {
  if (!iso) return null;
  const t = new Date(iso.length === 10 ? `${iso}T23:59:59` : iso).getTime();
  return Number.isNaN(t) ? null : Math.ceil((t - now) / DAY);
}

export function documentStatus(doc: ComplianceDocument, settings: DocumentSettings, now = Date.now()): DocumentStatus {
  const d = daysUntil(doc.expiryDate, now);
  if (d !== null && d < 0) return 'Expired';
  if (!doc.verified) return 'Pending Verification';
  if (d !== null && d <= settings.reminderDays) return 'Expiring Soon';
  return 'Valid';
}

export const STATUS_TONE: Record<DocumentStatus, string> = {
  Valid: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  'Expiring Soon': 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  Expired: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
  'Pending Verification': 'bg-blue-500/15 text-blue-700 dark:text-blue-300',
};
export const STATUS_COLOR: Record<DocumentStatus, string> = { Valid: '#10B981', 'Expiring Soon': '#F59E0B', Expired: '#EF4444', 'Pending Verification': '#3B82F6' };

/* ---------- required documents ---------- */
const PERMIT_CATEGORIES = new Set(['Heavy-duty trucks', 'Tanker trucks', 'Cargo trucks', 'Refrigerated trucks', 'Buses']);

export function requiredForVehicle(v: FleetVehicle): DocumentCategory[] {
  const base: DocumentCategory[] = ['Vehicle registration', 'Insurance', 'Inspection certificate'];
  return PERMIT_CATEGORIES.has(v.category) ? [...base, 'Operational permit'] : base;
}
export const REQUIRED_FOR_DRIVER: DocumentCategory[] = ['Driving license', 'Medical fitness'];

export type RequirementState = DocumentStatus | 'Missing';

/** Best document for a requirement: prefer the one expiring latest. */
export function bestDocument(docs: ComplianceDocument[], category: DocumentCategory): ComplianceDocument | undefined {
  return docs.filter((d) => d.category === category).sort((a, b) => (b.expiryDate ?? '9999').localeCompare(a.expiryDate ?? '9999'))[0];
}

export interface RequirementRow {
  category: DocumentCategory;
  state: RequirementState;
  doc?: ComplianceDocument;
}

export function vehicleRequirements(v: FleetVehicle, docs: ComplianceDocument[], settings: DocumentSettings, now = Date.now()): RequirementRow[] {
  const mine = docs.filter((d) => d.vehicleId === v.id);
  return requiredForVehicle(v).map((category) => {
    const doc = bestDocument(mine, category);
    return { category, doc, state: doc ? documentStatus(doc, settings, now) : 'Missing' };
  });
}

export function driverRequirements(d: FleetDriver, docs: ComplianceDocument[], settings: DocumentSettings, now = Date.now()): RequirementRow[] {
  const mine = docs.filter((x) => x.driverId === d.id);
  return REQUIRED_FOR_DRIVER.map((category) => {
    const doc = bestDocument(mine, category);
    return { category, doc, state: doc ? documentStatus(doc, settings, now) : 'Missing' };
  });
}

export const isIncomplete = (rows: RequirementRow[]) => rows.some((r) => r.state === 'Missing' || r.state === 'Expired');

export function readFileAsDocument(file: File): Promise<{ ok: true; file: NonNullable<ComplianceDocument['file']> } | { ok: false; error: string }> {
  return new Promise((resolve) => {
    if (!ACCEPTED_MIME.includes(file.type)) return resolve({ ok: false, error: 'Unsupported file. Use PDF, JPG, JPEG, PNG or WebP.' });
    const kb = Math.round(file.size / 1024);
    if (kb > MAX_FILE_KB) return resolve({ ok: false, error: `File is ${kb} KB. The demo accepts up to ${MAX_FILE_KB} KB because files stay in your browser.` });
    const reader = new FileReader();
    reader.onerror = () => resolve({ ok: false, error: 'The file could not be read.' });
    reader.onload = () => resolve({ ok: true, file: { name: file.name, mime: file.type, sizeKb: kb, dataUrl: String(reader.result) } });
    reader.readAsDataURL(file);
  });
}
