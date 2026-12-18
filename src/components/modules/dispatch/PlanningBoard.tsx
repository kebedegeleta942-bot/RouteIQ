import React, { useEffect, useMemo, useState } from 'react';
import { Snowflake, Truck, UserRound } from 'lucide-react';
import { useFleet } from '../../../store/fleetStore';
import { Field, FormMessages, PrimaryButton, inputCls, selectCls, textareaCls } from '../../ui/Field';
import { useToast } from '../../ui/Toast';
import { availableDrivers, availableVehicles, deliveryHubs, localInput, needsApproval, when } from '../../../lib/dispatch';
import { deliveryWeightKg, isColdChain, vehicleCapacityKg } from '../../../store/rules';
import { roadDistanceKm } from '../../../data/ethiopia';
import { DispatchPill } from './DispatchPills';
import type { DispatchPriority } from '../../../types/routeiq';

const COL = 'rq-card rounded-xl overflow-hidden flex flex-col';
const COLHEAD = 'px-4 py-3 border-b border-slate-200 dark:border-slate-700/70 flex items-center justify-between text-sm font-semibold text-slate-900 dark:text-white';

export const PlanningBoard: React.FC<{ search: string; onCreated: (id: string) => void; onOpen: (id: string) => void }> = ({ search, onCreated, onOpen }) => {
  const { state, actions } = useFleet();
  const toast = useToast();
  const q = search.trim().toLowerCase();
  const [sel, setSel] = useState<string[]>([]);
  const [vehicleId, setVehicleId] = useState('');
  const [driverId, setDriverId] = useState('');
  const [origin, setOrigin] = useState('');
  const [dest, setDest] = useState('');
  const [priority, setPriority] = useState<DispatchPriority>('Standard');
  const [instructions, setInstructions] = useState('');
  const [dep, setDep] = useState(() => { const d = new Date(Date.now() + 3_600_000); d.setMinutes(0, 0, 0); return localInput(d); });
  const [arr, setArr] = useState('');
  const [arrTouched, setArrTouched] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const unassigned = useMemo(() => state.deliveries.filter((d) => d.status === 'Pending' && (!q || [d.id, d.customerName, d.originCity, d.destinationCity, d.cargoSummary].some((x) => x.toLowerCase().includes(q)))), [state.deliveries, q]);
  const vehicles = useMemo(() => availableVehicles(state.vehicles), [state.vehicles]);
  const drivers = useMemo(() => availableDrivers(state.drivers, state.leaves), [state.drivers, state.leaves]);
  const chosen = useMemo(() => sel.map((id) => state.deliveries.find((d) => d.id === id)).filter((d): d is NonNullable<typeof d> => Boolean(d)), [sel, state.deliveries]);
  const totalKg = Math.round(chosen.reduce((s, d) => s + deliveryWeightKg(d), 0));
  const cold = chosen.some(isColdChain);

  // Hubs follow the first selected delivery; the dispatcher can still change them.
  useEffect(() => {
    if (!chosen.length) return;
    const h = deliveryHubs(chosen[0], state.hubs);
    setOrigin(h.origin); setDest(h.destination);
    if (chosen.some((d) => d.priority !== 'Standard')) setPriority((p) => (p === 'Standard' ? 'High' : p));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel[0]]);
  // Expected arrival follows the road distance unless the dispatcher typed one.
  useEffect(() => {
    if (arrTouched || !origin || !dest || !dep) return;
    const hours = Math.max(2, roadDistanceKm(origin, dest) / 45 + 1);
    const d = new Date(dep); if (Number.isNaN(d.getTime())) return;
    setArr(localInput(new Date(d.getTime() + hours * 3_600_000)));
  }, [origin, dest, dep, arrTouched]);

  const input = { deliveryIds: sel, vehicleId, driverId, originHubId: origin, destinationHubId: dest, scheduledDeparture: dep ? new Date(dep).toISOString() : '', expectedArrival: arr ? new Date(arr).toISOString() : '', priority, instructions: instructions.trim() || undefined };
  const check = useMemo(() => (sel.length && vehicleId && driverId ? actions.validateDispatchInput(input) : { errors: [], warnings: [] }), // eslint-disable-line react-hooks/exhaustive-deps
    [sel, vehicleId, driverId, origin, dest, dep, arr, state.dispatches, state.vehicles, state.drivers]);

  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const create = () => {
    const r = actions.createDispatch(input);
    if (!r.ok) { setErrors(r.errors?.length ? r.errors : [r.error]); return; }
    toast('success', `${r.data!.reference} created${r.data!.priority !== 'Standard' ? ' and waiting for approval' : ''}.`);
    setSel([]); setVehicleId(''); setDriverId(''); setInstructions(''); setErrors([]); setArrTouched(false);
    onCreated(r.data!.id);
  };
  const scheduled = state.dispatches.filter((d) => d.status === 'Pending' || d.status === 'Approved').sort((a, b) => a.scheduledDeparture.localeCompare(b.scheduledDeparture));
  const pick = (cond: boolean) => `w-full text-left px-3 py-2.5 rounded-lg border text-xs transition-colors cursor-pointer ${cond ? 'border-cyan-500 bg-cyan-500/10' : 'border-slate-200 dark:border-slate-700/60 hover:bg-slate-100/70 dark:hover:bg-slate-800/60'}`;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-5">
        <div className={COL}>
          <div className={COLHEAD}><span>Unassigned deliveries</span><span className="font-mono text-xs text-slate-500">{sel.length ? `${sel.length} selected · ${totalKg.toLocaleString()} kg` : unassigned.length}</span></div>
          <ul className="p-3 space-y-2 overflow-y-auto max-h-[400px]" aria-label="Unassigned deliveries">
            {unassigned.map((d) => (
              <li key={d.id}><label className={`${pick(sel.includes(d.id))} flex gap-2.5 items-start`}>
                <input type="checkbox" className="mt-0.5" checked={sel.includes(d.id)} onChange={() => toggle(d.id)} aria-label={`Select ${d.id}`} />
                <span className="flex-1 min-w-0"><span className="flex justify-between"><span className="font-mono font-semibold text-slate-900 dark:text-white">{d.id}</span><span className="text-slate-500">{Math.round(deliveryWeightKg(d)).toLocaleString()} kg</span></span>
                  <span className="block text-slate-700 dark:text-slate-300 truncate">{d.customerName}</span>
                  <span className="block text-slate-500">{d.originCity} → {d.destinationCity}{isColdChain(d) && <Snowflake className="w-3 h-3 inline ml-1.5 text-sky-500" aria-label="Cold chain" />}{d.priority !== 'Standard' && <span className="ml-1.5 text-amber-500">{d.priority}</span>}</span></span>
              </label></li>
            ))}
            {!unassigned.length && <li className="py-8 text-center text-xs text-slate-500">Every delivery is assigned.</li>}
          </ul>
        </div>
        <div className={COL}>
          <div className={COLHEAD}><span className="flex items-center gap-2"><Truck className="w-4 h-4" />Available vehicles</span><span className="font-mono text-xs text-slate-500">{vehicles.length}</span></div>
          <ul className="p-3 space-y-2 overflow-y-auto max-h-[400px]" aria-label="Available vehicles">
            {vehicles.map((v) => { const cap = vehicleCapacityKg(v); const tooSmall = totalKg > cap; return (
              <li key={v.id}><button type="button" className={pick(vehicleId === v.id)} onClick={() => setVehicleId(v.id)} aria-pressed={vehicleId === v.id}>
                <span className="flex justify-between"><span className="font-mono font-semibold text-slate-900 dark:text-white">{v.id}</span><span className={tooSmall ? 'text-rose-500' : 'text-slate-500'}>{cap.toLocaleString()} kg</span></span>
                <span className="block text-slate-700 dark:text-slate-300">{v.makeModel} · {v.category}</span>
                <span className="block text-slate-500">{v.fuelType}{tooSmall ? ' · below selected load' : ''}</span>
              </button></li>); })}
            {!vehicles.length && <li className="py-8 text-center text-xs text-slate-500">No vehicles are available.</li>}
          </ul>
        </div>
        <div className={COL}>
          <div className={COLHEAD}><span className="flex items-center gap-2"><UserRound className="w-4 h-4" />Available drivers</span><span className="font-mono text-xs text-slate-500">{drivers.length}</span></div>
          <ul className="p-3 space-y-2 overflow-y-auto max-h-[400px]" aria-label="Available drivers">
            {drivers.map((d) => (
              <li key={d.id}><button type="button" className={pick(driverId === d.id)} onClick={() => setDriverId(d.id)} aria-pressed={driverId === d.id}>
                <span className="flex justify-between"><span className="font-semibold text-slate-900 dark:text-white">{d.name}</span><span className="text-slate-500">{d.licenseClass}</span></span>
                <span className="block text-slate-500">{d.homeHubCode} · safety {d.safetyScore} · {d.hosRemainingHours.toFixed(1)} h left (simulated)</span>
              </button></li>
            ))}
            {!drivers.length && <li className="py-8 text-center text-xs text-slate-500">No drivers are available.</li>}
          </ul>
        </div>
      </div>

      <div className="rq-card rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between"><p className="text-sm font-semibold text-slate-900 dark:text-white">Create dispatch</p>
          <p className="text-xs text-slate-500">{sel.length} deliveries · {totalKg.toLocaleString()} kg{cold ? ' · cold chain' : ''}</p></div>
        <div className="grid grid-cols-4 gap-4">
          <Field label="Pickup hub" required><select className={selectCls} value={origin} onChange={(e) => setOrigin(e.target.value)}><option value="">Select…</option>{state.hubs.map((h) => <option key={h.id} value={h.id}>{h.city} · {h.code}</option>)}</select></Field>
          <Field label="Destination hub" required><select className={selectCls} value={dest} onChange={(e) => setDest(e.target.value)}><option value="">Select…</option>{state.hubs.map((h) => <option key={h.id} value={h.id}>{h.city} · {h.code}</option>)}</select></Field>
          <Field label="Scheduled departure" required><input type="datetime-local" className={inputCls} value={dep} onChange={(e) => setDep(e.target.value)} /></Field>
          <Field label="Expected arrival" required hint="Suggested from road distance"><input type="datetime-local" className={inputCls} value={arr} onChange={(e) => { setArr(e.target.value); setArrTouched(true); }} /></Field>
        </div>
        <div className="grid grid-cols-4 gap-4">
          <Field label="Priority" hint={priority !== 'Standard' ? 'Needs approval before the trip starts' : undefined}><select className={selectCls} value={priority} onChange={(e) => setPriority(e.target.value as DispatchPriority)}><option>Standard</option><option>High</option><option>Urgent</option></select></Field>
          <Field label="Instructions" className="col-span-3"><textarea className={textareaCls} rows={2} value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="Handling, gate or contact instructions for the driver" /></Field>
        </div>
        <FormMessages errors={[...errors, ...check.errors.filter((e) => !errors.includes(e))]} warnings={check.warnings} />
        <div className="flex justify-end"><PrimaryButton onClick={create} disabled={!sel.length || !vehicleId || !driverId}>Create dispatch</PrimaryButton></div>
      </div>

      <div className="rq-card rounded-xl overflow-hidden">
        <div className={COLHEAD}><span>Scheduled dispatches</span><span className="font-mono text-xs text-slate-500">{scheduled.length}</span></div>
        <ul className="divide-y divide-slate-200/70 dark:divide-slate-700/60 max-h-64 overflow-y-auto">
          {scheduled.map((d) => (
            <li key={d.id}><button type="button" onClick={() => onOpen(d.id)} className="w-full flex items-center gap-4 px-5 py-2.5 text-xs text-left hover:bg-slate-100/70 dark:hover:bg-slate-800/60 cursor-pointer">
              <span className="font-mono font-semibold w-32 text-slate-900 dark:text-white">{d.reference}</span><span className="w-40 text-slate-600 dark:text-slate-300">{d.vehicleId} · {state.drivers.find((x) => x.id === d.driverId)?.name}</span>
              <span className="font-mono text-slate-500 flex-1">{when(d.scheduledDeparture)}</span>{needsApproval(d) && <span className="text-amber-500">Awaiting approval</span>}<DispatchPill s={d.status} /></button></li>
          ))}
          {!scheduled.length && <li className="py-6 text-center text-xs text-slate-500">Nothing scheduled.</li>}
        </ul>
      </div>
    </div>
  );
};
