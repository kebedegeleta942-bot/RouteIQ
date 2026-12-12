import React, { useMemo, useState } from 'react';
import { Fuel, MapPinned, Package, Send, Truck, UserPlus, Wrench } from 'lucide-react';
import { useFleet } from '../../../store/fleetStore';
import type { DispatchCreateInput, Result } from '../../../store/fleetStore';
import { toLocalInput } from '../../../lib/format';
import { Modal } from '../../ui/Modal';
import { Field, FormMessages, GhostButton, PrimaryButton, inputCls, selectCls, textareaCls } from '../../ui/Field';
import { useToast } from '../../ui/Toast';
import type { DispatchPriority, EnergyFuelGrade, MaintenanceCategory, VehicleCategory } from '../../../types/routeiq';

export type QuickActionKey = 'vehicle' | 'driver' | 'delivery' | 'dispatch' | 'route' | 'fuel' | 'maintenance';

interface FormProps {
  onClose: () => void;
}

const VEHICLE_CATEGORIES: VehicleCategory[] = ['Heavy-duty trucks', 'Cargo trucks', 'Refrigerated trucks', 'Delivery vans', 'Pickup trucks', 'SUVs', 'Sedans', 'Buses', 'Tanker trucks'];
const FUEL_TYPES = ['Diesel', 'Petrol', 'Electric', 'Hybrid', 'LPG', 'CNG'] as const;
const MAINT_CATEGORIES: MaintenanceCategory[] = ['Engine Maintenance', 'Tire Maintenance', 'Brake System', 'Transmission & Gearbox', 'Electrical System', 'Cooling System', 'Suspension & Steering'];
const FUEL_GRADES: EnergyFuelGrade[] = ['Diesel', 'Petrol', 'Premium Petrol', 'Ultra-Low Sulfur Diesel', 'LPG', 'CNG', 'DC Fast Charge (kWh)', 'Level 2 AC (kWh)'];

const num = (v: string) => (v === '' ? 0 : Number(v));

/** Shared submit plumbing: runs an action, shows errors inline and success as a toast. */
function useSubmit(onClose: () => void) {
  const toast = useToast();
  const [errors, setErrors] = useState<string[]>([]);
  const run = <T,>(result: Result<T>, success: (data?: T) => string) => {
    if (result.ok) {
      toast('success', success(result.data));
      onClose();
    } else {
      setErrors(result.errors?.length ? result.errors : [result.error]);
    }
  };
  return { errors, setErrors, run };
}

/* ------------------------------------------------------------------ */
/* Register vehicle                                                    */
/* ------------------------------------------------------------------ */
const RegisterVehicleForm: React.FC<FormProps> = ({ onClose }) => {
  const { state, actions } = useFleet();
  const { errors, run } = useSubmit(onClose);
  const [f, setF] = useState({
    registrationNumber: '', manufacturer: '', makeModel: '', year: String(new Date().getFullYear()),
    category: 'Cargo trucks' as VehicleCategory, fuelType: 'Diesel' as (typeof FUEL_TYPES)[number],
    transmission: 'Manual', vin: '', odometerKm: '0', homeHubCode: state.hubs[0]?.code ?? '',
    initialCondition: 'Excellent' as 'Excellent' | 'Good' | 'Requires inspection', driverId: '',
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const freeDrivers = state.drivers.filter((d) => !d.assignedVehicleId && d.status !== 'Off Duty');

  const submit = () =>
    run(
      actions.registerVehicle({ ...f, year: num(f.year), odometerKm: num(f.odometerKm), driverId: f.driverId || null }),
      (v) => `${v?.id ?? 'Vehicle'} registered${f.driverId ? ' and assigned' : ''}. It now appears in Vehicle Management.`
    );

  return (
    <Modal title="Register vehicle" subtitle="Adds a vehicle to the shared fleet registry" icon={<Truck className="w-5 h-5" />} onClose={onClose}
      footer={<><GhostButton onClick={onClose}>Cancel</GhostButton><PrimaryButton onClick={submit}>Register vehicle</PrimaryButton></>}>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Registration number" required hint="Ethiopian plate, e.g. AA-2-48210"><input className={inputCls} value={f.registrationNumber} onChange={set('registrationNumber')} /></Field>
        <Field label="VIN / chassis number" required><input className={inputCls} value={f.vin} onChange={set('vin')} /></Field>
        <Field label="Manufacturer" required><input className={inputCls} value={f.manufacturer} onChange={set('manufacturer')} placeholder="Isuzu" /></Field>
        <Field label="Model" required><input className={inputCls} value={f.makeModel} onChange={set('makeModel')} placeholder="FTR 34" /></Field>
        <Field label="Manufacturing year" required><input type="number" className={inputCls} value={f.year} onChange={set('year')} /></Field>
        <Field label="Category"><select className={selectCls} value={f.category} onChange={set('category')}>{VEHICLE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Fuel / energy type"><select className={selectCls} value={f.fuelType} onChange={set('fuelType')}>{FUEL_TYPES.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Transmission"><select className={selectCls} value={f.transmission} onChange={set('transmission')}><option>Manual</option><option>Automatic</option><option>Single-speed (EV)</option></select></Field>
        <Field label="Odometer (km)"><input type="number" min={0} className={inputCls} value={f.odometerKm} onChange={set('odometerKm')} /></Field>
        <Field label="Home hub"><select className={selectCls} value={f.homeHubCode} onChange={set('homeHubCode')}>{state.hubs.map((h) => <option key={h.id} value={h.code}>{h.code} · {h.name}</option>)}</select></Field>
        <Field label="Initial condition"><select className={selectCls} value={f.initialCondition} onChange={set('initialCondition')}><option>Excellent</option><option>Good</option><option>Requires inspection</option></select></Field>
        <Field label="Assign driver (optional)" hint="Unassigned drivers only"><select className={selectCls} value={f.driverId} onChange={set('driverId')}><option value="">No driver yet</option>{freeDrivers.map((d) => <option key={d.id} value={d.id}>{d.name} · {d.id}</option>)}</select></Field>
      </div>
      <div className="mt-4"><FormMessages errors={errors} /></div>
    </Modal>
  );
};

/* ------------------------------------------------------------------ */
/* Add driver                                                          */
/* ------------------------------------------------------------------ */
const AddDriverForm: React.FC<FormProps> = ({ onClose }) => {
  const { state, actions } = useFleet();
  const { errors, run } = useSubmit(onClose);
  const [f, setF] = useState({ name: '', phone: '+251 9', licenseNumber: '', licenseClass: 'Grade 4', licenseExpiry: '', homeHubCode: state.hubs[0]?.code ?? '', endorsements: '', vehicleId: '' });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const freeVehicles = state.vehicles.filter((v) => !v.driverId && v.status !== 'Maintenance');
  return (
    <Modal title="Add driver" subtitle="Creates a driver record available for dispatch" icon={<UserPlus className="w-5 h-5" />} onClose={onClose}
      footer={<><GhostButton onClick={onClose}>Cancel</GhostButton><PrimaryButton onClick={() => run(actions.addDriver({ ...f, vehicleId: f.vehicleId || null }), (d) => `${d?.name ?? 'Driver'} added (${d?.id}).`)}>Add driver</PrimaryButton></>}>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Full name" required><input className={inputCls} value={f.name} onChange={set('name')} /></Field>
        <Field label="Phone" required><input className={inputCls} value={f.phone} onChange={set('phone')} /></Field>
        <Field label="License number" required><input className={inputCls} value={f.licenseNumber} onChange={set('licenseNumber')} /></Field>
        <Field label="License grade"><select className={selectCls} value={f.licenseClass} onChange={set('licenseClass')}>{['Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5', 'Public 1', 'Public 2'].map((g) => <option key={g}>{g}</option>)}</select></Field>
        <Field label="License expiry" required><input type="date" className={inputCls} value={f.licenseExpiry} onChange={set('licenseExpiry')} /></Field>
        <Field label="Home hub"><select className={selectCls} value={f.homeHubCode} onChange={set('homeHubCode')}>{state.hubs.map((h) => <option key={h.id} value={h.code}>{h.code} · {h.name}</option>)}</select></Field>
        <Field label="Endorsements / certificates"><input className={inputCls} value={f.endorsements} onChange={set('endorsements')} placeholder="Hazmat, cold-chain…" /></Field>
        <Field label="Assign vehicle (optional)"><select className={selectCls} value={f.vehicleId} onChange={set('vehicleId')}><option value="">No vehicle yet</option>{freeVehicles.map((v) => <option key={v.id} value={v.id}>{v.id} · {v.manufacturer} {v.makeModel}</option>)}</select></Field>
      </div>
      <div className="mt-4"><FormMessages errors={errors} /></div>
    </Modal>
  );
};

/* ------------------------------------------------------------------ */
/* Create delivery (compact; multi-step wizard arrives with Deliveries) */
/* ------------------------------------------------------------------ */
const CreateDeliveryForm: React.FC<FormProps> = ({ onClose }) => {
  const { state, actions, fmt } = useFleet();
  const { errors, run } = useSubmit(onClose);
  const [f, setF] = useState({
    customerName: '', contactPhone: '+251 9', originHubId: state.hubs[0]?.id ?? '', destinationHubId: state.hubs[1]?.id ?? '',
    packageName: '', quantity: '1', weightKg: '', temperature: 'Ambient', priority: 'Standard' as 'Standard' | 'Priority' | 'Cold-Chain Critical',
    slaAt: toLocalInput(new Date(Date.now() + 2 * 86_400_000)),
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  return (
    <Modal title="Create delivery" subtitle="New deliveries enter the unassigned list, ready for dispatch" icon={<Package className="w-5 h-5" />} onClose={onClose}
      footer={<><GhostButton onClick={onClose}>Cancel</GhostButton><PrimaryButton onClick={() => run(actions.createDelivery({ ...f, quantity: num(f.quantity), weightKg: num(f.weightKg), slaAt: new Date(f.slaAt).toISOString() }), (d) => `${d?.id ?? 'Delivery'} created and waiting in the unassigned list.`)}>Create delivery</PrimaryButton></>}>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Customer name" required><input className={inputCls} value={f.customerName} onChange={set('customerName')} /></Field>
        <Field label="Customer phone"><input className={inputCls} value={f.contactPhone} onChange={set('contactPhone')} /></Field>
        <Field label="Pickup hub" required><select className={selectCls} value={f.originHubId} onChange={set('originHubId')}>{state.hubs.map((h) => <option key={h.id} value={h.id}>{h.city} · {h.name}</option>)}</select></Field>
        <Field label="Destination hub" required><select className={selectCls} value={f.destinationHubId} onChange={set('destinationHubId')}>{state.hubs.map((h) => <option key={h.id} value={h.id}>{h.city} · {h.name}</option>)}</select></Field>
        <Field label="Package / cargo" required><input className={inputCls} value={f.packageName} onChange={set('packageName')} placeholder="Teff flour sacks" /></Field>
        <Field label="Quantity"><input type="number" min={1} className={inputCls} value={f.quantity} onChange={set('quantity')} /></Field>
        <Field label="Total weight (kg)" required hint={f.weightKg ? `≈ ${fmt.weightKg(num(f.weightKg))}` : undefined}><input type="number" min={0} className={inputCls} value={f.weightKg} onChange={set('weightKg')} /></Field>
        <Field label="Handling"><select className={selectCls} value={f.temperature} onChange={set('temperature')}><option>Ambient</option><option>Chilled 2–8°C</option><option>Frozen −18°C</option><option>Bulk liquid</option></select></Field>
        <Field label="Priority"><select className={selectCls} value={f.priority} onChange={set('priority')}><option>Standard</option><option>Priority</option><option>Cold-Chain Critical</option></select></Field>
        <Field label="Deliver by (SLA)"><input type="datetime-local" className={inputCls} value={f.slaAt} onChange={set('slaAt')} /></Field>
      </div>
      <div className="mt-4"><FormMessages errors={errors} /></div>
    </Modal>
  );
};

/* ------------------------------------------------------------------ */
/* Create dispatch (live validation)                                   */
/* ------------------------------------------------------------------ */
const CreateDispatchForm: React.FC<FormProps> = ({ onClose }) => {
  const { state, actions } = useFleet();
  const { errors, run } = useSubmit(onClose);
  const unassigned = state.deliveries.filter((d) => d.status === 'Pending' && !d.dispatchId);
  const [f, setF] = useState({
    deliveryIds: unassigned[0] ? [unassigned[0].id] : ([] as string[]),
    vehicleId: '', driverId: '', priority: 'Standard' as DispatchPriority, instructions: '',
    scheduledDeparture: toLocalInput(new Date(Date.now() + 3_600_000)),
    expectedArrival: toLocalInput(new Date(Date.now() + 9 * 3_600_000)),
  });
  const first = state.deliveries.find((d) => d.id === f.deliveryIds[0]);
  const input: DispatchCreateInput | null = useMemo(() => {
    if (!f.deliveryIds.length || !f.vehicleId || !f.driverId || !first?.originHubId || !first.destinationHubId) return null;
    return { deliveryIds: f.deliveryIds, vehicleId: f.vehicleId, driverId: f.driverId, originHubId: first.originHubId, destinationHubId: first.destinationHubId, scheduledDeparture: new Date(f.scheduledDeparture).toISOString(), expectedArrival: new Date(f.expectedArrival).toISOString(), priority: f.priority, instructions: f.instructions };
  }, [f, first]);
  // Validation reads the live store, so recompute when the input or the store changes.
  const validation = useMemo(() => (input ? actions.validateDispatchInput(input) : { errors: [], warnings: [] }), [input, actions, state.vehicles, state.drivers, state.dispatches]);
  const toggle = (id: string) => setF((p) => ({ ...p, deliveryIds: p.deliveryIds.includes(id) ? p.deliveryIds.filter((x) => x !== id) : [...p.deliveryIds, id] }));
  const hubName = (id?: string) => state.hubs.find((h) => h.id === id)?.city ?? '—';
  const blocked = !input || validation.errors.length > 0;

  return (
    <Modal title="Create dispatch" subtitle="Assignments are validated against availability, capacity, suitability and conflicts" icon={<Send className="w-5 h-5" />} onClose={onClose} width="xl"
      footer={<><GhostButton onClick={onClose}>Cancel</GhostButton><PrimaryButton disabled={blocked} onClick={() => input && run(actions.createDispatch(input), (d) => `${d?.reference ?? 'Dispatch'} created. Approve it from Today's schedule.`)}>Create dispatch</PrimaryButton></>}>
      <div className="grid grid-cols-5 gap-6">
        <div className="col-span-2">
          <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">Unassigned deliveries <span className="font-mono text-slate-500">({unassigned.length})</span></p>
          <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
            {unassigned.length === 0 && <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">No unassigned deliveries. Create one first.</p>}
            {unassigned.map((d) => {
              const on = f.deliveryIds.includes(d.id);
              return (
                <button key={d.id} type="button" onClick={() => toggle(d.id)} className={`w-full text-left rounded-lg px-3 py-2 border transition-colors ${on ? 'border-blue-500/60 bg-blue-500/10' : 'rq-card-elevated hover:border-blue-500/40'}`}>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white"><span className="font-mono">{d.id}</span> · {d.customerName}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{hubName(d.originHubId)} → {hubName(d.destinationHubId)} · {d.cargoSummary}</p>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">Route follows the first selected delivery: {hubName(first?.originHubId)} → {hubName(first?.destinationHubId)}.</p>
        </div>
        <div className="col-span-3 grid grid-cols-2 gap-4 content-start">
          <Field label="Vehicle" required>
            <select className={selectCls} value={f.vehicleId} onChange={(e) => setF((p) => ({ ...p, vehicleId: e.target.value, driverId: state.vehicles.find((v) => v.id === e.target.value)?.driverId ?? p.driverId }))}>
              <option value="">Select vehicle…</option>
              {state.vehicles.map((v) => <option key={v.id} value={v.id}>{v.id} · {v.makeModel} · {v.status}</option>)}
            </select>
          </Field>
          <Field label="Driver" required>
            <select className={selectCls} value={f.driverId} onChange={(e) => setF((p) => ({ ...p, driverId: e.target.value }))}>
              <option value="">Select driver…</option>
              {state.drivers.map((d) => <option key={d.id} value={d.id}>{d.name} · {d.status}</option>)}
            </select>
          </Field>
          <Field label="Scheduled departure"><input type="datetime-local" className={inputCls} value={f.scheduledDeparture} onChange={(e) => setF((p) => ({ ...p, scheduledDeparture: e.target.value }))} /></Field>
          <Field label="Expected arrival"><input type="datetime-local" className={inputCls} value={f.expectedArrival} onChange={(e) => setF((p) => ({ ...p, expectedArrival: e.target.value }))} /></Field>
          <Field label="Priority"><select className={selectCls} value={f.priority} onChange={(e) => setF((p) => ({ ...p, priority: e.target.value as DispatchPriority }))}><option>Standard</option><option>High</option><option>Urgent</option></select></Field>
          <div />
          <Field label="Instructions" className="col-span-2"><textarea rows={2} className={textareaCls} value={f.instructions} onChange={(e) => setF((p) => ({ ...p, instructions: e.target.value }))} /></Field>
          <div className="col-span-2"><FormMessages errors={[...validation.errors, ...errors.filter((e) => !validation.errors.includes(e))]} warnings={validation.warnings} /></div>
        </div>
      </div>
    </Modal>
  );
};

/* ------------------------------------------------------------------ */
/* Plan route                                                          */
/* ------------------------------------------------------------------ */
const PlanRouteForm: React.FC<FormProps> = ({ onClose }) => {
  const { state, actions, fmt } = useFleet();
  const { errors, run } = useSubmit(onClose);
  const [f, setF] = useState({ vehicleId: '', driverId: '', origin: state.hubs[0]?.id ?? '', stops: [state.hubs[1]?.id ?? ''], departure: toLocalInput(new Date(Date.now() + 2 * 3_600_000)), cargo: '' });
  const setStop = (i: number, v: string) => setF((p) => ({ ...p, stops: p.stops.map((s, idx) => (idx === i ? v : s)) }));
  const ids = [f.origin, ...f.stops];
  const hubOptions = state.hubs.map((h) => <option key={h.id} value={h.id}>{h.city} · {h.code}</option>);
  const km = useMemo(() => {
    let total = 0;
    for (let i = 1; i < ids.length; i++) {
      const a = state.hubs.find((h) => h.id === ids[i - 1]);
      const b = state.hubs.find((h) => h.id === ids[i]);
      if (a && b && a.lat && b.lat && a.lng && b.lng) total += Math.hypot((a.lat - b.lat) * 111, (a.lng - b.lng) * 109) * 1.25;
    }
    return total;
  }, [ids.join('|'), state.hubs]);
  return (
    <Modal title="Plan route" subtitle="Creates a planned route you can use in Dispatch and follow in Live Tracking" icon={<MapPinned className="w-5 h-5" />} onClose={onClose}
      footer={<><GhostButton onClick={onClose}>Cancel</GhostButton><PrimaryButton onClick={() => run(actions.planRoute({ vehicleId: f.vehicleId, driverId: f.driverId, stopHubIds: ids, departure: new Date(f.departure).toISOString(), cargo: f.cargo }), (r) => `${r?.id ?? 'Route'} planned with ${ids.length} stops.`)}>Plan route</PrimaryButton></>}>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Vehicle" required><select className={selectCls} value={f.vehicleId} onChange={(e) => setF((p) => ({ ...p, vehicleId: e.target.value, driverId: state.vehicles.find((v) => v.id === e.target.value)?.driverId ?? p.driverId }))}><option value="">Select vehicle…</option>{state.vehicles.map((v) => <option key={v.id} value={v.id}>{v.id} · {v.makeModel} · {v.status}</option>)}</select></Field>
        <Field label="Driver" required><select className={selectCls} value={f.driverId} onChange={(e) => setF((p) => ({ ...p, driverId: e.target.value }))}><option value="">Select driver…</option>{state.drivers.map((d) => <option key={d.id} value={d.id}>{d.name} · {d.status}</option>)}</select></Field>
        <Field label="Origin hub"><select className={selectCls} value={f.origin} onChange={(e) => setF((p) => ({ ...p, origin: e.target.value }))}>{hubOptions}</select></Field>
        <Field label="Departure"><input type="datetime-local" className={inputCls} value={f.departure} onChange={(e) => setF((p) => ({ ...p, departure: e.target.value }))} /></Field>
        <div className="col-span-2 space-y-2">
          <p className="text-xs font-medium text-slate-700 dark:text-slate-300">Stops</p>
          {f.stops.map((s, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="font-mono text-[11px] text-slate-500 w-5">{i + 1}</span>
              <select className={selectCls} value={s} onChange={(e) => setStop(i, e.target.value)}>{hubOptions}</select>
              {f.stops.length > 1 && <GhostButton onClick={() => setF((p) => ({ ...p, stops: p.stops.filter((_, idx) => idx !== i) }))}>Remove</GhostButton>}
            </div>
          ))}
          {f.stops.length < 5 && <GhostButton onClick={() => setF((p) => ({ ...p, stops: [...p.stops, state.hubs[2]?.id ?? ''] }))}>+ Add stop</GhostButton>}
        </div>
        <Field label="Cargo note" className="col-span-2"><input className={inputCls} value={f.cargo} onChange={(e) => setF((p) => ({ ...p, cargo: e.target.value }))} /></Field>
      </div>
      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-3">Indicative straight-line estimate ≈ {fmt.km(km)}. The final distance uses the simulated road graph — no live traffic data is used.</p>
      <div className="mt-3"><FormMessages errors={errors} /></div>
    </Modal>
  );
};

/* ------------------------------------------------------------------ */
/* Record fuel / charging                                              */
/* ------------------------------------------------------------------ */
const RecordFuelForm: React.FC<FormProps> = ({ onClose }) => {
  const { state, actions, fmt } = useFleet();
  const { errors, run } = useSubmit(onClose);
  const [f, setF] = useState({ vehicleId: '', driverId: '', fuelType: 'Diesel' as EnergyFuelGrade, quantity: '', unitPrice: '', station: '', odometerKm: '', date: new Date().toISOString().slice(0, 10), paymentMethod: 'Fleet Card' as 'Fleet Card' | 'Corporate Account' | 'Depot Account' | 'Mobile RFID' });
  const vehicle = state.vehicles.find((v) => v.id === f.vehicleId);
  const electric = f.fuelType.includes('kWh');
  const unitLabel = electric ? 'kWh' : 'L';
  const total = num(f.quantity) * num(f.unitPrice);
  const usdPrice = num(f.unitPrice) / (fmt.convertMoney(1) || 1);
  const pick = (id: string) => {
    const v = state.vehicles.find((x) => x.id === id);
    setF((p) => ({ ...p, vehicleId: id, driverId: v?.driverId ?? '', odometerKm: v ? String(Math.round(v.odometerMiles * 1.609344)) : p.odometerKm, fuelType: v?.fuelType === 'Electric' ? 'DC Fast Charge (kWh)' : v?.fuelType === 'Petrol' || v?.fuelType === 'Gasoline' ? 'Petrol' : p.fuelType }));
  };
  return (
    <Modal title="Record fuel or charging" subtitle="Updates energy cost, vehicle records and Command Overview" icon={<Fuel className="w-5 h-5" />} onClose={onClose}
      footer={<><GhostButton onClick={onClose}>Cancel</GhostButton><PrimaryButton onClick={() => run(actions.recordFuel({ vehicleId: f.vehicleId, driverId: f.driverId || null, fuelType: f.fuelType, quantity: num(f.quantity), unitPriceUsd: usdPrice, station: f.station, odometerKm: num(f.odometerKm), date: f.date, paymentMethod: f.paymentMethod }), (t) => `Recorded ${fmt.money(t?.totalCostUsd ?? usdPrice * num(f.quantity))} for ${f.vehicleId}.`)}>Record transaction</PrimaryButton></>}>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Vehicle" required><select className={selectCls} value={f.vehicleId} onChange={(e) => pick(e.target.value)}><option value="">Select vehicle…</option>{state.vehicles.map((v) => <option key={v.id} value={v.id}>{v.id} · {v.makeModel} · {v.fuelType}</option>)}</select></Field>
        <Field label="Driver (optional)"><select className={selectCls} value={f.driverId} onChange={(e) => setF((p) => ({ ...p, driverId: e.target.value }))}><option value="">None</option>{state.drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
        <Field label="Fuel / energy type"><select className={selectCls} value={f.fuelType} onChange={(e) => setF((p) => ({ ...p, fuelType: e.target.value as EnergyFuelGrade }))}>{FUEL_GRADES.map((g) => <option key={g}>{g}</option>)}</select></Field>
        <Field label="Station / charger" required><input className={inputCls} value={f.station} onChange={(e) => setF((p) => ({ ...p, station: e.target.value }))} placeholder="NOC Station, Adama" /></Field>
        <Field label={`Quantity (${unitLabel})`} required><input type="number" min={0} className={inputCls} value={f.quantity} onChange={(e) => setF((p) => ({ ...p, quantity: e.target.value }))} /></Field>
        <Field label={`Unit price (${fmt.currency} per ${unitLabel})`} required hint={total > 0 ? `Total ≈ ${fmt.moneySymbol}${total.toLocaleString(undefined, { maximumFractionDigits: 2 })}` : undefined}><input type="number" min={0} step="0.01" className={inputCls} value={f.unitPrice} onChange={(e) => setF((p) => ({ ...p, unitPrice: e.target.value }))} /></Field>
        <Field label="Odometer (km)"><input type="number" min={0} className={inputCls} value={f.odometerKm} onChange={(e) => setF((p) => ({ ...p, odometerKm: e.target.value }))} /></Field>
        <Field label="Date"><input type="date" className={inputCls} value={f.date} onChange={(e) => setF((p) => ({ ...p, date: e.target.value }))} /></Field>
        <Field label="Payment method"><select className={selectCls} value={f.paymentMethod} onChange={(e) => setF((p) => ({ ...p, paymentMethod: e.target.value as typeof f.paymentMethod }))}><option>Fleet Card</option><option>Corporate Account</option><option>Depot Account</option><option>Mobile RFID</option></select></Field>
        {vehicle && <p className="self-end text-[11px] text-slate-500 dark:text-slate-400 pb-2">{vehicle.id} is {vehicle.fuelType.toLowerCase()} · tank/battery at {vehicle.fuelOrBatteryPct}%</p>}
      </div>
      <div className="mt-4"><FormMessages errors={errors} /></div>
    </Modal>
  );
};

/* ------------------------------------------------------------------ */
/* Create maintenance request                                          */
/* ------------------------------------------------------------------ */
const MaintenanceForm: React.FC<FormProps> = ({ onClose }) => {
  const { state, actions, fmt } = useFleet();
  const { errors, run } = useSubmit(onClose);
  const [f, setF] = useState({ vehicleId: '', category: 'Engine Maintenance' as MaintenanceCategory, serviceType: '', problem: '', priority: 'Scheduled' as 'Critical' | 'Scheduled', scheduledDate: new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10), technician: '', estimatedCost: '', takeOutOfService: false });
  const usd = num(f.estimatedCost) / (fmt.convertMoney(1) || 1);
  const openDispatch = state.dispatches.some((d) => d.vehicleId === f.vehicleId && ['In Progress', 'Paused', 'Delayed'].includes(d.status));
  return (
    <Modal title="Create maintenance request" subtitle="Critical or out-of-service requests block new dispatches for the vehicle" icon={<Wrench className="w-5 h-5" />} onClose={onClose}
      footer={<><GhostButton onClick={onClose}>Cancel</GhostButton><PrimaryButton onClick={() => run(actions.createMaintenance({ vehicleId: f.vehicleId, category: f.category, serviceType: f.serviceType, problem: f.problem, priority: f.priority, scheduledDate: f.scheduledDate, technician: f.technician, estimatedCostUsd: usd, parts: [], takeOutOfService: f.takeOutOfService || f.priority === 'Critical' }), (m) => `${m?.id ?? 'Work order'} created for ${f.vehicleId}.`)}>Create request</PrimaryButton></>}>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Vehicle" required><select className={selectCls} value={f.vehicleId} onChange={(e) => setF((p) => ({ ...p, vehicleId: e.target.value }))}><option value="">Select vehicle…</option>{state.vehicles.map((v) => <option key={v.id} value={v.id}>{v.id} · {v.makeModel} · {v.status}</option>)}</select></Field>
        <Field label="Category"><select className={selectCls} value={f.category} onChange={(e) => setF((p) => ({ ...p, category: e.target.value as MaintenanceCategory }))}>{MAINT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Service type" required><input className={inputCls} value={f.serviceType} onChange={(e) => setF((p) => ({ ...p, serviceType: e.target.value }))} placeholder="Brake pad replacement" /></Field>
        <Field label="Priority"><select className={selectCls} value={f.priority} onChange={(e) => setF((p) => ({ ...p, priority: e.target.value as 'Critical' | 'Scheduled' }))}><option>Scheduled</option><option>Critical</option></select></Field>
        <Field label="Scheduled date"><input type="date" className={inputCls} value={f.scheduledDate} onChange={(e) => setF((p) => ({ ...p, scheduledDate: e.target.value }))} /></Field>
        <Field label="Technician"><input className={inputCls} value={f.technician} onChange={(e) => setF((p) => ({ ...p, technician: e.target.value }))} /></Field>
        <Field label={`Estimated cost (${fmt.currency})`}><input type="number" min={0} className={inputCls} value={f.estimatedCost} onChange={(e) => setF((p) => ({ ...p, estimatedCost: e.target.value }))} /></Field>
        <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 self-end pb-2"><input type="checkbox" checked={f.takeOutOfService || f.priority === 'Critical'} disabled={f.priority === 'Critical'} onChange={(e) => setF((p) => ({ ...p, takeOutOfService: e.target.checked }))} /> Take vehicle out of service now</label>
        <Field label="Reported problem" required className="col-span-2"><textarea rows={3} className={textareaCls} value={f.problem} onChange={(e) => setF((p) => ({ ...p, problem: e.target.value }))} /></Field>
      </div>
      {openDispatch && <div className="mt-3"><FormMessages warnings={[`${f.vehicleId} is on an active trip. Taking it out of service may be rejected until the trip completes.`]} /></div>}
      <div className="mt-3"><FormMessages errors={errors} /></div>
    </Modal>
  );
};

export const QuickActionModal: React.FC<{ action: QuickActionKey | null; onClose: () => void }> = ({ action, onClose }) => {
  switch (action) {
    case 'vehicle': return <RegisterVehicleForm onClose={onClose} />;
    case 'driver': return <AddDriverForm onClose={onClose} />;
    case 'delivery': return <CreateDeliveryForm onClose={onClose} />;
    case 'dispatch': return <CreateDispatchForm onClose={onClose} />;
    case 'route': return <PlanRouteForm onClose={onClose} />;
    case 'fuel': return <RecordFuelForm onClose={onClose} />;
    case 'maintenance': return <MaintenanceForm onClose={onClose} />;
    default: return null;
  }
};
