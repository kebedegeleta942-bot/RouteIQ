import React, { useRef, useState } from 'react';
import { Crosshair, Maximize2, Minus, Plus } from 'lucide-react';
import { MAP_PX_PER_KM, LAKE_TANA, ethiopiaOutlinePath, lakePath, projectToMap, unprojectFromMap } from '../../../data/ethiopia';
import type { Geofence, HubNode } from '../../../types/routeiq';
import type { DeviationView, LatLng, PathPoint, TrackingStatus, VehicleTelemetry } from '../../../lib/telemetry';

export const STATUS_COLOR: Record<TrackingStatus, string> = {
  Moving: '#06B6D4',
  Paused: '#F59E0B',
  Stationary: '#F59E0B',
  Parked: '#94A3B8',
  'In workshop': '#8B5CF6',
  Charging: '#10B981',
  'Signal delayed': '#EF4444',
};

const GEO_COLOR: Record<Geofence['category'], string> = {
  Depot: '#3B82F6',
  'Customer area': '#10B981',
  'Service zone': '#8B5CF6',
  'Restricted zone': '#EF4444',
  'High-risk area': '#F59E0B',
};

interface TrackingMapProps {
  hubs: HubNode[];
  telemetry: VehicleTelemetry[];
  visibleIds?: Set<string>;
  selectedVehicleId?: string | null;
  onSelectVehicle?: (id: string) => void;
  plannedPath?: PathPoint[] | null;
  geofences?: Geofence[];
  deviation?: DeviationView | null;
  replay?: { trail: LatLng[]; marker: (LatLng & { heading: number }) | null } | null;
  draftZone?: { lat: number; lng: number; radiusKm: number } | null;
  onMapClick?: (lat: number, lng: number) => void;
  heightClass?: string;
  hideIdle?: boolean;
}

const toPts = (pts: LatLng[]) => pts.map((p) => { const { x, y } = projectToMap(p.lat, p.lng); return `${x},${y}`; }).join(' ');

export const TrackingMap: React.FC<TrackingMapProps> = ({
  hubs, telemetry, visibleIds, selectedVehicleId, onSelectVehicle, plannedPath, geofences = [], deviation, replay, draftZone, onMapClick, heightClass = 'h-[560px]', hideIdle,
}) => {
  const svg = useRef<SVGSVGElement>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; moved: number } | null>(null);

  const clamp = (z: number) => Math.min(12, Math.max(1, z));
  const toMapXY = (clientX: number, clientY: number) => {
    const el = svg.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const sx = ((clientX - r.left) / r.width) * 1000;
    const sy = ((clientY - r.top) / r.height) * 560;
    return { x: (sx - 500 - pan.x) / zoom + 500, y: (sy - 280 - pan.y) / zoom + 280 };
  };

  const focusOn = (p: LatLng, z = 4) => {
    const { x, y } = projectToMap(p.lat, p.lng);
    setZoom(z);
    setPan({ x: -(x - 500) * z, y: -(y - 280) * z });
  };
  const selected = telemetry.find((t) => t.vehicleId === selectedVehicleId);

  const shown = telemetry.filter((t) => (!visibleIds || visibleIds.has(t.vehicleId)) && !(hideIdle && !t.routeId));
  const rKm = (km: number) => Math.max(km * MAP_PX_PER_KM, 7 / zoom);

  return (
    <div className={`relative rq-card rounded-xl overflow-hidden ${heightClass}`}>
      <div className="absolute top-3 right-3 z-10 flex flex-col gap-1 rq-card-elevated rounded-lg p-1">
        <button type="button" aria-label="Zoom in" onClick={() => setZoom((z) => clamp(z * 1.5))} className="p-1.5 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-800"><Plus className="w-4 h-4" /></button>
        <button type="button" aria-label="Zoom out" onClick={() => setZoom((z) => clamp(z / 1.5))} className="p-1.5 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-800"><Minus className="w-4 h-4" /></button>
        {selected && <button type="button" aria-label="Focus selected vehicle" title="Focus selected vehicle" onClick={() => focusOn(selected, 5)} className="p-1.5 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-800"><Crosshair className="w-4 h-4" /></button>}
        <button type="button" aria-label="Reset view" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }} className="p-1.5 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-800"><Maximize2 className="w-4 h-4" /></button>
      </div>
      <div className="absolute bottom-3 left-3 z-10 rq-card-elevated rounded-lg px-3 py-2 flex flex-wrap items-center gap-x-4 gap-y-1 max-w-[70%]">
        {(['Moving', 'Paused', 'Parked', 'In workshop', 'Charging', 'Signal delayed'] as TrackingStatus[]).map((s) => (
          <span key={s} className="flex items-center gap-1.5 text-[10.5px] text-slate-600 dark:text-slate-300"><span className="w-2 h-2 rounded-full" style={{ background: STATUS_COLOR[s] }} />{s}</span>
        ))}
      </div>
      <div className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-md bg-amber-500/15 border border-amber-500/40 text-[10.5px] font-medium text-amber-700 dark:text-amber-300">
        Simulated positions · demo basemap
      </div>

      <svg
        ref={svg}
        viewBox="0 0 1000 560"
        role="img"
        aria-label="Fleet map of Ethiopia with simulated vehicle positions"
        className={`w-full h-full ${onMapClick ? 'cursor-crosshair' : 'cursor-grab'}`}
        onWheel={(e) => setZoom((z) => clamp(z * (e.deltaY < 0 ? 1.15 : 1 / 1.15)))}
        onMouseDown={(e) => { drag.current = { x: e.clientX, y: e.clientY, moved: 0 }; }}
        onMouseMove={(e) => {
          if (!drag.current || !svg.current) return;
          const r = svg.current.getBoundingClientRect();
          const dx = ((e.clientX - drag.current.x) / r.width) * 1000;
          const dy = ((e.clientY - drag.current.y) / r.height) * 560;
          drag.current.moved += Math.abs(dx) + Math.abs(dy);
          drag.current.x = e.clientX; drag.current.y = e.clientY;
          setPan((p) => ({ x: p.x + dx, y: p.y + dy }));
        }}
        onMouseUp={(e) => {
          const moved = drag.current?.moved ?? 0;
          drag.current = null;
          if (onMapClick && moved < 4) {
            const m = toMapXY(e.clientX, e.clientY);
            if (m) { const g = unprojectFromMap(m.x, m.y); onMapClick(g.lat, g.lng); }
          }
        }}
        onMouseLeave={() => { drag.current = null; }}
      >
        <defs>
          <pattern id="trk-grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M 40 0 L 0 0 0 40" fill="none" className="stroke-slate-200 dark:stroke-slate-800/70" strokeWidth="0.8" /></pattern>
        </defs>
        <rect width="1000" height="560" className="fill-[#DCE5F2] dark:fill-[#0B1120]" />
        <rect width="1000" height="560" fill="url(#trk-grid)" />
        <g transform={`translate(${500 + pan.x}, ${280 + pan.y}) scale(${zoom}) translate(-500, -280)`}>
          <path d={ethiopiaOutlinePath()} className="fill-[#F8FAFC] dark:fill-[#152033] stroke-slate-300 dark:stroke-slate-700" strokeWidth={1.75 / zoom} strokeLinejoin="round" />
          <path d={lakePath(LAKE_TANA)} className="fill-[#DCE5F2] dark:fill-[#0B1120]" />

          {geofences.map((g) => {
            const { x, y } = projectToMap(g.lat, g.lng);
            const c = GEO_COLOR[g.category];
            return (
              <g key={g.id} opacity={g.active ? 1 : 0.35}>
                <circle cx={x} cy={y} r={rKm(g.radiusKm)} fill={c} fillOpacity="0.12" stroke={c} strokeWidth={1.2 / zoom} strokeDasharray={`${4 / zoom} ${3 / zoom}`} />
                {zoom >= 2.2 && <text x={x} y={y - rKm(g.radiusKm) - 2 / zoom} textAnchor="middle" style={{ fontSize: 9 / zoom }} className="fill-slate-600 dark:fill-slate-300">{g.name.slice(0, 30)}</text>}
              </g>
            );
          })}
          {draftZone && (() => { const { x, y } = projectToMap(draftZone.lat, draftZone.lng); return <circle cx={x} cy={y} r={rKm(draftZone.radiusKm)} fill="#3B82F6" fillOpacity="0.22" stroke="#3B82F6" strokeWidth={2 / zoom} />; })()}

          {plannedPath && plannedPath.length > 1 && <polyline points={toPts(plannedPath)} fill="none" stroke="#3B82F6" strokeWidth={2.4 / zoom} strokeDasharray={`${6 / zoom} ${4 / zoom}`} strokeLinecap="round" opacity="0.85" />}
          {deviation && (
            <>
              <polyline points={toPts(deviation.planned)} fill="none" stroke="#3B82F6" strokeWidth={2.4 / zoom} strokeDasharray={`${6 / zoom} ${4 / zoom}`} />
              <polyline points={toPts(deviation.actual)} fill="none" stroke="#EF4444" strokeWidth={3 / zoom} strokeLinecap="round" />
            </>
          )}
          {replay && replay.trail.length > 1 && <polyline points={toPts(replay.trail)} fill="none" stroke="#10B981" strokeWidth={3.2 / zoom} strokeLinecap="round" />}

          {hubs.filter((h) => h.lat !== undefined).map((h) => {
            const { x, y } = projectToMap(h.lat!, h.lng!);
            return (
              <g key={h.id}>
                <rect x={x - 3.5 / zoom} y={y - 3.5 / zoom} width={7 / zoom} height={7 / zoom} rx={1.5 / zoom} className="fill-slate-500 dark:fill-slate-400" />
                {(zoom >= 1.4 || h.category === 'Main Depot') && <text x={x + 7 / zoom} y={y + 3 / zoom} style={{ fontSize: 9.5 / zoom }} className="fill-slate-600 dark:fill-slate-300 font-medium">{h.city}</text>}
              </g>
            );
          })}

          {shown.map((t) => {
            const { x, y } = projectToMap(t.lat, t.lng);
            const sel = t.vehicleId === selectedVehicleId;
            const c = STATUS_COLOR[t.status];
            const r = (sel ? 7 : 5) / zoom;
            return (
              <g key={t.vehicleId} className="cursor-pointer" onMouseDown={(e) => e.stopPropagation()} onMouseUp={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); onSelectVehicle?.(t.vehicleId); }}>
                {sel && <circle cx={x} cy={y} r={r * 2.2} fill={c} fillOpacity="0.2"><animate attributeName="r" values={`${r * 1.6};${r * 2.8};${r * 1.6}`} dur="2s" repeatCount="indefinite" /></circle>}
                {t.status === 'Moving' && <path d={`M ${x} ${y - r * 1.9} L ${x + r * 0.8} ${y - r * 0.6} L ${x - r * 0.8} ${y - r * 0.6} Z`} fill={c} transform={`rotate(${t.heading} ${x} ${y})`} />}
                <circle cx={x} cy={y} r={r} fill={c} stroke="#0B1120" strokeWidth={1.2 / zoom} />
                {(sel || zoom >= 3) && <text x={x + 9 / zoom} y={y - 7 / zoom} style={{ fontSize: 9.5 / zoom }} className="fill-slate-900 dark:fill-white font-semibold">{t.vehicleId}</text>}
              </g>
            );
          })}

          {replay?.marker && (() => { const { x, y } = projectToMap(replay.marker.lat, replay.marker.lng); return <g><circle cx={x} cy={y} r={8 / zoom} fill="#10B981" stroke="#fff" strokeWidth={2 / zoom} /><circle cx={x} cy={y} r={14 / zoom} fill="#10B981" fillOpacity="0.2" /></g>; })()}
        </g>
      </svg>
    </div>
  );
};
