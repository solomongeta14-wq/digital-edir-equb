import type { ReactNode } from 'react';

interface AlertProps {
  children: ReactNode;
  variant?: 'success' | 'error' | 'info';
}

const ALERT_STYLES = {
  success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  error: 'border-rose-200 bg-rose-50 text-rose-800',
  info: 'border-slate-200 bg-slate-50 text-slate-700',
};

export function Alert({ children, variant = 'info' }: AlertProps) {
  return (
    <div role="alert" className={`rounded-lg border px-3 py-2 text-xs ${ALERT_STYLES[variant]}`}>
      {children}
    </div>
  );
}
