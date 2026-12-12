import React from 'react';

interface ModuleHeaderProps {
  eyebrow: string;
  title: string;
  description: string;
  image: string;
  stats?: Array<{ label: string; value: string }>;
  children?: React.ReactNode;
}

/** Distinctive module banner: photo + gradient scrim, reusable by every module. */
export const ModuleHeader: React.FC<ModuleHeaderProps> = ({ eyebrow, title, description, image, stats, children }) => (
  <div className="relative rounded-2xl overflow-hidden border border-slate-300/70 dark:border-slate-700/80 rq-module-header">
    <img src={image} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.display = 'none')} className="absolute inset-0 w-full h-full object-cover opacity-60 dark:opacity-45" />
    <div className="absolute inset-0 rq-module-scrim" />
    <div className="relative px-7 py-6 flex items-end justify-between gap-8">
      <div className="max-w-2xl">
        <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-cyan-300">{eyebrow}</p>
        <h2 className="text-2xl font-bold text-white mt-1">{title}</h2>
        <p className="text-sm text-slate-200/90 mt-1.5 leading-relaxed">{description}</p>
        {stats && (
          <div className="flex items-center gap-6 mt-4">
            {stats.map((s) => (
              <div key={s.label}>
                <p className="font-mono tabular-nums text-lg font-bold text-white leading-none">{s.value}</p>
                <p className="text-[11px] text-slate-300 mt-1">{s.label}</p>
              </div>
            ))}
          </div>
        )}
      </div>
      {children && <div className="shrink-0">{children}</div>}
    </div>
  </div>
);
