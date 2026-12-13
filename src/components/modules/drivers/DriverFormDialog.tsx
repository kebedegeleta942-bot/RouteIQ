import React, { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { Modal } from '../../ui/Modal';
import { Field, FormMessages, GhostButton, PrimaryButton, inputCls, selectCls } from '../../ui/Field';
import { useToast } from '../../ui/Toast';
import { useFleet } from '../../../store/fleetStore';
import { FilePicker } from '../documents/DocumentDialogs';
import { readFileAsDocument } from '../../../lib/documents';
import type { DocumentFile, FleetDriver } from '../../../types/routeiq';

const GRADES = ['Grade 5 – Heavy Truck', 'Grade 4 – Medium Truck', 'Grade 3 – Light Vehicle', 'Public 1 – Bus'];

export const DriverFormDialog: React.FC<{ driver?: FleetDriver; onClose: () => void; onSaved?: (id: string) => void }> = ({ driver, onClose, onSaved }) => {
  const { state, actions } = useFleet();
  const toast = useToast();
  const edit = !!driver;
  const [f, setF] = useState({
    name: driver?.name ?? '', phone: driver?.phone ?? '+251 9', email: driver?.email ?? '', address: driver?.address ?? '', licenseNumber: driver?.licenseNumber ?? '', licenseClass: driver?.licenseClass ?? GRADES[0],
    licenseExpiry: '', homeHubCode: driver?.homeHubCode ?? state.hubs[0]?.code ?? 'AAA-01', endorsements: driver?.endorsements ?? '', jobTitle: driver?.jobTitle ?? 'Truck driver',
    employmentType: (driver?.employmentType ?? 'Probation') as NonNullable<FleetDriver['employmentType']>, hireDate: driver?.hireDate ?? '', emergencyContactName: driver?.emergencyContactName ?? '', emergencyContactPhone: driver?.emergencyContactPhone ?? '', vehicleId: '',
  });
  const [photo, setPhoto] = useState<string | undefined>(driver?.photoUrl);
  const [photoErr, setPhotoErr] = useState('');
  const [licenseFile, setLicenseFile] = useState<DocumentFile | undefined>();
  const [errors, setErrors] = useState<string[]>([]);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));
  const today = new Date().toISOString().slice(0, 10);
  const freeVehicles = state.vehicles.filter((v) => !v.driverId && (v.lifecycle ?? 'Active') === 'Active');

  const submit = () => {
    const common = { name: f.name, phone: f.phone, email: f.email || undefined, address: f.address, licenseNumber: f.licenseNumber, licenseClass: f.licenseClass, homeHubCode: f.homeHubCode, endorsements: f.endorsements, jobTitle: f.jobTitle, employmentType: f.employmentType, hireDate: f.hireDate || undefined, emergencyContactName: f.emergencyContactName, emergencyContactPhone: f.emergencyContactPhone, photoUrl: photo };
    const res = edit ? actions.updateDriver(driver!.id, { ...common, email: f.email }) : actions.addDriver({ ...common, licenseExpiry: f.licenseExpiry, vehicleId: f.vehicleId || null, licenseFile });
    if (!res.ok) { setErrors(res.errors?.length ? res.errors : [res.error]); return; }
    const id = edit ? driver!.id : (res as { data?: FleetDriver }).data!.id;
    toast('success', edit ? 'Driver profile updated.' : `${f.name.trim()} registered as ${id}. The license record is unverified until someone verifies it.`);
    onSaved?.(id);
    onClose();
  };

  return (
    <Modal title={edit ? `Edit ${driver!.name}` : 'Register driver'} subtitle={edit ? 'License expiry is managed in the Documents tab.' : 'Profile, license and emergency contact. A license record is created from this form.'} icon={<UserPlus className="w-4 h-4" />} width="xl" onClose={onClose}
      footer={<><GhostButton onClick={onClose}>Cancel</GhostButton><PrimaryButton onClick={submit}>{edit ? 'Save changes' : 'Register driver'}</PrimaryButton></>}>
      <div className="space-y-5">
        <FormMessages errors={errors} />
        <div className="grid grid-cols-3 gap-4">
          <Field label="Full name" required><input className={inputCls} value={f.name} onChange={(e) => set('name', e.target.value)} aria-label="Full name" /></Field>
          <Field label="Phone" required><input className={inputCls} value={f.phone} onChange={(e) => set('phone', e.target.value)} aria-label="Phone" /></Field>
          <Field label="Email"><input className={inputCls} value={f.email} onChange={(e) => set('email', e.target.value)} aria-label="Email" /></Field>
          <Field label="Address"><input className={inputCls} value={f.address} onChange={(e) => set('address', e.target.value)} aria-label="Address" /></Field>
          <Field label="License number" required><input className={inputCls} value={f.licenseNumber} onChange={(e) => set('licenseNumber', e.target.value)} aria-label="License number" /></Field>
          <Field label="License category" required><select className={selectCls} value={f.licenseClass} onChange={(e) => set('licenseClass', e.target.value)} aria-label="License category">{GRADES.map((g) => <option key={g}>{g}</option>)}</select></Field>
          {!edit && <Field label="License expiry" required><input type="date" min={today} className={inputCls} value={f.licenseExpiry} onChange={(e) => set('licenseExpiry', e.target.value)} aria-label="License expiry" /></Field>}
          <Field label="Home branch" required><select className={selectCls} value={f.homeHubCode} onChange={(e) => set('homeHubCode', e.target.value)} aria-label="Home branch">{state.hubs.map((h) => <option key={h.code} value={h.code}>{h.code} · {h.name}</option>)}</select></Field>
          <Field label="Job title"><select className={selectCls} value={f.jobTitle} onChange={(e) => set('jobTitle', e.target.value)} aria-label="Job title">{['Truck driver', 'Delivery driver', 'Bus driver', 'Driver'].map((g) => <option key={g}>{g}</option>)}</select></Field>
          <Field label="Employment type"><select className={selectCls} value={f.employmentType} onChange={(e) => set('employmentType', e.target.value as typeof f.employmentType)} aria-label="Employment type">{['Permanent', 'Contract', 'Probation'].map((g) => <option key={g}>{g}</option>)}</select></Field>
          <Field label="Hire date"><input type="date" max={today} className={inputCls} value={f.hireDate} onChange={(e) => set('hireDate', e.target.value)} aria-label="Hire date" /></Field>
          <Field label="Endorsements / certifications"><input className={inputCls} value={f.endorsements} onChange={(e) => set('endorsements', e.target.value)} placeholder="e.g. Hazmat · Tanker" aria-label="Endorsements" /></Field>
          <Field label="Emergency contact name"><input className={inputCls} value={f.emergencyContactName} onChange={(e) => set('emergencyContactName', e.target.value)} aria-label="Emergency contact name" /></Field>
          <Field label="Emergency contact phone"><input className={inputCls} value={f.emergencyContactPhone} onChange={(e) => set('emergencyContactPhone', e.target.value)} aria-label="Emergency contact phone" /></Field>
          {!edit && <Field label="Assign vehicle (optional)"><select className={selectCls} value={f.vehicleId} onChange={(e) => set('vehicleId', e.target.value)} aria-label="Assign vehicle"><option value="">No vehicle yet</option>{freeVehicles.map((v) => <option key={v.id} value={v.id}>{v.id} · {v.registrationNumber}</option>)}</select></Field>}
        </div>
        <div className="grid grid-cols-2 gap-6">
          <Field label="Profile photo (optional)" error={photoErr} hint="JPG, PNG or WebP up to 1500 KB. Initials are shown without one.">
            <input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Profile photo" className="block w-full text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:px-3 file:py-1.5 file:rounded-lg file:border-0 file:bg-slate-200 dark:file:bg-slate-700 file:text-xs"
              onChange={async (e) => { const file = e.target.files?.[0]; if (!file) return; const r = await readFileAsDocument(file); if (!r.ok || !file.type.startsWith('image/')) { setPhotoErr(r.ok ? 'Choose an image file.' : r.error); return; } setPhotoErr(''); setPhoto(r.file.dataUrl); }} />
            {photo && <img src={photo} alt="Photo preview" className="mt-2 h-16 w-16 rounded-full object-cover" />}
          </Field>
          {!edit && <FilePicker value={licenseFile} onChange={setLicenseFile} label="License scan (optional)" />}
        </div>
      </div>
    </Modal>
  );
};
