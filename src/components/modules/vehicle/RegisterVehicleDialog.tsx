import React, { useState } from 'react';
import { Truck } from 'lucide-react';
import { Modal } from '../../ui/Modal';
import { Field, FormMessages, GhostButton, PrimaryButton, inputCls, selectCls } from '../../ui/Field';
import { useToast } from '../../ui/Toast';
import { useFleet, type VehicleInput, type DocumentInput } from '../../../store/fleetStore';
import { FilePicker } from '../documents/DocumentDialogs';
import { readFileAsDocument } from '../../../lib/documents';
import type { DocumentFile, VehicleCategory } from '../../../types/routeiq';

const CATEGORIES: VehicleCategory[] = ['Heavy-duty trucks', 'Cargo trucks', 'Refrigerated trucks', 'Delivery vans', 'Pickup trucks', 'SUVs', 'Sedans', 'Buses', 'Tanker trucks'];
const FUELS: VehicleInput['fuelType'][] = ['Diesel', 'Petrol', 'Electric', 'Hybrid', 'LPG', 'CNG'];

export const RegisterVehicleDialog: React.FC<{ onClose: () => void; onRegistered: (id: string) => void }> = ({ onClose, onRegistered }) => {
  const { state, actions, fmt } = useFleet();
  const toast = useToast();
  const today = new Date().toISOString().slice(0, 10);
  const [f, setF] = useState({
    registrationNumber: '', manufacturer: '', makeModel: '', year: String(new Date().getFullYear()), category: 'Cargo trucks' as VehicleCategory,
    fuelType: 'Diesel' as VehicleInput['fuelType'], transmission: 'Manual', vin: '', engineNumber: '', odometerKm: '0', homeHubCode: state.hubs[0]?.code ?? 'AAA-01',
    purchaseDate: '', purchasePrice: '', capacityKg: '', initialCondition: 'Good' as VehicleInput['initialCondition'], registrationExpiry: '', insuranceExpiry: '', driverId: '',
  });
  const [image, setImage] = useState<string | undefined>();
  const [imgErr, setImgErr] = useState('');
  const [regFile, setRegFile] = useState<DocumentFile | undefined>();
  const [errors, setErrors] = useState<string[]>([]);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));
  const freeDrivers = state.drivers.filter((d) => !d.assignedVehicleId);

  const submit = () => {
    const errs: string[] = [];
    if (regFile && !f.registrationExpiry) errs.push('Enter the registration expiry date for the uploaded certificate.');
    if (f.purchaseDate && f.purchaseDate > today) errs.push('Purchase date cannot be in the future.');
    if (Number(f.odometerKm) < 0 || Number.isNaN(Number(f.odometerKm))) errs.push('Mileage must be zero or more.');
    if (errs.length) { setErrors(errs); return; }
    const documents: DocumentInput[] = [];
    if (f.registrationExpiry) documents.push({ name: `Registration certificate — ${f.registrationNumber.trim().toUpperCase()}`, category: 'Vehicle registration', issueDate: f.purchaseDate || today, expiryDate: f.registrationExpiry, issuingAuthority: 'Registering authority', file: regFile });
    if (f.insuranceExpiry) documents.push({ name: `Insurance policy — ${f.registrationNumber.trim().toUpperCase()}`, category: 'Insurance', issueDate: today, expiryDate: f.insuranceExpiry, issuingAuthority: 'Insurer', });
    const priceEtb = Number(f.purchasePrice);
    const res = actions.registerVehicle({
      registrationNumber: f.registrationNumber, manufacturer: f.manufacturer, makeModel: f.makeModel, year: Number(f.year), category: f.category, fuelType: f.fuelType,
      transmission: f.transmission, vin: f.vin, odometerKm: Number(f.odometerKm) || 0, homeHubCode: f.homeHubCode, initialCondition: f.initialCondition,
      capacityKg: f.capacityKg ? Number(f.capacityKg) : undefined, imageUrl: image, driverId: f.driverId || null, engineNumber: f.engineNumber,
      purchaseDate: f.purchaseDate || undefined, purchasePriceUsd: priceEtb > 0 ? priceEtb / 140 : undefined,
      registrationExpiry: f.registrationExpiry || undefined, insuranceExpiry: f.insuranceExpiry || undefined, documents,
    });
    if (!res.ok) { setErrors(res.errors?.length ? res.errors : [res.error]); return; }
    toast('success', `${res.data!.id} registered. ${documents.length ? 'Documents are unverified until someone verifies them.' : 'No documents yet, so it shows as incomplete in Compliance.'}`);
    onRegistered(res.data!.id);
    onClose();
  };

  return (
    <Modal title="Register vehicle" subtitle="Core details, purchase info and first documents. You can add more documents later." icon={<Truck className="w-4 h-4" />} width="xl" onClose={onClose}
      footer={<><GhostButton onClick={onClose}>Cancel</GhostButton><PrimaryButton onClick={submit}>Register vehicle</PrimaryButton></>}>
      <div className="space-y-5">
        <FormMessages errors={errors} />
        <div className="grid grid-cols-3 gap-4">
          <Field label="Plate / registration no." required><input className={inputCls} value={f.registrationNumber} onChange={(e) => set('registrationNumber', e.target.value)} placeholder="e.g. AA 3-48210" aria-label="Registration number" /></Field>
          <Field label="Manufacturer" required><input className={inputCls} value={f.manufacturer} onChange={(e) => set('manufacturer', e.target.value)} placeholder="e.g. Isuzu" aria-label="Manufacturer" /></Field>
          <Field label="Model" required><input className={inputCls} value={f.makeModel} onChange={(e) => set('makeModel', e.target.value)} placeholder="e.g. FRR 90" aria-label="Model" /></Field>
          <Field label="Year" required><input type="number" className={inputCls} value={f.year} onChange={(e) => set('year', e.target.value)} aria-label="Year" /></Field>
          <Field label="Category" required><select className={selectCls} value={f.category} onChange={(e) => set('category', e.target.value as VehicleCategory)} aria-label="Category">{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Fuel type" required><select className={selectCls} value={f.fuelType} onChange={(e) => set('fuelType', e.target.value as VehicleInput['fuelType'])} aria-label="Fuel type">{FUELS.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="VIN / chassis no." required><input className={inputCls} value={f.vin} onChange={(e) => set('vin', e.target.value)} aria-label="VIN" /></Field>
          <Field label="Engine no."><input className={inputCls} value={f.engineNumber} onChange={(e) => set('engineNumber', e.target.value)} aria-label="Engine number" /></Field>
          <Field label="Transmission"><select className={selectCls} value={f.transmission} onChange={(e) => set('transmission', e.target.value)} aria-label="Transmission">{['Manual', 'Automatic', 'Automated manual'].map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Current mileage (km)"><input type="number" min={0} className={inputCls} value={f.odometerKm} onChange={(e) => set('odometerKm', e.target.value)} aria-label="Mileage km" /></Field>
          <Field label="Payload capacity (kg)" hint="Optional; derived from category if empty"><input type="number" min={0} className={inputCls} value={f.capacityKg} onChange={(e) => set('capacityKg', e.target.value)} aria-label="Capacity kg" /></Field>
          <Field label="Home branch / hub" required><select className={selectCls} value={f.homeHubCode} onChange={(e) => set('homeHubCode', e.target.value)} aria-label="Home hub">{state.hubs.map((h) => <option key={h.code} value={h.code}>{h.code} · {h.name}</option>)}</select></Field>
          <Field label="Purchase date"><input type="date" max={today} className={inputCls} value={f.purchaseDate} onChange={(e) => set('purchaseDate', e.target.value)} aria-label="Purchase date" /></Field>
          <Field label="Purchase price (ETB)" hint={f.purchasePrice ? `≈ ${fmt.money(Number(f.purchasePrice) / 140)} at the demo rate` : 'Stored in USD at the demo rate of 140 ETB'}><input type="number" min={0} className={inputCls} value={f.purchasePrice} onChange={(e) => set('purchasePrice', e.target.value)} aria-label="Purchase price ETB" /></Field>
          <Field label="Initial condition"><select className={selectCls} value={f.initialCondition} onChange={(e) => set('initialCondition', e.target.value as VehicleInput['initialCondition'])} aria-label="Initial condition">{['Excellent', 'Good', 'Requires inspection'].map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Assign driver (optional)"><select className={selectCls} value={f.driverId} onChange={(e) => set('driverId', e.target.value)} aria-label="Assign driver"><option value="">No driver yet</option>{freeDrivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-700/70 p-4 space-y-4">
          <p className="text-xs font-semibold text-slate-900 dark:text-white">First documents <span className="font-normal text-slate-500">(optional now, required for compliance)</span></p>
          <div className="grid grid-cols-3 gap-4">
            <Field label="Registration expiry"><input type="date" className={inputCls} value={f.registrationExpiry} onChange={(e) => set('registrationExpiry', e.target.value)} aria-label="Registration expiry" /></Field>
            <Field label="Insurance expiry"><input type="date" className={inputCls} value={f.insuranceExpiry} onChange={(e) => set('insuranceExpiry', e.target.value)} aria-label="Insurance expiry" /></Field>
            <FilePicker value={regFile} onChange={setRegFile} label="Registration certificate file" />
          </div>
        </div>
        <Field label="Vehicle photo (optional)" error={imgErr} hint="JPG, PNG or WebP up to 1500 KB">
          <input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Vehicle photo" className="block w-full text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:px-3 file:py-1.5 file:rounded-lg file:border-0 file:bg-slate-200 dark:file:bg-slate-700 file:text-xs"
            onChange={async (e) => { const file = e.target.files?.[0]; if (!file) return; if (!file.type.startsWith('image/')) { setImgErr('Choose an image file.'); return; } const r = await readFileAsDocument(file); if (!r.ok) { setImgErr(r.error); return; } setImgErr(''); setImage(r.file.dataUrl); }} />
          {image && <img src={image} alt="Vehicle preview" className="mt-2 h-20 rounded-lg object-cover" />}
        </Field>
      </div>
    </Modal>
  );
};
