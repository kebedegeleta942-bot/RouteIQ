import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  Fuel,
  Gauge,
  Leaf,
  Snowflake,
  TrendingDown,
  Truck,
  Zap,
} from 'lucide-react';
import {
  CorridorMetric,
  DailyPerformancePoint,
  FreightRoute,
  TimeframeOption,
} from '../types/routeiq';

interface CostAndEfficiencyChartProps {
  data: DailyPerformancePoint[];
  timeframe: TimeframeOption;
}

export const CostAndEfficiencyChart: React.FC<CostAndEfficiencyChartProps> = ({
  data,
  timeframe,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 760;
  const height = 250;
  const padLeft = 48;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 34;

  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const minVal = 1.65;
  const maxVal = 2.2;

  const getX = (idx: number) =>
    data.length <= 1 ? padLeft : padLeft + (idx / (data.length - 1)) * innerW;

  const getY = (val: number) =>
    padTop + ((maxVal - val) / (maxVal - minVal)) * innerH;

  const optimizedPath = data
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${getX(i)} ${getY(pt.fuelCostPerMile)}`)
    .join(' ');

  const baselinePath = data
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${getX(i)} ${getY(pt.baselineCostPerMile)}`)
    .join(' ');

  const areaPath =
    data.length > 0
      ? `${optimizedPath} L ${getX(data.length - 1)} ${padTop + innerH} L ${getX(0)} ${
          padTop + innerH
        } Z`
      : '';

  const activePoint = hoveredIdx !== null ? data[hoveredIdx] : data[data.length - 1];
  const avgSavingsPerMile =
    data.reduce((acc, pt) => acc + (pt.baselineCostPerMile - pt.fuelCostPerMile), 0) /
    Math.max(1, data.length);

  return (
    <div className="rq-card rounded-xl p-5">
      <div className="flex items-start justify-between gap-4 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <TrendingDown className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Fuel &amp; Operating Cost per Mile ({timeframe})
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            RouteIQ dynamic corridor routing vs. static unoptimized dispatch baseline
          </p>
        </div>

        <div className="flex items-center gap-6 text-right">
          <div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
              {hoveredIdx !== null ? `Selected (${activePoint.label})` : 'Latest Optimized'}
            </span>
            <span className="font-mono tabular-nums text-base font-semibold text-blue-700 dark:text-blue-400">
              ${activePoint.fuelCostPerMile.toFixed(2)}/mi
            </span>
          </div>
          <div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
              Avg. Savings
            </span>
            <span className="font-mono tabular-nums text-base font-semibold text-emerald-700 dark:text-emerald-400">
              -${avgSavingsPerMile.toFixed(2)}/mi
            </span>
          </div>
          <div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
              On-Time Rate
            </span>
            <span className="font-mono tabular-nums text-base font-semibold text-slate-900 dark:text-white">
              {activePoint.onTimeRate.toFixed(1)}%
            </span>
          </div>
        </div>
      </div>

      <div className="relative">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-[230px] overflow-visible">
          <defs>
            <linearGradient id="costAreaFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2563EB" stopOpacity="0.20" />
              <stop offset="100%" stopColor="#2563EB" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {[1.7, 1.85, 2.0, 2.15].map((tick) => {
            const y = getY(tick);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  className="stroke-slate-200 dark:stroke-slate-800"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 dark:fill-slate-500 font-mono text-[10.5px]"
                >
                  ${tick.toFixed(2)}
                </text>
              </g>
            );
          })}

          <path
            d={baselinePath}
            fill="none"
            stroke="#94A3B8"
            strokeWidth="2"
            strokeDasharray="5 5"
          />

          <path d={areaPath} fill="url(#costAreaFill)" />
          <path
            d={optimizedPath}
            fill="none"
            stroke="#2563EB"
            strokeWidth="2.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {data.map((pt, idx) => {
            const cx = getX(idx);
            const cyOpt = getY(pt.fuelCostPerMile);
            const cyBase = getY(pt.baselineCostPerMile);
            const isActive = hoveredIdx === idx;
            const colWidth = innerW / Math.max(1, data.length);

            return (
              <g
                key={pt.label}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <rect
                  x={cx - colWidth / 2}
                  y={padTop}
                  width={colWidth}
                  height={innerH}
                  fill="transparent"
                />
                {isActive && (
                  <line
                    x1={cx}
                    y1={padTop}
                    x2={cx}
                    y2={padTop + innerH}
                    className="stroke-slate-300 dark:stroke-slate-700"
                    strokeWidth="1.25"
                  />
                )}
                <circle
                  cx={cx}
                  cy={cyBase}
                  r={isActive ? 4.5 : 3}
                  fill="#94A3B8"
                  className="stroke-white dark:stroke-slate-900"
                  strokeWidth="1.5"
                />
                <circle
                  cx={cx}
                  cy={cyOpt}
                  r={isActive ? 6 : 4}
                  fill="#2563EB"
                  className="stroke-white dark:stroke-slate-900"
                  strokeWidth="2"
                />
                <text
                  x={cx}
                  y={height - 8}
                  textAnchor="middle"
                  className={`font-mono text-[11px] ${
                    isActive
                      ? 'fill-slate-900 dark:fill-white font-semibold'
                      : 'fill-slate-500 dark:fill-slate-400'
                  }`}
                >
                  {pt.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="mt-2 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-5">
          <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300 font-medium">
            <span className="w-3 h-0.5 bg-blue-600 inline-block" />
            RouteIQ Optimized ($/mi)
          </span>
          <span className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
            <span className="w-3 h-0.5 border-t-2 border-dashed border-slate-400 inline-block" />
            Historical Static Baseline ($/mi)
          </span>
        </div>
        <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
          {activePoint.completedShipments.toLocaleString()} shipments ·{' '}
          {activePoint.fleetUtilizationPct}% fleet utilization
        </span>
      </div>
    </div>
  );
};

interface CorridorComparisonPanelProps {
  corridors: CorridorMetric[];
}

export const CorridorComparisonPanel: React.FC<CorridorComparisonPanelProps> = ({
  corridors,
}) => {
  return (
    <div className="rq-card rounded-xl p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-violet-600 dark:text-violet-400" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Corridor On-Time &amp; Efficiency Benchmark
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Active freight lane reliability, average cruise speed, and congestion state
          </p>
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
          {corridors.length} primary corridors
        </span>
      </div>

      <div className="space-y-3.5">
        {corridors.map((c) => {
          const barColor =
            c.onTimePct >= 96
              ? 'bg-emerald-500'
              : c.onTimePct >= 92
                ? 'bg-blue-600'
                : 'bg-amber-500';

          const congestionTextColor =
            c.congestionLevel === 'Low'
              ? 'text-emerald-700 dark:text-emerald-400'
              : c.congestionLevel === 'Moderate'
                ? 'text-amber-700 dark:text-amber-400'
                : 'text-rose-700 dark:text-rose-400';

          return (
            <div
              key={c.corridor}
              className="grid grid-cols-12 items-center gap-4 py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-none"
            >
              <div className="col-span-4">
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  {c.corridor}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {c.region} · {c.activeRoutes} active routes
                </p>
              </div>

              <div className="col-span-4">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-slate-500 dark:text-slate-400">
                    On-Time Delivery
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                    {c.onTimePct.toFixed(1)}%
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${barColor}`}
                    style={{ width: `${c.onTimePct}%` }}
                  />
                </div>
              </div>

              <div className="col-span-2 text-right">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                  Cost / Speed
                </span>
                <span className="font-mono tabular-nums text-xs font-medium text-slate-900 dark:text-slate-200">
                  ${c.costPerMile.toFixed(2)} · {c.avgSpeedMph} mph
                </span>
              </div>

              <div className="col-span-2 text-right">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                  Congestion
                </span>
                <span className={`text-xs font-semibold ${congestionTextColor}`}>
                  {c.congestionLevel}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface FleetCompositionPanelProps {
  routes: FreightRoute[];
}

export const FleetCompositionPanel: React.FC<FleetCompositionPanelProps> = ({
  routes,
}) => {
  const categories = [
    {
      type: 'Class 8 Tractor' as const,
      icon: Truck,
      iconColor: 'text-blue-600 dark:text-blue-400',
      iconBg: 'bg-blue-50 dark:bg-blue-950/50',
      barColor: 'bg-blue-600',
    },
    {
      type: 'Refrigerated Van' as const,
      icon: Snowflake,
      iconColor: 'text-teal-600 dark:text-teal-400',
      iconBg: 'bg-teal-50 dark:bg-teal-950/50',
      barColor: 'bg-teal-600',
    },
    {
      type: 'Electric Box' as const,
      icon: Zap,
      iconColor: 'text-emerald-600 dark:text-emerald-400',
      iconBg: 'bg-emerald-50 dark:bg-emerald-950/50',
      barColor: 'bg-emerald-600',
    },
    {
      type: 'Flatbed Carrier' as const,
      icon: Gauge,
      iconColor: 'text-amber-600 dark:text-amber-400',
      iconBg: 'bg-amber-50 dark:bg-amber-950/50',
      barColor: 'bg-amber-500',
    },
  ];

  const total = Math.max(1, routes.length);
  const avgLoad = Math.round(
    routes.reduce((sum, r) => sum + r.loadFactorPct, 0) / total
  );
  const avgMpg = (routes.reduce((sum, r) => sum + r.mpg, 0) / total).toFixed(1);

  return (
    <div className="rq-card rounded-xl p-5 flex flex-col justify-between h-full">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <Activity className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Fleet Mix &amp; Capacity
          </h3>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
          Active unit classes assigned across corridors
        </p>

        <div className="space-y-4">
          {categories.map((cat) => {
            const matching = routes.filter((r) => r.vehicleType === cat.type);
            const pct = Math.round((matching.length / total) * 100);
            const Icon = cat.icon;
            const avgClassLoad =
              matching.length > 0
                ? Math.round(
                    matching.reduce((s, r) => s + r.loadFactorPct, 0) / matching.length
                  )
                : 0;

            return (
              <div key={cat.type}>
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2.5">
                    <div className={`p-1.5 rounded-md ${cat.iconBg}`}>
                      <Icon className={`w-4 h-4 ${cat.iconColor}`} />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-slate-900 dark:text-white">
                        {cat.type}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {matching.length} units · {avgClassLoad}% avg load
                      </p>
                    </div>
                  </div>
                  <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-white">
                    {pct}%
                  </span>
                </div>
                <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${cat.barColor}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/50">
            <Leaf className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
              Fleet Economy
            </span>
            <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-white">
              {avgMpg} MPG eq.
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/50">
            <Fuel className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
              Avg Load Factor
            </span>
            <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-white">
              {avgLoad}%
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
