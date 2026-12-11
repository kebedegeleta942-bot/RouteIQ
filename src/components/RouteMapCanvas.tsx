import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Anchor,
  CheckCircle2,
  Compass,
  Layers,
  Maximize2,
  Minimize2,
  Navigation,
  Snowflake,
  Train,
  Truck,
  Warehouse,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { FreightRoute, HubCategory, HubNode } from '../types/routeiq';

interface RouteMapCanvasProps {
  hubs: HubNode[];
  routes: FreightRoute[];
  selectedRouteId: string | null;
  onSelectRoute: (routeId: string) => void;
  selectedHubId?: string | null;
  onSelectHub?: (hubId: string) => void;
  heightClass?: string;
  previewSegment?: {
    originId: string;
    destinationId: string;
    waypointIds: string[];
  } | null;
}

const CORRIDOR_BACKBONES: Array<[string, string]> = [
  ['hub-sea', 'hub-oak'],
  ['hub-oak', 'hub-lax'],
  ['hub-sea', 'hub-den'],
  ['hub-oak', 'hub-den'],
  ['hub-lax', 'hub-dal'],
  ['hub-den', 'hub-chi'],
  ['hub-den', 'hub-dal'],
  ['hub-dal', 'hub-mem'],
  ['hub-mem', 'hub-chi'],
  ['hub-dal', 'hub-atl'],
  ['hub-mem', 'hub-atl'],
  ['hub-atl', 'hub-mia'],
  ['hub-chi', 'hub-nwk'],
  ['hub-atl', 'hub-nwk'],
];

function getHubIcon(category: HubCategory) {
  switch (category) {
    case 'Port Terminal':
      return Anchor;
    case 'Cold-Chain Hub':
      return Snowflake;
    case 'Intermodal Rail':
      return Train;
    case 'Regional Depot':
    default:
      return Warehouse;
  }
}

function getHubColors(category: HubCategory) {
  switch (category) {
    case 'Port Terminal':
      return {
        fill: '#0284C7',
        bg: 'bg-sky-50 dark:bg-sky-950/60',
        text: 'text-sky-600 dark:text-sky-400',
      };
    case 'Cold-Chain Hub':
      return {
        fill: '#0D9488',
        bg: 'bg-teal-50 dark:bg-teal-950/60',
        text: 'text-teal-600 dark:text-teal-400',
      };
    case 'Intermodal Rail':
      return {
        fill: '#7C3AED',
        bg: 'bg-violet-50 dark:bg-violet-950/60',
        text: 'text-violet-600 dark:text-violet-400',
      };
    case 'Regional Depot':
    default:
      return {
        fill: '#2563EB',
        bg: 'bg-blue-50 dark:bg-blue-950/60',
        text: 'text-blue-600 dark:text-blue-400',
      };
  }
}

function getRouteStrokeColor(status: FreightRoute['status']) {
  switch (status) {
    case 'Delayed':
      return '#E11D48';
    case 'On Schedule':
      return '#059669';
    case 'En Route':
      return '#2563EB';
    case 'Completed':
      return '#64748B';
    case 'Scheduled':
    default:
      return '#D97706';
  }
}

function interpolatePolyline(points: Array<{ x: number; y: number }>, progressPct: number) {
  if (points.length === 0) return { x: 0, y: 0, angle: 0 };
  if (points.length === 1) return { x: points[0].x, y: points[0].y, angle: 0 };

  let totalLen = 0;
  const segLens: number[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const dx = points[i + 1].x - points[i].x;
    const dy = points[i + 1].y - points[i].y;
    const len = Math.hypot(dx, dy);
    segLens.push(len);
    totalLen += len;
  }
  const target = (Math.max(0, Math.min(100, progressPct)) / 100) * totalLen;
  let acc = 0;
  for (let i = 0; i < segLens.length; i++) {
    const seg = segLens[i];
    if (acc + seg >= target || i === segLens.length - 1) {
      const localT = seg > 0 ? (target - acc) / seg : 0;
      const p1 = points[i];
      const p2 = points[i + 1];
      return {
        x: p1.x + (p2.x - p1.x) * localT,
        y: p1.y + (p2.y - p1.y) * localT,
        angle: (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI,
      };
    }
    acc += seg;
  }
  return { x: points[0].x, y: points[0].y, angle: 0 };
}

export const RouteMapCanvas: React.FC<RouteMapCanvasProps> = ({
  hubs,
  routes,
  selectedRouteId,
  onSelectRoute,
  selectedHubId,
  onSelectHub,
  heightClass = 'h-[470px]',
  previewSegment = null,
}) => {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragOrigin, setDragOrigin] = useState({ x: 0, y: 0 });
  const [showCorridors, setShowCorridors] = useState(true);
  const [showWeatherLayer, setShowWeatherLayer] = useState(true);
  const [showHubLabels, setShowHubLabels] = useState(true);
  const [hoveredHubId, setHoveredHubId] = useState<string | null>(null);

  const hubMap = useMemo(() => {
    const map = new Map<string, HubNode>();
    hubs.forEach((h) => map.set(h.id, h));
    return map;
  }, [hubs]);

  const selectedRoute = useMemo(
    () => routes.find((r) => r.id === selectedRouteId) || null,
    [routes, selectedRouteId]
  );

  const hoveredHub = hoveredHubId ? hubMap.get(hoveredHubId) || null : null;

  const handleMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    setIsDragging(true);
    setDragOrigin({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!isDragging) return;
    const nextX = Math.max(-280, Math.min(280, e.clientX - dragOrigin.x));
    const nextY = Math.max(-180, Math.min(180, e.clientY - dragOrigin.y));
    setPan({ x: nextX, y: nextY });
  };

  const handleMouseUp = () => setIsDragging(false);

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const previewPoints = useMemo(() => {
    if (!previewSegment) return [];
    const ids = [
      previewSegment.originId,
      ...previewSegment.waypointIds,
      previewSegment.destinationId,
    ].filter(Boolean);
    return ids
      .map((id) => hubMap.get(id))
      .filter((h): h is HubNode => Boolean(h))
      .map((h) => ({ x: h.x, y: h.y }));
  }, [previewSegment, hubMap]);

  return (
    <div
      className={`relative w-full ${heightClass} rq-card rounded-xl overflow-hidden select-none`}
    >
      {/* Top-left floating map controls */}
      <div className="absolute top-3.5 left-3.5 z-20 flex items-center gap-2">
        <div className="flex items-center bg-white/95 dark:bg-[#111827]/95 backdrop-blur-sm border border-slate-200 dark:border-slate-700 rounded-lg p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setShowCorridors((v) => !v)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              showCorridors
                ? 'bg-blue-600/15 text-blue-700 dark:text-cyan-300'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Compass className="w-3.5 h-3.5 text-blue-600 dark:text-cyan-400" />
            <span>Corridors</span>
          </button>
          <button
            type="button"
            onClick={() => setShowWeatherLayer((v) => !v)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              showWeatherLayer
                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span>Weather &amp; Advisories</span>
          </button>
          <button
            type="button"
            onClick={() => setShowHubLabels((v) => !v)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              showHubLabels
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Hub Labels</span>
          </button>
        </div>
      </div>

      {/* Top-right zoom controls */}
      <div className="absolute top-3.5 right-3.5 z-20 flex items-center gap-1 bg-white/95 dark:bg-[#111827]/95 backdrop-blur-sm border border-slate-200 dark:border-slate-700 rounded-lg p-1 shadow-sm">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.2).toFixed(2))))}
          title="Zoom in"
          className="p-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <span className="px-1.5 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.2).toFixed(2))))}
          title="Zoom out"
          className="p-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={resetView}
          title="Reset map viewport"
          className="p-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors"
        >
          {zoom === 1 && pan.x === 0 && pan.y === 0 ? (
            <Maximize2 className="w-4 h-4" />
          ) : (
            <Minimize2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          )}
        </button>
      </div>

      {/* Interactive SVG Continental Map */}
      <svg
        viewBox="0 0 1000 560"
        className={`w-full h-full ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        <defs>
          <pattern id="map-grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path
              d="M 40 0 L 0 0 0 40"
              fill="none"
              className="stroke-slate-200 dark:stroke-slate-800/70"
              strokeWidth="0.8"
            />
          </pattern>
          <radialGradient id="advisory-wind" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.28" />
            <stop offset="70%" stopColor="#F59E0B" stopOpacity="0.10" />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="advisory-traffic" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#E11D48" stopOpacity="0.22" />
            <stop offset="70%" stopColor="#E11D48" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#E11D48" stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect width="1000" height="560" className="fill-[#DCE5F2] dark:fill-[#0B1120]" />
        <rect width="1000" height="560" fill="url(#map-grid)" />

        <g
          transform={`translate(${500 + pan.x}, ${280 + pan.y}) scale(${zoom}) translate(-500, -280)`}
        >
          {/* Continental Landmass Polygon */}
          <path
            d="M 108 58 L 285 60 L 495 58 L 620 82 L 735 126 L 845 104 L 912 115 L 928 158 L 882 212 L 856 266 L 818 354 L 832 456 L 810 502 L 774 478 L 758 418 L 692 414 L 628 424 L 560 442 L 498 486 L 456 472 L 418 422 L 348 410 L 252 406 L 178 386 L 122 330 L 88 242 L 96 135 Z"
            className="fill-[#F8FAFC] dark:fill-[#152033] stroke-slate-300 dark:stroke-slate-700"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />

          {/* Regional Dividers */}
          <path
            d="M 270 62 L 270 404 M 525 60 L 525 456 M 740 126 L 740 416 M 270 282 L 836 282"
            fill="none"
            className="stroke-slate-100 dark:stroke-slate-800"
            strokeWidth="1.25"
            strokeDasharray="6 6"
          />

          {showWeatherLayer && (
            <g>
              <circle cx="448" cy="224" r="56" fill="url(#advisory-wind)" />
              <text
                x="448"
                y="218"
                textAnchor="middle"
                className="fill-amber-700 dark:fill-amber-400 text-[9.5px] font-medium"
              >
                High Wind I-80
              </text>
              <circle cx="556" cy="356" r="46" fill="url(#advisory-traffic)" />
              <text
                x="556"
                y="352"
                textAnchor="middle"
                className="fill-rose-700 dark:fill-rose-400 text-[9.5px] font-medium"
              >
                I-30 Work Zone
              </text>
            </g>
          )}

          {showCorridors &&
            CORRIDOR_BACKBONES.map(([fromId, toId]) => {
              const from = hubMap.get(fromId);
              const to = hubMap.get(toId);
              if (!from || !to) return null;
              return (
                <line
                  key={`${fromId}-${toId}`}
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  className="stroke-slate-200 dark:stroke-slate-700/70"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              );
            })}

          {routes.map((route) => {
            const stopHubs = [route.originId, ...route.waypointIds, route.destinationId]
              .map((id) => hubMap.get(id))
              .filter((h): h is HubNode => Boolean(h));

            if (stopHubs.length < 2) return null;

            const isSelected = route.id === selectedRouteId;
            const strokeColor = getRouteStrokeColor(route.status);
            const pathD = stopHubs
              .map((h, idx) => `${idx === 0 ? 'M' : 'L'} ${h.x} ${h.y}`)
              .join(' ');
            const vehiclePos = interpolatePolyline(stopHubs, route.progressPct);

            return (
              <g
                key={route.id}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectRoute(route.id);
                }}
                className="cursor-pointer"
              >
                <path d={pathD} fill="none" stroke="transparent" strokeWidth="14" />
                <path
                  d={pathD}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={isSelected ? 4 : 2.25}
                  strokeOpacity={selectedRouteId && !isSelected ? 0.3 : 0.92}
                  strokeDasharray={route.status === 'Scheduled' ? '6 5' : undefined}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {route.progressPct > 0 && route.progressPct < 100 && (
                  <g transform={`translate(${vehiclePos.x}, ${vehiclePos.y})`}>
                    <circle
                      r={isSelected ? 11 : 8}
                      className="fill-white dark:fill-slate-900"
                      stroke={strokeColor}
                      strokeWidth={isSelected ? 2.5 : 2}
                    />
                    <circle r={isSelected ? 4.5 : 3.5} fill={strokeColor} />
                    {isSelected && (
                      <g transform="translate(0, -18)">
                        <rect
                          x="-34"
                          y="-11"
                          width="68"
                          height="18"
                          rx="4"
                          className="fill-slate-900 dark:fill-blue-600"
                        />
                        <text
                          x="0"
                          y="1"
                          textAnchor="middle"
                          className="fill-white font-mono text-[9.5px] font-medium"
                        >
                          {route.vehicleId}
                        </text>
                      </g>
                    )}
                  </g>
                )}
              </g>
            );
          })}

          {previewPoints.length >= 2 && (
            <g>
              <path
                d={previewPoints
                  .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
                  .join(' ')}
                fill="none"
                stroke="#0D9488"
                strokeWidth="4"
                strokeDasharray="8 5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          )}

          {hubs.map((hub) => {
            const colors = getHubColors(hub.category);
            const isSelectedHub = selectedHubId === hub.id;
            const isHovered = hoveredHubId === hub.id;
            const isPartOfSelectedRoute =
              selectedRoute &&
              (selectedRoute.originId === hub.id ||
                selectedRoute.destinationId === hub.id ||
                selectedRoute.waypointIds.includes(hub.id));

            return (
              <g
                key={hub.id}
                transform={`translate(${hub.x}, ${hub.y})`}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredHubId(hub.id)}
                onMouseLeave={() => setHoveredHubId(null)}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectHub?.(hub.id);
                }}
              >
                {(isSelectedHub || isPartOfSelectedRoute || isHovered) && (
                  <circle r="16" fill={colors.fill} fillOpacity="0.18" />
                )}
                <circle
                  r={isSelectedHub || isPartOfSelectedRoute ? 9.5 : 7.5}
                  className="fill-white dark:fill-slate-900"
                  stroke={colors.fill}
                  strokeWidth="2.5"
                />
                <circle r="3.5" fill={colors.fill} />

                {showHubLabels && (
                  <g transform="translate(0, 20)">
                    <text
                      textAnchor="middle"
                      className="fill-slate-800 dark:fill-slate-100 font-semibold text-[10.5px] stroke-white dark:stroke-slate-900"
                      style={{ paintOrder: 'stroke', strokeWidth: 3 }}
                    >
                      {hub.city}
                    </text>
                    <text
                      y="11"
                      textAnchor="middle"
                      className="fill-slate-500 dark:fill-slate-400 font-mono text-[8.5px] stroke-white dark:stroke-slate-900"
                      style={{ paintOrder: 'stroke', strokeWidth: 2.5 }}
                    >
                      {hub.code}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </g>
      </svg>

      {/* Bottom-left Map Legend */}
      <div className="absolute bottom-3.5 left-3.5 z-20 flex items-center gap-4 bg-white/95 dark:bg-[#111827]/95 backdrop-blur-sm border border-slate-200 dark:border-slate-700 rounded-lg px-3.5 py-2 text-xs text-slate-600 dark:text-slate-300 shadow-sm">
        <span className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200">
          <Navigation className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
          En Route
        </span>
        <span className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          On Schedule
        </span>
        <span className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200">
          <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
          Delayed
        </span>
        <span className="text-slate-300 dark:text-slate-700">|</span>
        <span className="flex items-center gap-1.5">
          <Anchor className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
          Port
        </span>
        <span className="flex items-center gap-1.5">
          <Snowflake className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
          Cold-Chain
        </span>
        <span className="flex items-center gap-1.5">
          <Train className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
          Rail
        </span>
        <span className="flex items-center gap-1.5">
          <Warehouse className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
          Depot
        </span>
      </div>

      {/* Bottom-right Hovered Hub or Selected Route Floating Card */}
      {(hoveredHub || selectedRoute) && (
        <div className="absolute bottom-3.5 right-3.5 z-20 w-76 bg-white/95 dark:bg-[#111827]/95 backdrop-blur-sm border border-slate-200 dark:border-slate-700 rounded-lg p-3.5 shadow-md">
          {hoveredHub ? (
            (() => {
              const Icon = getHubIcon(hoveredHub.category);
              const colors = getHubColors(hoveredHub.category);
              return (
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className={`p-1.5 rounded-md ${colors.bg}`}>
                        <Icon className={`w-4 h-4 ${colors.text}`} />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-slate-900 dark:text-white">
                          {hoveredHub.city}, {hoveredHub.state}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {hoveredHub.code} · {hoveredHub.category}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-white">
                      {hoveredHub.utilizationPct}% cap
                    </span>
                  </div>
                  <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-2 text-[11px]">
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">
                        Active Docks
                      </span>
                      <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
                        {hoveredHub.activeDocks}/{hoveredHub.dockDoors}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">
                        Turnaround
                      </span>
                      <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
                        {hoveredHub.turnaroundMinutes}m
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">
                        Daily Tons
                      </span>
                      <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
                        {hoveredHub.throughputTons.toLocaleString()}t
                      </span>
                    </div>
                  </div>
                </div>
              );
            })()
          ) : selectedRoute ? (
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-md bg-blue-50 dark:bg-blue-950/60">
                    <Truck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      {selectedRoute.id} · {selectedRoute.corridor}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {selectedRoute.vehicleId} · {selectedRoute.driverName}
                    </p>
                  </div>
                </div>
                <span className="font-mono tabular-nums text-xs font-semibold text-blue-700 dark:text-blue-400">
                  {selectedRoute.progressPct}%
                </span>
              </div>
              <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-2 text-[11px]">
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">
                    Distance
                  </span>
                  <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
                    {selectedRoute.distanceMiles.toLocaleString()} mi
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Load</span>
                  <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
                    {selectedRoute.loadFactorPct}%
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">ETA</span>
                  <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
                    {selectedRoute.etaTime}
                  </span>
                </div>
              </div>
              {selectedRoute.delayReason && (
                <p className="mt-2 text-[11px] text-rose-700 dark:text-rose-400 font-medium">
                  {selectedRoute.delayReason}
                </p>
              )}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
};
