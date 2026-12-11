import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  DollarSign,
  Flame,
  Fuel,
  Gauge,
  TrendingUp,
  Zap,
} from 'lucide-react';
import {
  EnergyFuelGrade,
  FleetVehicle,
  FuelTransaction,
  HybridVehicleEnergyRecord,
} from '../../types/routeiq';
import { ASSET_IMAGES, CngRefuelingVisual } from '../FleetVisuals';

// -----------------------------------------------------------------------------
// 1. OVERVIEW DASHBOARD CHARTS (Distribution + 6 Analytics Charts)
// -----------------------------------------------------------------------------
interface EnergyDashboardChartsProps {
  vehicles: FleetVehicle[];
  transactions: FuelTransaction[];
}

const MONTHLY_LABELS = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHLY_FUEL_LITERS = [18400, 19150, 17820, 18940, 18100, 17420];
const MONTHLY_ELEC_KWH = [1420, 1680, 1940, 2290, 2610, 2940];
const MONTHLY_EXPENSES_USD = [19240, 20180, 18960, 20340, 19620, 18890];
const MONTHLY_MPG_TREND = [7.1, 7.2, 7.4, 7.3, 7.6, 7.8];
const MONTHLY_EV_SESSIONS = [42, 51, 59, 68, 79, 92];

export const EnergyDashboardCharts: React.FC<EnergyDashboardChartsProps> = ({
  vehicles,
  transactions,
}) => {
  const distribution = useMemo(() => {
    const counts = {
      Petrol: 0,
      Diesel: 0,
      Hybrid: 0,
      Electric: 0,
      Gas: 0,
    };
    vehicles.forEach((v) => {
      if (v.fuelType === 'Petrol' || v.fuelType === 'Gasoline') counts.Petrol += 1;
      else if (v.fuelType === 'Diesel') counts.Diesel += 1;
      else if (v.fuelType === 'Hybrid') counts.Hybrid += 1;
      else if (v.fuelType === 'Electric') counts.Electric += 1;
      else counts.Gas += 1;
    });
    const total = Math.max(1, vehicles.length);
    return [
      { label: 'Diesel', count: counts.Diesel, pct: Math.round((counts.Diesel / total) * 100), color: '#F59E0B' },
      { label: 'Electric', count: counts.Electric, pct: Math.round((counts.Electric / total) * 100), color: '#06B6D4' },
      { label: 'Hybrid', count: counts.Hybrid, pct: Math.round((counts.Hybrid / total) * 100), color: '#8B5CF6' },
      { label: 'Petrol', count: counts.Petrol, pct: Math.round((counts.Petrol / total) * 100), color: '#3B82F6' },
      { label: 'LPG / CNG', count: counts.Gas, pct: Math.round((counts.Gas / total) * 100), color: '#10B981' },
    ];
  }, [vehicles]);

  const costPerVehicle = useMemo(() => {
    const map = new Map<string, number>();
    transactions.forEach((tx) => {
      map.set(tx.vehicleId, (map.get(tx.vehicleId) ?? 0) + tx.totalCostUsd);
    });
    return Array.from(map.entries())
      .map(([id, cost]) => ({ id, cost }))
      .sort((a, b) => b.cost - a.cost)
      .slice(0, 6);
  }, [transactions]);

  const maxVehicleCost = Math.max(100, ...costPerVehicle.map((v) => v.cost));

  // Donut arc calculation
  const donutSegments = useMemo(() => {
    const total = Math.max(
      1,
      distribution.reduce((s, d) => s + d.count, 0)
    );
    const radius = 56;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;
    return distribution.map((d) => {
      const length = (d.count / total) * circumference;
      const seg = { ...d, length, offset, circumference };
      offset += length;
      return seg;
    });
  }, [distribution]);

  const renderLineSvg = (
    values: number[],
    stroke: string,
    gradId: string,
    unitSuffix: string
  ) => {
    const w = 340;
    const h = 112;
    const px = 14;
    const py = 14;
    const min = Math.min(...values) * 0.92;
    const max = Math.max(...values) * 1.04;
    const pts = values.map((v, i) => {
      const x = px + (i / (values.length - 1)) * (w - px * 2);
      const y = h - py - ((v - min) / Math.max(0.1, max - min)) * (h - py * 2);
      return { x, y, v, label: MONTHLY_LABELS[i] };
    });
    const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const area = `${d} L ${pts[pts.length - 1].x.toFixed(1)} ${h - py} L ${pts[0].x.toFixed(1)} ${h - py} Z`;
    return (
      <svg viewBox={`0 0 ${w} ${h + 18}`} className="w-full h-36 overflow-visible">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity="0.32" />
            <stop offset="100%" stopColor={stroke} stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path d={area} fill={`url(#${gradId})`} />
        <path d={d} fill="none" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
        {pts.map((p) => (
          <g key={p.label}>
            <circle cx={p.x} cy={p.y} r="3.5" fill={stroke} stroke="#0B1120" strokeWidth="1.5" />
            <text x={p.x} y={h + 10} textAnchor="middle" className="fill-slate-400 font-mono text-[9.5px]">
              {p.label}
            </text>
            <title>{`${p.label}: ${p.v.toLocaleString()}${unitSuffix}`}</title>
          </g>
        ))}
      </svg>
    );
  };

  return (
    <div className="space-y-6">
      {/* Vehicle Energy Distribution + Cost per Vehicle */}
      <div className="grid grid-cols-12 gap-6 items-stretch">
        <div className="col-span-5 rq-card rounded-xl p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Vehicle Energy Distribution
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Active fleet breakdown across Petrol, Diesel, Hybrid, Electric, and Gas units
            </p>
          </div>

          <div className="flex items-center gap-6 my-4">
            <div className="relative w-40 h-40 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 150 150" className="w-full h-full -rotate-90">
                <circle
                  cx="75"
                  cy="75"
                  r="56"
                  fill="none"
                  stroke="rgba(148,163,184,0.14)"
                  strokeWidth="16"
                />
                {donutSegments.map((seg) => (
                  <circle
                    key={seg.label}
                    cx="75"
                    cy="75"
                    r="56"
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="16"
                    strokeDasharray={`${seg.length} ${seg.circumference}`}
                    strokeDashoffset={-seg.offset}
                  />
                ))}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
                  {vehicles.length}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">Units</span>
              </div>
            </div>

            <div className="flex-1 space-y-2.5">
              {distribution.map((item) => (
                <div key={item.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-200 flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-xs inline-block"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.label}
                    </span>
                    <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {item.count} ({item.pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-200/70 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${item.pct}%`, backgroundColor: item.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Energy Cost per Vehicle */}
        <div className="col-span-7 rq-card rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Energy Cost per Vehicle
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Cumulative logged fuel and EV charging spend ranked by vehicle unit
              </p>
            </div>
            <span className="font-mono text-xs text-cyan-600 dark:text-cyan-400">
              Top {costPerVehicle.length} Units
            </span>
          </div>

          <div className="space-y-3">
            {costPerVehicle.map((row) => {
              const veh = vehicles.find((v) => v.id === row.id);
              const pct = Math.max(8, Math.round((row.cost / maxVehicleCost) * 100));
              const isEv = veh?.fuelType === 'Electric';
              const isHybrid = veh?.fuelType === 'Hybrid';
              const barColor = isEv
                ? 'from-cyan-500 to-blue-500'
                : isHybrid
                  ? 'from-violet-500 to-blue-500'
                  : 'from-amber-500 to-orange-500';
              return (
                <div key={row.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-800 dark:text-slate-200 font-medium">
                      <span className="font-mono font-semibold">{row.id}</span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {' '}
                        · {veh?.makeModel ?? 'Fleet Unit'} ({veh?.fuelType ?? 'Diesel'})
                      </span>
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                      ${row.cost.toLocaleString()}
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${barColor}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 5 Multi-Energy Trend Charts */}
      <div className="grid grid-cols-3 gap-5">
        <div className="rq-card rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                Monthly Fuel Consumption
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Sample multi-grade liters dispensed
              </p>
            </div>
            <span className="font-mono tabular-nums text-sm font-bold text-amber-500">
              17,420 L
            </span>
          </div>
          {renderLineSvg(MONTHLY_FUEL_LITERS, '#F59E0B', 'fuelTrendGrad', ' L')}
        </div>

        <div className="rq-card rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                Monthly Electricity Consumption
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Depot AC &amp; DC fast charging kWh
              </p>
            </div>
            <span className="font-mono tabular-nums text-sm font-bold text-cyan-500">
              2,940 kWh
            </span>
          </div>
          {renderLineSvg(MONTHLY_ELEC_KWH, '#06B6D4', 'elecTrendGrad', ' kWh')}
        </div>

        <div className="rq-card rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                Monthly Energy Expenses
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Combined fuel &amp; charging spend
              </p>
            </div>
            <span className="font-mono tabular-nums text-sm font-bold text-blue-500">
              $18,890
            </span>
          </div>
          {renderLineSvg(MONTHLY_EXPENSES_USD, '#3B82F6', 'expTrendGrad', ' USD')}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-5">
        <div className="rq-card rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                Fuel Efficiency Trends
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Rolling fleet average economy (MPG equivalent across corridors)
              </p>
            </div>
            <span className="font-mono tabular-nums text-sm font-bold text-emerald-500">
              7.8 MPG
            </span>
          </div>
          {renderLineSvg(MONTHLY_MPG_TREND, '#10B981', 'mpgTrendGrad', ' MPG')}
        </div>

        <div className="rq-card rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                EV Charging Trends
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Monthly completed &amp; active depot EV charging sessions
              </p>
            </div>
            <span className="font-mono tabular-nums text-sm font-bold text-violet-500">
              92 sessions
            </span>
          </div>
          {renderLineSvg(MONTHLY_EV_SESSIONS, '#8B5CF6', 'evTrendGrad', ' sessions')}
        </div>
      </div>
    </div>
  );
};

// -----------------------------------------------------------------------------
// 2. FUEL TYPES VISUAL GALLERY
// -----------------------------------------------------------------------------
interface FuelTypesGallerySectionProps {
  transactions: FuelTransaction[];
  onFilterRecordsByFuel: (fuel: EnergyFuelGrade) => void;
}

export const FuelTypesGallerySection: React.FC<FuelTypesGallerySectionProps> = ({
  transactions,
  onFilterRecordsByFuel,
}) => {
  const fuelSpecs: Array<{
    name: string;
    filterGrade: EnergyFuelGrade;
    category: string;
    description: string;
    supportedTypes: string;
    totalLiters: number;
    avgCostPerLiter: number;
    trendPoints: number[];
    trendLabel: string;
    imageUrl?: string;
    customCng?: boolean;
  }> = useMemo(() => {
    const sumLiters = (grades: EnergyFuelGrade[], fallback: number) => {
      const matched = transactions.filter((t) => grades.includes(t.fuelType));
      const sum = matched.reduce((s, t) => s + (t.litersQuantity ?? t.volumeUnits * 3.785), 0);
      return sum > 0 ? Math.round(sum) : fallback;
    };

    return [
      {
        name: 'Petrol / Gasoline',
        filterGrade: 'Petrol',
        category: 'Spark-Ignition Liquid Fuel',
        description:
          'Standard 87-octane unleaded gasoline powering light courier sedans, municipal support cars, and short-haul city vans.',
        supportedTypes: 'Sedans · Light Courier Vans · Utility Cars',
        totalLiters: sumLiters(['Petrol'], 1840),
        avgCostPerLiter: 0.89,
        trendPoints: [310, 295, 325, 305, 290, 285],
        trendLabel: 'Steady urban usage',
        imageUrl: ASSET_IMAGES.petrolPump,
      },
      {
        name: 'Diesel',
        filterGrade: 'Diesel',
        category: 'Compression-Ignition Heavy Fuel',
        description:
          'Ultra-low sulfur commercial diesel engineered for high-torque Class 8 sleepers, refrigerated trailers, and box cargo carriers.',
        supportedTypes: 'Heavy-Duty Trucks · Reefers · Box Carriers · Pickups',
        totalLiters: sumLiters(['Diesel', 'Ultra-Low Sulfur Diesel'], 12450),
        avgCostPerLiter: 1.03,
        trendPoints: [2240, 2310, 2180, 2290, 2140, 2090],
        trendLabel: '-3.1% route optimization',
        imageUrl: ASSET_IMAGES.dieselRefuel,
      },
      {
        name: 'Premium Petrol',
        filterGrade: 'Premium Petrol',
        category: 'High-Octane Performance Fuel',
        description:
          'High-octane 91–93 detergent gasoline specified for turbocharged command SUVs and high-compression hybrid-electric powertrains.',
        supportedTypes: 'Command SUVs · Executive Sedans · Turbo Hybrids',
        totalLiters: sumLiters(['Premium Petrol'], 920),
        avgCostPerLiter: 1.16,
        trendPoints: [165, 158, 172, 160, 148, 142],
        trendLabel: 'Hybrid offset active',
        imageUrl: ASSET_IMAGES.premiumDispenser,
      },
      {
        name: 'LPG (Autogas)',
        filterGrade: 'LPG',
        category: 'Pressurized Liquefied Petroleum Gas',
        description:
          'Clean-burning propane autogas dispensed via closed-loop locking couplers for regional depot box trucks and warehouse shuttles.',
        supportedTypes: 'Autogas Box Trucks · Terminal Shuttles',
        totalLiters: sumLiters(['LPG'], 1140),
        avgCostPerLiter: 0.72,
        trendPoints: [175, 182, 190, 194, 202, 208],
        trendLabel: '+6.4% depot adoption',
        imageUrl: ASSET_IMAGES.lpgDispenser,
      },
      {
        name: 'CNG (Compressed Natural Gas)',
        filterGrade: 'CNG',
        category: 'High-Pressure Gaseous Fuel (3,600 PSI)',
        description:
          'Compressed methane stored at 3,600 PSI in carbon-composite cylinders for low-particulate medium-duty freight and metro haulers.',
        supportedTypes: 'Medium-Duty Cargo · Regional Linehaul',
        totalLiters: sumLiters(['CNG'], 1380),
        avgCostPerLiter: 0.76,
        trendPoints: [210, 220, 228, 235, 244, 250],
        trendLabel: '+4.8% clean corridor shift',
        customCng: true,
      },
    ];
  }, [transactions]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
            Multi-Fuel Visual Directory
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Dedicated fuel profiles, vehicle compatibility, consumption totals, and average per-liter pricing
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-6">
        {fuelSpecs.map((fuel) => {
          const maxPt = Math.max(...fuel.trendPoints);
          const minPt = Math.min(...fuel.trendPoints) * 0.85;
          const spark = fuel.trendPoints
            .map((v, i) => {
              const x = 4 + (i / (fuel.trendPoints.length - 1)) * 112;
              const y = 28 - ((v - minPt) / Math.max(1, maxPt - minPt)) * 22;
              return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
            })
            .join(' ');

          return (
            <div
              key={fuel.name}
              className="rq-card rounded-2xl overflow-hidden flex flex-col justify-between hover:border-blue-500/45 transition-all"
            >
              <div>
                <div className="relative h-48 w-full overflow-hidden bg-slate-900">
                  {fuel.customCng ? (
                    <CngRefuelingVisual className="w-full h-full" />
                  ) : (
                    <img
                      src={fuel.imageUrl}
                      alt={`${fuel.name} refueling equipment`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  )}
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(11,17,32,0.06) 40%, rgba(11,17,32,0.88) 100%)',
                    }}
                  />
                  <div className="absolute bottom-3 left-4 right-4">
                    <p className="text-[11px] font-mono text-cyan-300 uppercase tracking-wider">
                      {fuel.category}
                    </p>
                    <h4 className="text-lg font-bold text-white mt-0.5">{fuel.name}</h4>
                  </div>
                </div>

                <div className="p-5 space-y-4">
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {fuel.description}
                  </p>

                  <div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Supported Vehicle Types
                    </p>
                    <p className="text-xs font-medium text-slate-900 dark:text-slate-200 mt-0.5">
                      {fuel.supportedTypes}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-200/70 dark:border-slate-700/60">
                    <div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Total Consumption
                      </p>
                      <p className="font-mono tabular-nums text-base font-bold text-slate-900 dark:text-white mt-0.5">
                        {fuel.totalLiters.toLocaleString()} L
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Average Cost
                      </p>
                      <p className="font-mono tabular-nums text-base font-bold text-cyan-600 dark:text-cyan-400 mt-0.5">
                        ${fuel.avgCostPerLiter.toFixed(2)} / L
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between bg-slate-100/40 dark:bg-slate-900/40">
                <div className="flex items-center gap-3">
                  <svg viewBox="0 0 120 32" className="w-24 h-7">
                    <path
                      d={spark}
                      fill="none"
                      stroke="#06B6D4"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {fuel.trendLabel}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onFilterRecordsByFuel(fuel.filterGrade)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline cursor-pointer"
                >
                  <span>Records</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// -----------------------------------------------------------------------------
// 3. ENERGY COST ANALYTICS & MULTI-POWERTRAIN COMPARISON
// -----------------------------------------------------------------------------
interface EnergyCostComparisonSectionProps {
  vehicles: FleetVehicle[];
  transactions: FuelTransaction[];
  hybrids: HybridVehicleEnergyRecord[];
}

export const EnergyCostComparisonSection: React.FC<EnergyCostComparisonSectionProps> = ({
  vehicles,
  transactions,
  hybrids,
}) => {
  const [dateRange, setDateRange] = useState<'30d' | '90d' | 'ytd'>('30d');
  const [vehicleFilter, setVehicleFilter] = useState<string>('ALL');
  const [energyFilter, setEnergyFilter] = useState<
    'All' | 'Petrol' | 'Diesel' | 'Other Fuels' | 'Electric' | 'Hybrid'
  >('All');

  const multiplier = dateRange === '30d' ? 1 : dateRange === '90d' ? 2.85 : 9.4;

  const filteredTx = useMemo(() => {
    return transactions.filter((tx) => {
      if (vehicleFilter !== 'ALL' && tx.vehicleId !== vehicleFilter) return false;
      if (energyFilter === 'Petrol') {
        return tx.fuelType === 'Petrol' || tx.fuelType === 'Premium Petrol';
      }
      if (energyFilter === 'Diesel') {
        return tx.fuelType === 'Diesel' || tx.fuelType === 'Ultra-Low Sulfur Diesel';
      }
      if (energyFilter === 'Other Fuels') {
        return tx.fuelType === 'LPG' || tx.fuelType === 'CNG';
      }
      if (energyFilter === 'Electric') {
        return tx.energyCategory === 'Electricity';
      }
      if (energyFilter === 'Hybrid') {
        return tx.energyCategory === 'Hybrid Fuel' || tx.energyCategory === 'Hybrid Electric';
      }
      return true;
    });
  }, [transactions, vehicleFilter, energyFilter]);

  const expenseBuckets = useMemo(() => {
    const sumFor = (pred: (t: FuelTransaction) => boolean, baseline: number) => {
      const actual = filteredTx.filter(pred).reduce((s, t) => s + t.totalCostUsd, 0);
      return Math.round((actual > 0 ? actual : baseline) * multiplier);
    };

    const petrol = sumFor(
      (t) =>
        (t.fuelType === 'Petrol' || t.fuelType === 'Premium Petrol') &&
        t.energyCategory !== 'Hybrid Fuel',
      40
    );
    const diesel = sumFor(
      (t) => t.fuelType === 'Diesel' || t.fuelType === 'Ultra-Low Sulfur Diesel',
      1499
    );
    const otherFuel = sumFor((t) => t.fuelType === 'LPG' || t.fuelType === 'CNG', 170);
    const evCharging = sumFor((t) => t.energyCategory === 'Electricity', 126);
    const hybrid = Math.round(
      hybrids.reduce((s, h) => s + h.fuelExpenseUsd + h.electricExpenseUsd, 0) * multiplier
    );

    return { petrol, diesel, otherFuel, evCharging, hybrid };
  }, [filteredTx, hybrids, multiplier]);

  const costPerKmRows = useMemo(() => {
    return vehicles.slice(0, 6).map((v) => {
      const basePerKm =
        v.fuelType === 'Electric'
          ? 0.08
          : v.fuelType === 'Hybrid'
            ? 0.14
            : v.fuelType === 'Petrol'
              ? 0.17
              : v.fuelType === 'LPG' || v.fuelType === 'CNG'
                ? 0.21
                : 0.36;
      return {
        id: v.id,
        model: v.makeModel,
        fuelType: v.fuelType,
        costPerKm: basePerKm,
      };
    });
  }, [vehicles]);

  const categoryConsumption = useMemo(() => {
    const groups = [
      { label: 'Heavy-Duty Trucks', energyUnits: 14200, unit: 'L eq.', color: '#F59E0B' },
      { label: 'Cargo & Regional Box', energyUnits: 4680, unit: 'L eq.', color: '#3B82F6' },
      { label: 'Delivery Vans (Diesel & EV)', energyUnits: 3190, unit: 'kWh / L eq.', color: '#06B6D4' },
      { label: 'Hybrid SUVs & Sedans', energyUnits: 1240, unit: 'L + kWh eq.', color: '#8B5CF6' },
      { label: 'Light Courier & Utility', energyUnits: 980, unit: 'L eq.', color: '#10B981' },
    ];
    const maxVal = Math.max(...groups.map((g) => g.energyUnits));
    return groups.map((g) => ({ ...g, pct: Math.round((g.energyUnits / maxVal) * 100) }));
  }, []);

  const comparisonMatrix = [
    {
      powertrain: 'Petrol Vehicles',
      sampleUnits: 'Light courier sedans (e.g. PTL-118)',
      sampleEnergyCost: '$0.17 / km',
      sampleConsumption: '6.5 L / 100 km (36.2 MPG)',
      sampleOpEx: '$285 / month (sample unit)',
      efficiencyRating: '36.2 MPG baseline',
      maintenanceInsight: 'Routine spark plug, oil & intake filter intervals every 10,000 km.',
      color: '#3B82F6',
      barScore: 68,
    },
    {
      powertrain: 'Diesel Vehicles',
      sampleUnits: 'Class 8 tractors & reefers (e.g. TRK-882)',
      sampleEnergyCost: '$0.36 / km',
      sampleConsumption: '31.8 L / 100 km (7.4 MPG)',
      sampleOpEx: '$1,840 / month (sample corridor)',
      efficiencyRating: '7.4 MPG heavy haul',
      maintenanceInsight: 'Includes DEF fluid dosing, DPF regeneration & high-load brake checks.',
      color: '#F59E0B',
      barScore: 44,
    },
    {
      powertrain: 'Hybrid Vehicles',
      sampleUnits: 'Command SUVs & hybrid sedans (e.g. SDN-208)',
      sampleEnergyCost: '$0.14 / km',
      sampleConsumption: '4.9 L + 8.2 kWh / 100 km',
      sampleOpEx: '$215 / month (sample dual-energy)',
      efficiencyRating: '48.0 MPG combined eq.',
      maintenanceInsight: 'Regenerative braking extends pad life; dual cooling loop monitoring.',
      color: '#8B5CF6',
      barScore: 82,
    },
    {
      powertrain: 'Electric Vehicles',
      sampleUnits: 'E-Transit vans & EV sedans (e.g. EV-220, EV-305)',
      sampleEnergyCost: '$0.08 / km',
      sampleConsumption: '28–56 kWh / 100 mi',
      sampleOpEx: '$142 / month (sample depot rate)',
      efficiencyRating: '10.8–112.0 MPGe',
      maintenanceInsight: 'No oil or exhaust service; focus on HV thermal loop & tire wear from torque.',
      color: '#06B6D4',
      barScore: 95,
    },
  ];

  const totalFuelExp = expenseBuckets.petrol + expenseBuckets.diesel + expenseBuckets.otherFuel;
  const totalElecExp = expenseBuckets.evCharging + Math.round(expenseBuckets.hybrid * 0.25);
  const fuelVsElecTotal = Math.max(1, totalFuelExp + totalElecExp);
  const fuelSharePct = Math.round((totalFuelExp / fuelVsElecTotal) * 100);
  const elecSharePct = 100 - fuelSharePct;

  return (
    <div className="space-y-6">
      {/* Filter Toolbar */}
      <div className="rq-card rounded-xl p-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex items-center rq-card-elevated p-1 rounded-lg">
            {(
              [
                { id: '30d', label: '30 Days' },
                { id: '90d', label: 'Quarter (90d)' },
                { id: 'ytd', label: 'Year to Date' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDateRange(opt.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  dateRange === opt.id
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter analytics by vehicle"
            value={vehicleFilter}
            onChange={(e) => setVehicleFilter(e.target.value)}
            className="h-9 px-3 text-xs rq-input rounded-lg"
          >
            <option value="ALL" className="dark:bg-[#111827]">
              All Vehicles ({vehicles.length})
            </option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id} className="dark:bg-[#111827]">
                {v.id} · {v.makeModel}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter analytics by energy type"
            value={energyFilter}
            onChange={(e) => setEnergyFilter(e.target.value as typeof energyFilter)}
            className="h-9 px-3 text-xs rq-input rounded-lg"
          >
            <option value="All" className="dark:bg-[#111827]">All Energy Types</option>
            <option value="Petrol" className="dark:bg-[#111827]">Petrol &amp; Premium</option>
            <option value="Diesel" className="dark:bg-[#111827]">Diesel</option>
            <option value="Other Fuels" className="dark:bg-[#111827]">LPG &amp; CNG</option>
            <option value="Electric" className="dark:bg-[#111827]">EV Electricity</option>
            <option value="Hybrid" className="dark:bg-[#111827]">Hybrid Fleet</option>
          </select>
        </div>

        <span className="text-xs text-slate-500 dark:text-slate-400">
          Sample benchmark &amp; ledger analytics ({dateRange.toUpperCase()})
        </span>
      </div>

      {/* 5 Expense Breakdown Cards */}
      <div className="grid grid-cols-5 gap-4">
        {[
          { label: 'Petrol Expenses', value: expenseBuckets.petrol, sub: 'Standard & Premium', tone: 'rq-kpi-blue', icon: Fuel, color: 'text-blue-500' },
          { label: 'Diesel Expenses', value: expenseBuckets.diesel, sub: 'Heavy corridor ULSD', tone: 'rq-kpi-amber', icon: Flame, color: 'text-amber-500' },
          { label: 'Other Fuel Expenses', value: expenseBuckets.otherFuel, sub: 'LPG & CNG autogas', tone: 'rq-kpi-emerald', icon: Gauge, color: 'text-emerald-500' },
          { label: 'EV Charging Expenses', value: expenseBuckets.evCharging, sub: 'Depot & DC Fast Charge', tone: 'rq-kpi-cyan', icon: Zap, color: 'text-cyan-500' },
          { label: 'Hybrid Energy Expenses', value: expenseBuckets.hybrid, sub: 'Fuel + Grid combined', tone: 'rq-kpi-purple', icon: DollarSign, color: 'text-violet-500' },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className={`${card.tone} rounded-xl p-4`}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  {card.label}
                </span>
                <Icon className={`w-4 h-4 ${card.color}`} />
              </div>
              <p className="font-mono tabular-nums text-xl font-bold text-slate-900 dark:text-white">
                ${card.value.toLocaleString()}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{card.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Fuel vs Electricity + Cost per Kilometer + Category Consumption */}
      <div className="grid grid-cols-12 gap-6 items-stretch">
        <div className="col-span-4 rq-card rounded-xl p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Fuel vs. Electricity Expenses
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Share of total energy expenditure across liquid/gas fuels vs EV charging
            </p>
          </div>

          <div className="my-5 space-y-4">
            <div className="h-5 rounded-full overflow-hidden flex bg-slate-200 dark:bg-slate-800">
              <div
                className="h-full bg-gradient-to-r from-amber-500 to-blue-500"
                style={{ width: `${fuelSharePct}%` }}
              />
              <div
                className="h-full bg-gradient-to-r from-cyan-400 to-emerald-500"
                style={{ width: `${elecSharePct}%` }}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rq-card-elevated rounded-lg p-3">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Liquid &amp; Gas Fuels</p>
                <p className="font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                  ${totalFuelExp.toLocaleString()}
                </p>
                <p className="font-mono text-xs text-amber-500">{fuelSharePct}% of spend</p>
              </div>
              <div className="rq-card-elevated rounded-lg p-3">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Electric Charging</p>
                <p className="font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                  ${totalElecExp.toLocaleString()}
                </p>
                <p className="font-mono text-xs text-cyan-500">{elecSharePct}% of spend</p>
              </div>
            </div>
          </div>
        </div>

        <div className="col-span-4 rq-card rounded-xl p-5">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-1">
            Cost per Kilometer (Sample)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Estimated energy expense per km across representative fleet units
          </p>
          <div className="space-y-3">
            {costPerKmRows.map((row) => (
              <div key={row.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    <span className="font-mono font-semibold">{row.id}</span> · {row.fuelType}
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                    ${row.costPerKm.toFixed(2)}/km
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-blue-500"
                    style={{ width: `${Math.round((row.costPerKm / 0.42) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="col-span-4 rq-card rounded-xl p-5">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-1">
            Consumption by Vehicle Category
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Aggregated sample energy demand by asset class
          </p>
          <div className="space-y-3">
            {categoryConsumption.map((cat) => (
              <div key={cat.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-800 dark:text-slate-200 font-medium">
                    {cat.label}
                  </span>
                  <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    {cat.energyUnits.toLocaleString()} {cat.unit}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${cat.pct}%`, backgroundColor: cat.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ENERGY COMPARISON MATRIX (Petrol vs Diesel vs Hybrid vs Electric) */}
      <div className="rq-card rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700/70 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-cyan-500" />
              <span>Powertrain Energy Comparison (Sample Fleet Benchmarks)</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Side-by-side comparison using RouteIQ sample unit figures across Petrol, Diesel, Hybrid, and Electric vehicles
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
            Sample Dataset · Non-Universal
          </span>
        </div>

        <div className="p-6 grid grid-cols-4 gap-4 border-b border-slate-200/70 dark:border-slate-700/60">
          {comparisonMatrix.map((row) => (
            <div key={row.powertrain} className="rq-card-elevated rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  {row.powertrain}
                </h4>
                <TrendingUp className="w-4 h-4" style={{ color: row.color }} />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{row.sampleUnits}</p>
              <div className="pt-2">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-slate-500 dark:text-slate-400">Sample Efficiency Index</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-white">
                    {row.sampleEnergyCost}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${row.barScore}%`, backgroundColor: row.color }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-100/80 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700/70 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3 px-5">Powertrain Class</th>
                <th className="py-3 px-4">Sample Energy Cost</th>
                <th className="py-3 px-4">Sample Consumption</th>
                <th className="py-3 px-4">Sample Operating Spend</th>
                <th className="py-3 px-4">Energy Efficiency</th>
                <th className="py-3 px-5">Maintenance-Related Energy Insight</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/60 text-xs">
              {comparisonMatrix.map((row) => (
                <tr
                  key={row.powertrain}
                  className="hover:bg-slate-100/70 dark:hover:bg-slate-800/60 transition-colors"
                >
                  <td className="py-3.5 px-5 font-semibold text-slate-900 dark:text-white">
                    {row.powertrain}
                  </td>
                  <td className="py-3.5 px-4 font-mono tabular-nums text-cyan-600 dark:text-cyan-400 font-semibold">
                    {row.sampleEnergyCost}
                  </td>
                  <td className="py-3.5 px-4 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {row.sampleConsumption}
                  </td>
                  <td className="py-3.5 px-4 font-mono tabular-nums text-slate-900 dark:text-white font-semibold">
                    {row.sampleOpEx}
                  </td>
                  <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300">
                    {row.efficiencyRating}
                  </td>
                  <td className="py-3.5 px-5 text-slate-600 dark:text-slate-400 max-w-xs">
                    {row.maintenanceInsight}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
