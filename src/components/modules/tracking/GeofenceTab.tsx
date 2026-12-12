import React, { useMemo, useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, Plus, Shield, Trash2 } from 'lucide-react';
import { useFleet } from '../../../store/fleetStore';
import { formatDateTime } from '../../../lib/format';
import { buildGeofenceEvents, insideGeofence } from '../../../lib/telemetry';
import type { GeofenceCategory } from '../../../types/routeiq';
import { Modal } from '../../ui/Modal';
import { Field, FormMessages, GhostButton, PrimaryButton, inputCls, selectCls, textareaCls } from '../../ui/Field';
import { useToast } from '../../ui/Toast';
import { TabProps } from './FleetTab';
import { TrackingMap } from './TrackingMap';

const CATEGORIES: GeofenceCategory[] = ['Depot', 'Customer area', 'Service zone', 'Restricted zone', 'High-risk area'];
const CAT_CLS: Record<GeofenceCategory, string> = {
  Depot: 'bg-blue-500/15 text-blue-600 dark:text-blue-300',
  'Customer area': 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  'Service zone': 'bg-purple-500/15 text-purple-600 dark:text-purple-300',
  'Restricted zone': 'bg-rose-500/15 text-rose-600 dark:text-rose-300',
  'High-risk area': 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
};

export const GeofenceTab: React.FC<TabProps> = ({ telemetry, selectedVehicleId, onSelectVehicle }) => {
  const { state, actions } = useFleet();
  const toast = useToast();
  const events = useMemo(() => buildGeofenceEvents(state), [state]);
  const [draft, setDraft] = useState<{ name: string; category: GeofenceCategory; lat: number; lng: number; radiusKm: number; alertOnEntry: boolean; alertOnExit: boolean; notes: string } | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [filter, setFilter] = useState<'All' | GeofenceCategory>('All');

  const zones = state.geofences.filter((g) => filter === 'All' || g.category === filter);
  const insideNow = (gId: string) => {
    const g = state.geofences.find((x) => x.id === gId)!;
    return telemetry.filter((t) => insideGeofence(t, g)).map((t) => t.vehicleId);
  };
  const startDraft = (lat = 9.03, lng = 38.74) => { setErrors([]); setDraft({ name: '', category: 'Customer area', lat, lng, radiusKm: 3, alertOnEntry: true, alertOnExit: true, notes: '' }); };
  const save = () => {
    if (!draft) return;
    const r = actions.createGeofence(draft);
    if (r.ok) { toast('success', `Geofence "${draft.name.trim()}" created.`); setDraft(null); } else setErrors(r.errors?.length ? r.errors : [r.error]);
  };

  return (
    <div className="grid grid-cols-12 gap-6 items-start">
      <div className="col-span-7 space-y-3">
        <TrackingMap hubs={state.hubs} telemetry={telemetry} selectedVehicleId={selectedVehicleId} onSelectVehicle={onSelectVehicle} geofences={state.geofences} draftZone={draft} onMapClick={(lat, lng) => draft ? setDraft({ ...draft, lat, lng }) : undefined} heightClass="h-[560px]" />
        <p className="text-xs text-slate-500 dark:text-slate-400">{draft ? 'Click the map to place the new zone centre.' : 'Zones are circular boundaries. Entry and exit events are simulated from vehicle positions.'}</p>
      </div>

      <div className="col-span-5 space-y-4">
        <section className="rq-card rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2"><Shield className="w-4 h-4 text-blue-500" />Zones <span className="font-mono text-slate-500">({zones.length})</span></h3>
            <div className="flex items-center gap-2">
              <select aria-label="Filter zones by category" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} className="h-8 px-2 text-xs rq-input rounded-lg"><option>All</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
              <PrimaryButton onClick={() => startDraft()}><Plus className="w-3.5 h-3.5 inline mr-1" />New zone</PrimaryButton>
            </div>
          </div>
          <div className="max-h-[300px] overflow-y-auto space-y-1.5 pr-1">
            {zones.map((g) => {
              const inside = insideNow(g.id);
              return (
                <div key={g.id} className={`rq-card-elevated rounded-lg px-3 py-2 ${g.active ? '' : 'opacity-60'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">{g.name}</p>
                    <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${CAT_CLS[g.category]}`}>{g.category}</span>
                  </div>
                  <div className="flex items-center justify-between mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{g.radiusKm} km radius · {inside.length} vehicle{inside.length === 1 ? '' : 's'} inside{inside.length ? `: ${inside.slice(0, 3).join(', ')}${inside.length > 3 ? '…' : ''}` : ''}</span>
                    <span className="flex items-center gap-2">
                      <label className="flex items-center gap-1 cursor-pointer"><input type="checkbox" checked={g.active} onChange={(e) => actions.setGeofenceActive(g.id, e.target.checked)} />Active</label>
                      {!g.hubId && <button type="button" aria-label={`Delete ${g.name}`} onClick={() => setConfirmDelete(g.id)} className="text-rose-500 hover:text-rose-400"><Trash2 className="w-3.5 h-3.5" /></button>}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-2">Depot fences follow registered hubs and cannot be deleted here.</p>
        </section>

        <section className="rq-card rounded-xl p-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">Entry &amp; exit events</h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-3">Simulated from current trips. Alerts follow each zone's entry/exit settings.</p>
          <div className="max-h-[260px] overflow-y-auto space-y-1.5 pr-1">
            {events.slice(0, 40).map((e) => (
              <div key={e.id} className="flex items-center gap-3 rq-card-elevated rounded-lg px-3 py-2">
                {e.type === 'Entered' ? <ArrowDownToLine className="w-4 h-4 text-emerald-500 shrink-0" /> : <ArrowUpFromLine className="w-4 h-4 text-blue-500 shrink-0" />}
                <span className="min-w-0 flex-1"><span className="block text-xs font-semibold text-slate-900 dark:text-white truncate"><span className="font-mono">{e.vehicleId}</span> {e.type.toLowerCase()} {e.geofenceName}</span><span className="block text-[11px] text-slate-500 dark:text-slate-400">{formatDateTime(e.at)}{e.alert ? ' · alert raised' : ''}</span></span>
              </div>
            ))}
            {events.length === 0 && <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">No zone crossings yet. Start a trip to generate simulated events.</p>}
          </div>
        </section>
      </div>

      {draft && (
        <Modal width="md" title="New geofence" subtitle="Circular zone — click the map to move its centre" icon={<Shield className="w-5 h-5" />} onClose={() => setDraft(null)} footer={<><GhostButton onClick={() => setDraft(null)}>Cancel</GhostButton><PrimaryButton onClick={save}>Create zone</PrimaryButton></>}>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Zone name" required className="col-span-2"><input autoFocus className={inputCls} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></Field>
            <Field label="Category"><select className={selectCls} value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value as GeofenceCategory })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label={`Radius: ${draft.radiusKm} km`}><input type="range" min={0.5} max={30} step={0.5} value={draft.radiusKm} onChange={(e) => setDraft({ ...draft, radiusKm: Number(e.target.value) })} className="w-full mt-2" /></Field>
            <Field label="Latitude"><input type="number" step="0.001" className={inputCls} value={draft.lat} onChange={(e) => setDraft({ ...draft, lat: Number(e.target.value) })} /></Field>
            <Field label="Longitude"><input type="number" step="0.001" className={inputCls} value={draft.lng} onChange={(e) => setDraft({ ...draft, lng: Number(e.target.value) })} /></Field>
            <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={draft.alertOnEntry} onChange={(e) => setDraft({ ...draft, alertOnEntry: e.target.checked })} />Alert on entry</label>
            <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={draft.alertOnExit} onChange={(e) => setDraft({ ...draft, alertOnExit: e.target.checked })} />Alert on exit</label>
            <Field label="Notes" className="col-span-2"><textarea rows={2} className={textareaCls} value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} /></Field>
          </div>
          <div className="mt-3"><FormMessages errors={errors} /></div>
        </Modal>
      )}
      {confirmDelete && (
        <Modal width="md" title="Delete this geofence?" onClose={() => setConfirmDelete(null)} footer={<><GhostButton onClick={() => setConfirmDelete(null)}>Keep zone</GhostButton><PrimaryButton className="!from-rose-600 !to-rose-500" onClick={() => { actions.deleteGeofence(confirmDelete); setConfirmDelete(null); toast('success', 'Geofence deleted.'); }}>Delete</PrimaryButton></>}>
          <p className="text-sm text-slate-600 dark:text-slate-300">Past entry and exit events for this zone will no longer be shown.</p>
        </Modal>
      )}
    </div>
  );
};
