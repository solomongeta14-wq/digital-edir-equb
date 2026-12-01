'use client';

import type { SupportedLocale } from '@equb-edir/shared';
import { getMessages } from '@/lib/i18n';

interface HeaderProps {
  locale: SupportedLocale;
  onLocaleChange: (locale: SupportedLocale) => void;
}

export function Header({ locale, onLocaleChange }: HeaderProps) {
  const t = getMessages(locale);

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-800 text-sm font-bold text-white">
            EE
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900 sm:text-base">{t.brandName}</p>
            <p className="hidden text-xs text-slate-500 sm:block">{t.tagline}</p>
          </div>
        </div>

        <div className="flex items-center gap-2" role="group" aria-label="Language selector">
          <button
            type="button"
            onClick={() => onLocaleChange('en')}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
              locale === 'en'
                ? 'bg-emerald-800 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => onLocaleChange('am')}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
              locale === 'am'
                ? 'bg-emerald-800 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            አማ
          </button>
        </div>
      </div>
    </header>
  );
}
