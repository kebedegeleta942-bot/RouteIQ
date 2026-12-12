import React, { useEffect, useMemo, useState } from 'react';
import { Clock, Flag, Pause, Play, RotateCcw, Route as RouteIcon, StopCircle } from 'lucide-react';
import { useFleet } from '../../../store/fleetStore';
import { formatDateTime, speedText } from '../../../lib/format';
import { TripRecord, buildTripRecords, describeLocation, replayAt, sliceBetween } from '../../../lib/telemetry';
import { TabProps } from './FleetTab';
import { TrackingMap } from './TrackingMap';

const hours = (h: number) => `${Math.floor(h)} h ${String(Math.round((h % 1) * 60)).padStart(2, '0')} min`;

export const HistoryTab: React.FC<TabProps> = ({ telemetry, selectedVehicleId }) => {
  const { state, fmt } = useFleet();
  const trips = useMemo(() => buildTripRecords(state), [state.dispatches, state.routes, state.hubs, state.vehicles]);
  const [vehicleFilter, setVehicleFilter] = useState<string>(selectedVehicleId ?? 'All');
  const list = useMemo(() => trips.filter((t) => vehicleFilter === 'All' || t.vehicleId === vehicleFilter), [trips, vehicleFilter]);
  const [tripId, setTripId] = useState<string | null>(null);
  const trip: TripRecord | undefined = list.find((t) => t.routeId === tripId) ?? list[0];
  const [pos, setPos] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(1);

  useEffect(() => { setPos(0); setPlaying(false); }, [trip?.routeId]);
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => setPos((p) => { const n = p + 0.004 * rate; if (n >= 1) { setPlaying(false); return 1; } return n; }), 80);
    return () => window.clearInterval(id);
  }, [playing, rate]);

  const frame = trip ? replayAt(trip, pos) : null;
  const trail = trip ? sliceBetween(trip.path, 0, pos * trip.coverage, 60) : [];
  const vehicleIds = Array.from(new Set(trips.map((t) => t.vehicleId))).sort();

  return (
    <div className="grid grid-cols-12 gap-6 items-start">
      <section className="col-span-4 rq-card rounded-xl p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Trip history</h3>
          <select aria-label="Filter trips by vehicle" value={vehicleFilter} onChange={(e) => setVehicleFilter(e.target.value)} className="h-8 px-2 text-xs rq-input rounded-lg"><option value="All">All vehicles</option>{vehicleIds.map((id) => <option key={id}>{id}</option>)}</select>
        </div>
        <div className="max-h-[640px] overflow-y-auto space-y-1.5 pr-1">
          {list.map((t) => (
            <button key={t.routeId} type="button" onClick={() => setTripId(t.routeId)} className={`w-full text-left rounded-lg px-3 py-2.5 border transition-colors ${t.routeId === trip?.routeId ? 'border-blue-500/60 bg-blue-500/10' : 'rq-card-elevated hover:border-blue-500/40'}`}>
              <div className="flex items-center justify-between"><span className="text-xs font-semibold text-slate-900 dark:text-white"><span className="font-mono">{t.vehicleId}</span> · {t.originLabel} → {t.destinationLabel}</span>{t.inProgress && <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-600 dark:text-cyan-300">Live</span>}</div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{formatDateTime(t.startedAt)} · {fmt.km(t.distanceKm)} · {hours(t.durationHours)}</p>
            </button>
          ))}
          {list.length === 0 && <p className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">No recorded trips for this vehicle yet. Start a dispatch to create history.</p>}
        </div>
      </section>

      <div className="col-span-8 space-y-4">
        {trip && frame ? (
          <>
            <TrackingMap hubs={state.hubs} telemetry={[]} plannedPath={trip.path} replay={{ trail, marker: frame }} heightClass="h-[420px]" />
            <section className="rq-card rounded-xl p-4">
              <div className="flex items-center gap-3">
                <button type="button" onClick={() => { if (pos >= 1) setPos(0); setPlaying((p) => !p); }} aria-label={playing ? 'Pause replay' : 'Play replay'} className="p-2 rounded-lg bg-blue-600 text-white hover:bg-blue-500">{playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}</button>
                <button type="button" onClick={() => { setPos(0); setPlaying(false); }} aria-label="Restart replay" className="p-2 rounded-lg rq-card-elevated"><RotateCcw className="w-4 h-4" /></button>
                <input type="range" min={0} max={1000} value={Math.round(pos * 1000)} onChange={(e) => { setPos(Number(e.target.value) / 1000); setPlaying(false); }} aria-label="Replay position" className="flex-1" />
                <select aria-label="Replay speed" value={rate} onChange={(e) => setRate(Number(e.target.value))} className="h-8 px-2 text-xs rq-input rounded-lg"><option value={1}>1×</option><option value={3}>3×</option><option value={8}>8×</option></select>
              </div>
              <div className="grid grid-cols-4 gap-3 mt-4 text-xs">
                <Info label="Replay time" value={formatDateTime(frame.timeIso)} />
                <Info label="Speed" value={frame.event ? 'Stopped' : speedText(frame.speedKmh, fmt.distanceUnit)} />
                <Info label="Position" value={describeLocation(frame, state.hubs)} />
                <Info label="Progress" value={`${Math.round(pos * trip.coverage * 100)}% of route`} />
              </div>
              {frame.event && <p className="mt-3 text-xs px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300">{frame.event.label} · {frame.event.minutes} min</p>}
            </section>
            <section className="grid grid-cols-2 gap-4">
              <div className="rq-card rounded-xl p-4">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white mb-3 flex items-center gap-2"><RouteIcon className="w-4 h-4 text-blue-500" />Trip summary</h4>
                <dl className="grid grid-cols-2 gap-y-2 text-xs">
                  <Dt k="Dispatch" v={trip.dispatchRef} /><Dt k="Driver" v={trip.driverName} />
                  <Dt k="Start" v={`${trip.originLabel} · ${formatDateTime(trip.startedAt)}`} /><Dt k={trip.inProgress ? 'Now' : 'End'} v={`${trip.destinationLabel} · ${formatDateTime(trip.endedAt)}`} />
                  <Dt k="Distance" v={fmt.km(trip.distanceKm)} /><Dt k="Duration" v={hours(trip.durationHours)} />
                  <Dt k="Moving time" v={hours(trip.movingHours)} /><Dt k="Avg / max speed" v={`${speedText(trip.avgSpeed, fmt.distanceUnit)} / ${speedText(trip.maxSpeed, fmt.distanceUnit)}`} />
                </dl>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-3">Points, speeds and idle periods are simulated from the trip record, not recorded GPS history.</p>
              </div>
              <div className="rq-card rounded-xl p-4">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white mb-3 flex items-center gap-2"><Clock className="w-4 h-4 text-amber-500" />Stops &amp; idle periods</h4>
                <ul className="space-y-1.5 max-h-44 overflow-y-auto">
                  {trip.events.map((e, i) => (
                    <li key={i}><button type="button" onClick={() => { setPos(e.fraction / trip.coverage); setPlaying(false); }} className="w-full flex items-center justify-between text-xs rounded-md px-2 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800/60">
                      <span className="flex items-center gap-2 text-slate-700 dark:text-slate-200">{e.type === 'Stop' ? <Flag className="w-3.5 h-3.5 text-blue-500" /> : <StopCircle className="w-3.5 h-3.5 text-amber-500" />}{e.label}</span>
                      <span className="font-mono text-slate-500">{formatDateTime(e.at, false)} · {e.minutes} min</span>
                    </button></li>
                  ))}
                  {trip.events.length === 0 && <li className="text-xs text-slate-500">No stops recorded.</li>}
                </ul>
              </div>
            </section>
          </>
        ) : (
          <div className="rq-card rounded-xl p-12 text-center text-sm text-slate-500 dark:text-slate-400">Select a trip to replay its simulated route.</div>
        )}
      </div>
    </div>
  );
};

const Info: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="rq-card-elevated rounded-lg px-3 py-2"><p className="text-[10.5px] text-slate-500 dark:text-slate-400">{label}</p><p className="font-semibold text-slate-900 dark:text-white truncate">{value}</p></div>
);
const Dt: React.FC<{ k: string; v: string }> = ({ k, v }) => (
  <div><dt className="text-[10.5px] text-slate-500 dark:text-slate-400">{k}</dt><dd className="text-slate-900 dark:text-white font-medium">{v}</dd></div>
);
