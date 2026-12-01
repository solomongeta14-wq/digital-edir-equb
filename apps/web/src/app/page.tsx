'use client';

import { useState } from 'react';
import { SYSTEM_MODULES, type SupportedLocale } from '@equb-edir/shared';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { SystemHealthBanner } from '@/components/SystemHealthBanner';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { getMessages } from '@/lib/i18n';

export default function HomePage() {
  const [locale, setLocale] = useState<SupportedLocale>('en');
  const t = getMessages(locale);

  return (
    <div className="flex min-h-screen flex-col">
      <Header locale={locale} onLocaleChange={setLocale} />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-8 sm:px-6">
        <section className="space-y-3">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {t.heroTitle}
          </h1>
          <p className="max-w-3xl text-sm leading-relaxed text-slate-600 sm:text-base">
            {t.heroDescription}
          </p>
        </section>

        <section aria-label="System Health">
          <SystemHealthBanner locale={locale} />
        </section>

        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">{t.roadmapTitle}</h2>
            <p className="text-sm text-slate-600">{t.roadmapSubtitle}</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SYSTEM_MODULES.map((mod) => (
              <Card key={mod.key} className="flex flex-col justify-between gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-slate-500">Module {mod.order}</p>
                    <h3 className="text-sm font-semibold text-slate-900">{mod.name}</h3>
                  </div>
                  <Badge variant={mod.status === 'active' ? 'success' : 'neutral'}>
                    {mod.status === 'active' ? t.moduleActive : t.modulePlanned}
                  </Badge>
                </div>
                <p className="font-mono text-xs text-slate-500">{mod.routePrefix}</p>
              </Card>
            ))}
          </div>
        </section>
      </main>

      <Footer locale={locale} />
    </div>
  );
}
