import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useFleet } from '../store/fleetStore';
import type { NavSection } from '../types/routeiq';

interface Hit {
  key: string;
  group: string;
  title: string;
  sub: string;
  section: NavSection;
  query: string;
}

interface GlobalSearchProps {
  value: string;
  onChange: (value: string) => void;
  onNavigate: (section: NavSection) => void;
}

/** Searches every shared collection in the fleet store. */
export const GlobalSearch: React.FC<GlobalSearchProps> = ({ value, onChange, onNavigate }) => {
  const { state } = useFleet();
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const hits = useMemo<Hit[]>(() => {
    const q = value.trim().toLowerCase();
    if (q.length < 2) return [];
    const has = (...f: Array<string | undefined>) => f.some((x) => x?.toLowerCase().includes(q));
    const out: Hit[] = [];
    const cap = (n: number, list: Hit[]) => out.push(...list.slice(0, n));
    cap(4, state.vehicles.filter((v) => has(v.id, v.registrationNumber, v.makeModel, v.manufacturer, v.vin)).map((v) => ({ key: v.id, group: 'Vehicles', title: `${v.id} · ${v.manufacturer} ${v.makeModel}`, sub: `${v.registrationNumber} · ${v.status}`, section: 'vehicles', query: v.id })));
    cap(4, state.drivers.filter((d) => has(d.id, d.name, d.phone, d.licenseNumber)).map((d) => ({ key: d.id, group: 'Drivers', title: d.name, sub: `${d.id} · ${d.status}`, section: 'drivers', query: d.name })));
    cap(4, state.deliveries.filter((d) => has(d.id, d.trackingNumber, d.customerName, d.cargoSummary)).map((d) => ({ key: d.id, group: 'Deliveries', title: `${d.id} · ${d.customerName}`, sub: `${d.originCity} → ${d.destinationCity} · ${d.status}`, section: 'deliveries', query: d.id })));
    cap(3, state.dispatches.filter((d) => has(d.id, d.reference)).map((d) => ({ key: d.id, group: 'Dispatches', title: d.reference, sub: `${d.vehicleId} · ${d.status}`, section: 'dispatch', query: d.reference })));
    cap(3, state.routes.filter((r) => has(r.id, r.corridor)).map((r) => ({ key: r.id, group: 'Routes', title: `${r.id} · ${r.corridor}`, sub: `${r.vehicleId} · ${r.status}`, section: 'live-tracking', query: r.id })));
    cap(3, state.maintenanceOrders.filter((m) => has(m.id, m.vehicleId, m.serviceType, m.registrationNumber)).map((m) => ({ key: m.id, group: 'Maintenance', title: `${m.id} · ${m.serviceType}`, sub: `${m.vehicleId} · ${m.priority}`, section: 'maintenance', query: m.id })));
    cap(3, state.fuelTransactions.filter((t) => has(t.id, t.vehicleId, t.stationCity, t.driverName)).map((t) => ({ key: t.id, group: t.fuelType.includes('kWh') ? 'Charging' : 'Fuel', title: `${t.id} · ${t.vehicleId}`, sub: `${t.stationCity} · ${t.fuelType}`, section: 'fuel', query: t.id })));
    cap(3, state.hubs.filter((h) => has(h.id, h.code, h.name, h.city)).map((h) => ({ key: h.id, group: 'Hubs', title: `${h.code} · ${h.name}`, sub: `${h.city} · ${h.category}`, section: 'hubs', query: h.name })));
    return out;
  }, [value, state]);

  useEffect(() => setCursor(0), [hits.length]);

  const pick = (h: Hit) => {
    onChange(h.query);
    onNavigate(h.section);
    setOpen(false);
  };

  const groups = hits.reduce<Record<string, Array<Hit & { idx: number }>>>((acc, h, idx) => {
    (acc[h.group] ||= []).push({ ...h, idx });
    return acc;
  }, {});

  return (
    <div ref={box} className="relative flex-1">
      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        type="text"
        role="combobox"
        aria-expanded={open && value.trim().length >= 2}
        aria-label="Global search"
        value={value}
        onFocus={() => setOpen(true)}
        onChange={(e) => { onChange(e.target.value); setOpen(true); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setCursor((c) => Math.min(hits.length - 1, c + 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setCursor((c) => Math.max(0, c - 1)); }
          if (e.key === 'Enter' && hits[cursor]) pick(hits[cursor]);
          if (e.key === 'Escape') setOpen(false);
        }}
        placeholder="Search vehicles, drivers, deliveries, dispatches, routes, hubs…"
        className="w-full h-9 pl-9 pr-8 text-sm rq-input rounded-lg placeholder:text-slate-400 transition-colors"
      />
      {value && (
        <button type="button" aria-label="Clear search" onClick={() => onChange('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white">
          <X className="w-3.5 h-3.5" />
        </button>
      )}
      {open && value.trim().length >= 2 && (
        <div className="absolute top-full left-0 right-0 mt-2 z-[70] rq-card rounded-xl shadow-2xl max-h-[420px] overflow-y-auto py-2">
          {hits.length === 0 && <p className="px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">No records match “{value}”.</p>}
          {Object.entries(groups).map(([group, items]) => (
            <div key={group}>
              <p className="px-4 pt-2 pb-1 text-[10.5px] uppercase tracking-wider text-slate-500 dark:text-slate-400">{group}</p>
              {items.map((h) => (
                <button key={`${group}-${h.key}`} type="button" onMouseEnter={() => setCursor(h.idx)} onClick={() => pick(h)} className={`w-full text-left px-4 py-1.5 transition-colors ${cursor === h.idx ? 'bg-blue-500/15' : ''}`}>
                  <span className="block text-xs font-medium text-slate-900 dark:text-white truncate">{h.title}</span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">{h.sub}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
