import React, { useState } from 'react';

/* Small dependency-free SVG chart kit. All charts take real values from callers. */

export const Sparkline: React.FC<{ values: number[]; color: string; height?: number }> = ({ values, color, height = 26 }) => {
  if (values.length < 2) return <div style={{ height }} />;
  const w = 100;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * w},${height - 3 - ((v - min) / span) * (height - 6)}`);
  const area = `M 0 ${height} L ${pts.join(' L ')} L ${w} ${height} Z`;
  return (
    <svg viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" className="w-full" style={{ height }} aria-hidden="true">
      <path d={area} fill={color} fillOpacity="0.14" />
      <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth="1.6" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
};

export interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

export const DonutChart: React.FC<{
  slices: DonutSlice[];
  size?: number;
  centerLabel: string;
  centerValue: string;
  onSliceClick?: (label: string) => void;
}> = ({ slices, size = 172, centerLabel, centerValue, onSliceClick }) => {
  const [hover, setHover] = useState<string | null>(null);
  const total = slices.reduce((s, x) => s + x.value, 0) || 1;
  const r = size / 2 - 14;
  const c = 2 * Math.PI * r;
  let offset = 0;
  const active = slices.find((s) => s.label === hover);
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${centerLabel} distribution`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" className="stroke-slate-200 dark:stroke-slate-800" strokeWidth="16" />
        {slices.map((s) => {
          const len = (s.value / total) * c;
          const el = (
            <circle
              key={s.label}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={s.color}
              strokeWidth={hover === s.label ? 20 : 16}
              strokeDasharray={`${Math.max(0, len - 2)} ${c - Math.max(0, len - 2)}`}
              strokeDashoffset={-offset}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
              className="transition-all duration-200 cursor-pointer"
              onMouseEnter={() => setHover(s.label)}
              onMouseLeave={() => setHover(null)}
              onClick={() => onSliceClick?.(s.label)}
            />
          );
          offset += len;
          return el;
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <span className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">{active ? active.value : centerValue}</span>
        <span className="text-[11px] text-slate-500 dark:text-slate-400 text-center px-6 leading-tight">{active ? active.label : centerLabel}</span>
      </div>
    </div>
  );
};

export interface StackedSeries {
  key: string;
  label: string;
  color: string;
}

export const StackedBars: React.FC<{
  data: Array<Record<string, number | string>>;
  series: StackedSeries[];
  labelKey: string;
  height?: number;
  format: (n: number) => string;
}> = ({ data, series, labelKey, height = 190, format }) => {
  const [hover, setHover] = useState<number | null>(null);
  const totals = data.map((d) => series.reduce((s, x) => s + (Number(d[x.key]) || 0), 0));
  const max = Math.max(1, ...totals);
  const W = 640;
  const pad = { l: 8, r: 8, t: 10, b: 22 };
  const bw = (W - pad.l - pad.r) / data.length;
  const every = data.length > 14 ? 3 : 1;
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${height}`} className="w-full" style={{ height }} role="img" aria-label="Cost trend">
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <line key={f} x1={pad.l} x2={W - pad.r} y1={pad.t + (1 - f) * (height - pad.t - pad.b)} y2={pad.t + (1 - f) * (height - pad.t - pad.b)} className="stroke-slate-200 dark:stroke-slate-800" strokeDasharray="3 4" />
        ))}
        {data.map((d, i) => {
          let y = height - pad.b;
          return (
            <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={pad.l + i * bw} y={pad.t} width={bw} height={height - pad.t - pad.b} fill="transparent" />
              {series.map((s) => {
                const h = ((Number(d[s.key]) || 0) / max) * (height - pad.t - pad.b);
                y -= h;
                return <rect key={s.key} x={pad.l + i * bw + bw * 0.18} y={y} width={bw * 0.64} height={Math.max(0, h)} rx="1.5" fill={s.color} opacity={hover === null || hover === i ? 1 : 0.45} />;
              })}
              {i % every === 0 && (
                <text x={pad.l + i * bw + bw / 2} y={height - 6} textAnchor="middle" className="fill-slate-500 dark:fill-slate-400" style={{ fontSize: 9 }}>
                  {String(d[labelKey])}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <div className="absolute top-1 right-1 rq-card-elevated rounded-lg px-3 py-2 text-[11px] shadow-lg">
          <p className="font-semibold text-slate-900 dark:text-white mb-1">{String(data[hover][labelKey])}</p>
          {series.map((s) => (
            <p key={s.key} className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <span className="w-2 h-2 rounded-sm" style={{ background: s.color }} />
              {s.label}: <span className="font-mono tabular-nums">{format(Number(data[hover][s.key]) || 0)}</span>
            </p>
          ))}
        </div>
      )}
    </div>
  );
};

export const HBar: React.FC<{ label: string; value: number; max: number; color: string; right?: string }> = ({ label, value, max, color, right }) => (
  <div>
    <div className="flex items-center justify-between text-xs mb-1">
      <span className="font-medium text-slate-700 dark:text-slate-300">{label}</span>
      <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">{right ?? value}</span>
    </div>
    <div className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, (value / Math.max(1, max)) * 100)}%`, background: color }} />
    </div>
  </div>
);
