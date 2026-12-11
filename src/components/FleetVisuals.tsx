import React from 'react';
import { MaintenanceCategory, VehicleCategory } from '../types/routeiq';

export const ASSET_IMAGES = {
  heavyTruck: '/src/assets/images/fleet_heavy_truck_1796929855196.jpg',
  deliveryVan: '/src/assets/images/fleet_delivery_van_1796929856048.jpg',
  pickupUtility: '/src/assets/images/fleet_pickup_utility_1796929855989.jpg',
  suvSedan: '/src/assets/images/fleet_suv_sedan_1796929858361.jpg',
  engineWorkshop: '/src/assets/images/maint_engine_workshop_1796929856270.jpg',
  tireBrake: '/src/assets/images/maint_tire_brake_1796929857505.jpg',
  homeHero: '/src/assets/images/home_hero_fleet_1796933711127.jpg',
  execSedan: '/src/assets/images/home_sedan_exec_1796933711154.jpg',
  cargoBox: '/src/assets/images/home_cargo_box_1796933711951.jpg',
  whyChoose: '/src/assets/images/home_why_choose_1796933712278.jpg',
  industriesHub: '/src/assets/images/home_industries_hub_1796933712780.jpg',
  ctaHighway: '/src/assets/images/home_cta_highway_1796933713717.jpg',
  petrolPump: '/src/assets/images/energy_petrol_pump_1796934525109.jpg',
  dieselRefuel: '/src/assets/images/energy_diesel_refuel_1796934525095.jpg',
  premiumDispenser: '/src/assets/images/energy_premium_dispenser_1796934525678.jpg',
  lpgDispenser: '/src/assets/images/energy_lpg_dispenser_1796934526085.jpg',
  evChargingCar: '/src/assets/images/energy_ev_charging_car_1796934526833.jpg',
  evHubStation: '/src/assets/images/energy_ev_hub_station_1796934527119.jpg',
};

interface VehicleVisualProps {
  category: VehicleCategory;
  customImageUrl?: string;
  alt: string;
  className?: string;
}

export const VehicleVisual: React.FC<VehicleVisualProps> = ({
  category,
  customImageUrl,
  alt,
  className = 'w-full h-44',
}) => {
  if (customImageUrl) {
    return (
      <img
        src={customImageUrl}
        alt={alt}
        referrerPolicy="no-referrer"
        className={`${className} object-cover`}
      />
    );
  }

  // Photo-backed categories
  if (category === 'Heavy-duty trucks') {
    return (
      <img
        src={ASSET_IMAGES.heavyTruck}
        alt={alt}
        referrerPolicy="no-referrer"
        className={`${className} object-cover`}
      />
    );
  }
  if (category === 'Delivery vans' || category === 'Refrigerated trucks') {
    return (
      <img
        src={ASSET_IMAGES.deliveryVan}
        alt={alt}
        referrerPolicy="no-referrer"
        className={`${className} object-cover`}
      />
    );
  }
  if (category === 'Pickup trucks') {
    return (
      <img
        src={ASSET_IMAGES.pickupUtility}
        alt={alt}
        referrerPolicy="no-referrer"
        className={`${className} object-cover`}
      />
    );
  }
  if (category === 'SUVs') {
    return (
      <img
        src={ASSET_IMAGES.suvSedan}
        alt={alt}
        referrerPolicy="no-referrer"
        className={`${className} object-cover`}
      />
    );
  }
  if (category === 'Sedans') {
    return (
      <img
        src={ASSET_IMAGES.execSedan}
        alt={alt}
        referrerPolicy="no-referrer"
        className={`${className} object-cover`}
      />
    );
  }
  if (category === 'Cargo trucks') {
    return (
      <img
        src={ASSET_IMAGES.cargoBox}
        alt={alt}
        referrerPolicy="no-referrer"
        className={`${className} object-cover`}
      />
    );
  }

  // Bespoke technical vector renderings for specialized fleet categories (Buses, Tanker trucks)
  const paletteByCat: Record<
    string,
    { bgFrom: string; bgTo: string; accent: string; body: string; label: string }
  > = {
    Buses: {
      bgFrom: '#111827',
      bgTo: '#1E1B4B',
      accent: '#8B5CF6',
      body: '#6366F1',
      label: 'Transit Shuttle Coach',
    },
    'Tanker trucks': {
      bgFrom: '#0F172A',
      bgTo: '#164E63',
      accent: '#22D3EE',
      body: '#0EA5E9',
      label: 'Liquid Bulk Tanker',
    },
  };

  const p = paletteByCat[category] ?? paletteByCat['Tanker trucks'];

  return (
    <div
      className={`${className} relative overflow-hidden flex items-center justify-center`}
      style={{
        background: `linear-gradient(135deg, ${p.bgFrom} 0%, ${p.bgTo} 100%)`,
      }}
    >
      <svg viewBox="0 0 400 220" className="w-full h-full">
        <defs>
          <pattern id={`grid-${category.replace(/\s+/g, '')}`} width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(148,163,184,0.12)" strokeWidth="0.8" />
          </pattern>
        </defs>
        <rect width="400" height="220" fill={`url(#grid-${category.replace(/\s+/g, '')})`} />
        <line x1="20" y1="172" x2="380" y2="172" stroke="rgba(56,189,248,0.28)" strokeWidth="1.5" />

        {category === 'Buses' && (
          <g>
            <rect x="52" y="68" width="296" height="82" rx="10" fill={p.body} stroke={p.accent} strokeWidth="2" />
            {[72, 120, 168, 216, 264].map((wx) => (
              <rect key={wx} x={wx} y="82" width="40" height="28" rx="4" fill="#0F172A" stroke="#94A3B8" strokeWidth="1" />
            ))}
            <rect x="310" y="82" width="26" height="58" rx="3" fill="#0F172A" stroke={p.accent} strokeWidth="1.2" />
            <circle cx="116" cy="154" r="19" fill="#0B1120" stroke="#94A3B8" strokeWidth="3" />
            <circle cx="116" cy="154" r="8" fill={p.accent} />
            <circle cx="282" cy="154" r="19" fill="#0B1120" stroke="#94A3B8" strokeWidth="3" />
            <circle cx="282" cy="154" r="8" fill={p.accent} />
          </g>
        )}

        {category === 'Tanker trucks' && (
          <g>
            <rect x="56" y="72" width="194" height="68" rx="34" fill="#1E293B" stroke={p.accent} strokeWidth="2.2" />
            <line x1="108" y1="74" x2="108" y2="138" stroke={p.accent} strokeWidth="1.5" strokeOpacity="0.45" />
            <line x1="154" y1="74" x2="154" y2="138" stroke={p.accent} strokeWidth="1.5" strokeOpacity="0.45" />
            <line x1="200" y1="74" x2="200" y2="138" stroke={p.accent} strokeWidth="1.5" strokeOpacity="0.45" />
            <path d="M 256 88 L 308 88 L 328 116 L 328 150 L 256 150 Z" fill={p.body} stroke={p.accent} strokeWidth="2" />
            <path d="M 266 96 L 300 96 L 315 116 L 266 116 Z" fill="#0B1120" />
            <circle cx="108" cy="154" r="18" fill="#0B1120" stroke="#94A3B8" strokeWidth="3" />
            <circle cx="108" cy="154" r="7" fill={p.accent} />
            <circle cx="204" cy="154" r="18" fill="#0B1120" stroke="#94A3B8" strokeWidth="3" />
            <circle cx="204" cy="154" r="7" fill={p.accent} />
            <circle cx="294" cy="154" r="18" fill="#0B1120" stroke="#94A3B8" strokeWidth="3" />
            <circle cx="294" cy="154" r="7" fill={p.accent} />
          </g>
        )}

        <text
          x="24"
          y="34"
          className="fill-slate-300 font-mono text-[10px] tracking-wider uppercase"
        >
          {p.label}
        </text>
      </svg>
    </div>
  );
};

interface MaintenanceVisualProps {
  category: MaintenanceCategory;
  customImageUrl?: string;
  alt: string;
  className?: string;
}

export const MaintenanceComponentVisual: React.FC<MaintenanceVisualProps> = ({
  category,
  customImageUrl,
  alt,
  className = 'w-full h-40',
}) => {
  if (customImageUrl) {
    return (
      <img
        src={customImageUrl}
        alt={alt}
        referrerPolicy="no-referrer"
        className={`${className} object-cover`}
      />
    );
  }

  if (category === 'Engine Maintenance') {
    return (
      <img
        src={ASSET_IMAGES.engineWorkshop}
        alt={alt}
        referrerPolicy="no-referrer"
        className={`${className} object-cover`}
      />
    );
  }

  if (category === 'Tire Maintenance' || category === 'Brake System') {
    return (
      <img
        src={ASSET_IMAGES.tireBrake}
        alt={alt}
        referrerPolicy="no-referrer"
        className={`${className} object-cover`}
      />
    );
  }

  const spec: Record<
    string,
    { bg: string; stroke: string; fill: string; code: string; title: string }
  > = {
    'Transmission & Gearbox': {
      bg: '#131D31',
      stroke: '#8B5CF6',
      fill: '#3B82F6',
      code: 'SYS-TRN-12',
      title: '12-Speed Automated Gearbox Assembly',
    },
    'Electrical System': {
      bg: '#111C2D',
      stroke: '#F59E0B',
      fill: '#06B6D4',
      code: 'SYS-ELC-24V',
      title: '24V Alternator & AGM / HV Battery Bank',
    },
    'Cooling System': {
      bg: '#0E2434',
      stroke: '#06B6D4',
      fill: '#3B82F6',
      code: 'SYS-CLG-RAD',
      title: 'Aluminum Charge-Air Radiator & Pump',
    },
    'Suspension & Steering': {
      bg: '#162033',
      stroke: '#10B981',
      fill: '#3B82F6',
      code: 'SYS-SUS-AIR',
      title: 'Air-Ride Strut & Steering Linkage',
    },
  };

  const cfg = spec[category] ?? spec['Transmission & Gearbox'];

  return (
    <div
      className={`${className} relative overflow-hidden flex items-center justify-center`}
      style={{
        background: `linear-gradient(135deg, #0B1120 0%, ${cfg.bg} 100%)`,
      }}
    >
      <svg viewBox="0 0 360 190" className="w-full h-full">
        <defs>
          <pattern id={`mgrid-${category.replace(/\W+/g, '')}`} width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(148,163,184,0.12)" strokeWidth="0.7" />
          </pattern>
        </defs>
        <rect width="360" height="190" fill={`url(#mgrid-${category.replace(/\W+/g, '')})`} />

        {category === 'Transmission & Gearbox' && (
          <g transform="translate(180, 102)">
            <circle cx="-48" cy="0" r="34" fill="none" stroke={cfg.stroke} strokeWidth="5" strokeDasharray="10 5" />
            <circle cx="-48" cy="0" r="18" fill={cfg.fill} fillOpacity="0.25" stroke={cfg.stroke} strokeWidth="2" />
            <circle cx="16" cy="-8" r="24" fill="none" stroke="#38BDF8" strokeWidth="4" strokeDasharray="8 4" />
            <circle cx="16" cy="-8" r="11" fill="#06B6D4" fillOpacity="0.3" stroke="#38BDF8" strokeWidth="2" />
            <rect x="44" y="-14" width="54" height="16" rx="4" fill="#1E293B" stroke={cfg.stroke} strokeWidth="2" />
          </g>
        )}

        {category === 'Electrical System' && (
          <g transform="translate(180, 100)">
            <rect x="-78" y="-34" width="96" height="68" rx="6" fill="#1E293B" stroke={cfg.stroke} strokeWidth="2" />
            <rect x="-62" y="-44" width="18" height="10" rx="2" fill="#EF4444" />
            <rect x="-14" y="-44" width="18" height="10" rx="2" fill="#3B82F6" />
            <path d="M -32 -14 L -42 4 L -28 4 L -36 22 L -18 -2 L -32 -2 Z" fill="#F59E0B" />
            <circle cx="58" cy="0" r="28" fill="#1E293B" stroke={cfg.fill} strokeWidth="2.5" />
            <circle cx="58" cy="0" r="10" fill={cfg.fill} fillOpacity="0.35" stroke={cfg.fill} strokeWidth="1.5" />
          </g>
        )}

        {category === 'Cooling System' && (
          <g transform="translate(180, 100)">
            <rect x="-86" y="-42" width="124" height="84" rx="6" fill="#1E293B" stroke={cfg.stroke} strokeWidth="2" />
            {[-26, -12, 2, 16, 30].map((yPos) => (
              <line key={yPos} x1="-74" y1={yPos} x2="26" y2={yPos} stroke={cfg.stroke} strokeWidth="2" strokeOpacity="0.65" />
            ))}
            <circle cx="68" cy="0" r="28" fill="#0F172A" stroke="#38BDF8" strokeWidth="2" />
            <path d="M 68 -20 L 74 -4 L 68 0 L 62 -4 Z M 68 20 L 74 4 L 68 0 L 62 4 Z M 48 0 L 64 -6 L 68 0 L 64 6 Z M 88 0 L 72 -6 L 68 0 L 72 6 Z" fill="#06B6D4" />
          </g>
        )}

        {category === 'Suspension & Steering' && (
          <g transform="translate(180, 100)">
            <rect x="-80" y="-44" width="160" height="12" rx="4" fill="#334155" />
            <path d="M -42 -32 L -42 36" stroke="#10B981" strokeWidth="6" strokeLinecap="round" />
            <path d="M -52 -20 L -32 -12 L -52 -4 L -32 4 L -52 12 L -32 20" fill="none" stroke="#38BDF8" strokeWidth="2.5" />
            <path d="M 42 -32 L 42 36" stroke="#10B981" strokeWidth="6" strokeLinecap="round" />
            <path d="M 32 -20 L 52 -12 L 32 -4 L 52 4 L 32 12 L 52 20" fill="none" stroke="#38BDF8" strokeWidth="2.5" />
            <rect x="-72" y="34" width="144" height="10" rx="4" fill="#3B82F6" fillOpacity="0.6" stroke="#60A5FA" strokeWidth="1.5" />
          </g>
        )}

        <text x="16" y="24" className="fill-slate-400 font-mono text-[9.5px]">
          {cfg.code}
        </text>
        <text x="16" y="176" className="fill-slate-200 font-sans text-[11px] font-semibold">
          {cfg.title}
        </text>
      </svg>
    </div>
  );
};

export const CngRefuelingVisual: React.FC<{ className?: string }> = ({
  className = 'w-full h-44',
}) => (
  <div
    className={`${className} relative overflow-hidden flex items-center justify-center`}
    style={{
      background: 'linear-gradient(135deg, #091322 0%, #0F293A 55%, #123B4D 100%)',
    }}
  >
    <svg viewBox="0 0 380 200" className="w-full h-full">
      <defs>
        <pattern id="cngGrid" width="22" height="22" patternUnits="userSpaceOnUse">
          <path d="M 22 0 L 0 0 0 22" fill="none" stroke="rgba(56,189,248,0.1)" strokeWidth="0.7" />
        </pattern>
      </defs>
      <rect width="380" height="200" fill="url(#cngGrid)" />
      {/* High-pressure storage cascade cylinders */}
      <g>
        {[46, 74, 102].map((yPos) => (
          <g key={yPos}>
            <rect x="40" y={yPos} width="106" height="20" rx="10" fill="#172235" stroke="#06B6D4" strokeWidth="1.8" />
            <circle cx="146" cy={yPos + 10} r="4" fill="#38BDF8" />
          </g>
        ))}
        <line x1="150" y1="56" x2="178" y2="56" stroke="#38BDF8" strokeWidth="2" />
        <line x1="150" y1="84" x2="178" y2="84" stroke="#38BDF8" strokeWidth="2" />
        <line x1="150" y1="112" x2="178" y2="112" stroke="#38BDF8" strokeWidth="2" />
        <line x1="178" y1="56" x2="178" y2="132" stroke="#06B6D4" strokeWidth="2.2" />
      </g>
      {/* CNG Dispenser cabinet & pressure gauge */}
      <g>
        <rect x="208" y="34" width="94" height="128" rx="8" fill="#111827" stroke="#3B82F6" strokeWidth="2" />
        <rect x="222" y="48" width="66" height="32" rx="4" fill="#0B1120" stroke="#06B6D4" strokeWidth="1.2" />
        <text x="255" y="68" textAnchor="middle" className="fill-cyan-400 font-mono text-[11px] font-bold">
          3,600 PSI
        </text>
        <circle cx="255" cy="108" r="18" fill="#172235" stroke="#94A3B8" strokeWidth="2" />
        <line x1="255" y1="108" x2="266" y2="97" stroke="#10B981" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M 302 88 Q 344 88 342 138 Q 340 162 314 156" fill="none" stroke="#38BDF8" strokeWidth="3.5" strokeLinecap="round" />
        <rect x="302" y="148" width="22" height="12" rx="3" fill="#06B6D4" />
      </g>
      <text x="20" y="24" className="fill-cyan-300 font-mono text-[10px] tracking-wider uppercase">
        Compressed Natural Gas · 3,600 PSI
      </text>
      <line x1="20" y1="174" x2="360" y2="174" stroke="rgba(56,189,248,0.3)" strokeWidth="1.5" />
    </svg>
  </div>
);

export const EvBatteryPackVisual: React.FC<{
  pct: number;
  capacityKwh: number;
  className?: string;
}> = ({ pct, capacityKwh, className = 'w-full h-24' }) => {
  const tone =
    pct >= 65
      ? { bar: '#10B981', glow: 'rgba(16,185,129,0.25)', label: 'Healthy Charge' }
      : pct >= 30
        ? { bar: '#F59E0B', glow: 'rgba(245,158,11,0.25)', label: 'Moderate Charge' }
        : { bar: '#EF4444', glow: 'rgba(239,68,68,0.25)', label: 'Low Charge' };

  const activeCells = Math.max(1, Math.round((pct / 100) * 10));

  return (
    <div
      className={`${className} rounded-xl border border-slate-300/60 dark:border-slate-700/70 bg-slate-950 p-3 flex items-center justify-between gap-3`}
    >
      <div className="flex items-center gap-1.5 flex-1">
        {Array.from({ length: 10 }).map((_, idx) => {
          const filled = idx < activeCells;
          return (
            <div
              key={idx}
              className="h-9 flex-1 rounded-sm transition-colors"
              style={{
                backgroundColor: filled ? tone.bar : '#1E293B',
                boxShadow: filled ? `0 0 8px ${tone.glow}` : 'none',
              }}
            />
          );
        })}
      </div>
      <div className="text-right shrink-0">
        <p className="font-mono tabular-nums text-sm font-bold text-white">{pct}%</p>
        <p className="font-mono text-[10px] text-slate-400">{capacityKwh} kWh</p>
      </div>
    </div>
  );
};
