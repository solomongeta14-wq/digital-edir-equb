'use client';

import { useCallback, useEffect, useState } from 'react';
import type { SupportedLocale, SystemHealthStatus } from '@equb-edir/shared';
import { fetchSystemHealth } from '@/lib/api-client';
import { getMessages } from '@/lib/i18n';
import { Badge } from './ui/Badge';
import { Card } from './ui/Card';

interface SystemHealthBannerProps {
  locale: SupportedLocale;
}

export function SystemHealthBanner({ locale }: SystemHealthBannerProps) {
  const t = getMessages(locale);
  const [health, setHealth] = useState<SystemHealthStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHealth = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchSystemHealth();
      setHealth(data);
    } catch (err) {
      setHealth(null);
      setError(err instanceof Error ? err.message : t.statusOffline);
    } finally {
      setLoading(false);
    }
  }, [t.statusOffline]);

  useEffect(() => {
    void loadHealth();
  }, [loadHealth]);

  return (
    <Card className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-slate-900">
            {loading ? t.statusChecking : health ? t.statusOnline : t.statusOffline}
          </span>
          {loading ? (
            <Badge variant="neutral">...</Badge>
          ) : health ? (
            <Badge variant={health.status === 'ok' ? 'success' : 'warning'}>
              {health.status.toUpperCase()}
            </Badge>
          ) : (
            <Badge variant="danger">OFFLINE</Badge>
          )}
        </div>

        {health ? (
          <p className="text-xs text-slate-600">
            {t.databaseLabel}: <span className="font-medium">{health.checks.database}</span> ·{' '}
            {t.environmentLabel}: <span className="font-medium">{health.environment}</span> · v
            {health.version}
          </p>
        ) : error ? (
          <p className="text-xs text-rose-600">{error}</p>
        ) : null}
      </div>

      {!loading && error ? (
        <button
          type="button"
          onClick={() => void loadHealth()}
          className="self-start rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:self-auto"
        >
          {t.retryButton}
        </button>
      ) : null}
    </Card>
  );
}
