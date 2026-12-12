import React from 'react';
import { AlertTriangle, XCircle } from 'lucide-react';

interface FieldProps {
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
}

export const Field: React.FC<FieldProps> = ({ label, required, hint, error, children, className = '' }) => (
  <label className={`block ${className}`}>
    <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
      {label}
      {required && <span className="text-rose-500 ml-0.5">*</span>}
    </span>
    {children}
    {hint && !error && <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-1">{hint}</span>}
    {error && <span className="block text-[11px] text-rose-600 dark:text-rose-400 mt-1">{error}</span>}
  </label>
);

export const inputCls = 'w-full h-9 px-3 text-sm rq-input rounded-lg';
export const selectCls = 'w-full h-9 px-2.5 text-sm rq-input rounded-lg';
export const textareaCls = 'w-full px-3 py-2 text-sm rq-input rounded-lg resize-none';

export const FormMessages: React.FC<{ errors?: string[]; warnings?: string[] }> = ({ errors = [], warnings = [] }) => {
  if (!errors.length && !warnings.length) return null;
  return (
    <div className="space-y-2">
      {errors.length > 0 && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2.5">
          {errors.map((e) => (
            <p key={e} className="flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300">
              <XCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              {e}
            </p>
          ))}
        </div>
      )}
      {warnings.length > 0 && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2.5">
          {warnings.map((w) => (
            <p key={w} className="flex items-start gap-2 text-xs text-amber-700 dark:text-amber-300">
              <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              {w}
            </p>
          ))}
        </div>
      )}
    </div>
  );
};

export const PrimaryButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({ className = '', ...p }) => (
  <button type="button" {...p} className={`px-4 py-2 text-xs font-semibold rounded-lg bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white shadow-sm shadow-blue-600/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed ${className}`} />
);

export const GhostButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({ className = '', ...p }) => (
  <button type="button" {...p} className={`px-4 py-2 text-xs font-semibold rounded-lg rq-card-elevated text-slate-700 dark:text-slate-200 hover:border-blue-500/50 transition-colors disabled:opacity-50 ${className}`} />
);
