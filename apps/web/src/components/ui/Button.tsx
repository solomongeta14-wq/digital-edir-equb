import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: 'primary' | 'secondary' | 'danger';
  loading?: boolean;
}

const VARIANT_STYLES = {
  primary: 'bg-emerald-800 text-white hover:bg-emerald-900 disabled:bg-emerald-400',
  secondary:
    'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:bg-slate-100',
  danger: 'bg-rose-700 text-white hover:bg-rose-800 disabled:bg-rose-400',
};

export function Button({
  children,
  variant = 'primary',
  loading = false,
  disabled,
  className = '',
  ...props
}: ButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed ${VARIANT_STYLES[variant]} ${className}`}
      {...props}
    >
      {loading ? 'Please wait...' : children}
    </button>
  );
}
