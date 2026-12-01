'use client';

import Link from 'next/link';
import { SystemRole, type SupportedLocale } from '@equb-edir/shared';
import { useAuth } from '@/context/AuthContext';
import { getMessages } from '@/lib/i18n';

interface HeaderProps {
  locale?: SupportedLocale;
  onLocaleChange?: (locale: SupportedLocale) => void;
}

export function Header({ locale: propLocale, onLocaleChange }: HeaderProps) {
  const { user, locale: ctxLocale, setLocale, logout } = useAuth();
  const activeLocale = propLocale ?? ctxLocale;
  const handleLocale = onLocaleChange ?? setLocale;
  const t = getMessages(activeLocale);

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-800 text-sm font-bold text-white">
            EE
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900 sm:text-base">{t.brandName}</p>
            <p className="hidden text-xs text-slate-500 sm:block">{t.tagline}</p>
          </div>
        </Link>

        <nav className="flex flex-wrap items-center gap-2 sm:gap-3">
          <Link
            href="/"
            className="rounded-md px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            {t.navHome}
          </Link>
          <Link
            href="/organizations"
            className="rounded-md px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            {t.navOrganizations}
          </Link>

          {user ? (
            <>
              <Link
                href="/dashboard"
                className="rounded-md px-2 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-50"
              >
                {t.navDashboard}
              </Link>
              <Link
                href="/profile"
                className="rounded-md px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                {t.navProfile}
              </Link>
              {user.systemRole === SystemRole.SUPER_ADMIN ? (
                <>
                  <Link
                    href="/admin"
                    className="rounded-md px-2 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-50"
                  >
                    Governance
                  </Link>
                  <Link
                    href="/admin/users"
                    className="rounded-md px-2 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-50"
                  >
                    {t.navAdminUsers}
                  </Link>
                </>
              ) : null}
              <button
                type="button"
                onClick={() => void logout()}
                className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                {t.navLogout}
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-md px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                {t.navLogin}
              </Link>
              <Link
                href="/register"
                className="rounded-md bg-emerald-800 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-900"
              >
                {t.navRegister}
              </Link>
            </>
          )}

          <div className="flex items-center gap-1 border-l border-slate-200 pl-2" role="group" aria-label="Language selector">
            <button
              type="button"
              onClick={() => handleLocale('en')}
              className={`rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                activeLocale === 'en'
                  ? 'bg-emerald-800 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => handleLocale('am')}
              className={`rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                activeLocale === 'am'
                  ? 'bg-emerald-800 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              አማ
            </button>
          </div>
        </nav>
      </div>
    </header>
  );
}
