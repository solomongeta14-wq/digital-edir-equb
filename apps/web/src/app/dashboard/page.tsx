'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { OrganizationType, type MemberDashboardSummary } from '@equb-edir/shared';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useAuth } from '@/context/AuthContext';
import { ApiClientError, fetchMemberDashboard } from '@/lib/api-client';
import { getMessages } from '@/lib/i18n';

export default function MemberDashboardPage() {
  const { user, tokens, locale, isLoading } = useAuth();
  const t = getMessages(locale);

  const [summary, setSummary] = useState<MemberDashboardSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const loadDashboard = useCallback(async () => {
    if (!tokens?.accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMemberDashboard(tokens.accessToken);
      setSummary(data);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load dashboard');
    } finally {
      setLoading(false);
    }
  }, [tokens?.accessToken]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{t.dashboardTitle}</h1>
            {user ? (
              <p className="text-sm text-slate-600">Welcome back, {user.fullName}</p>
            ) : null}
          </div>

          {user ? (
            <div className="flex flex-wrap gap-2">
              <Link
                href="/dashboard/payments"
                className="rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-900"
              >
                Submit Payment / Receipts
              </Link>
              <Link
                href="/dashboard/notifications"
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Notifications ({summary?.unreadNotificationsCount ?? 0})
              </Link>
              <Link
                href="/organizations"
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                My Organizations
              </Link>
            </div>
          ) : null}
        </div>

        {isLoading || loading ? (
          <Card>
            <p className="text-sm text-slate-600">Loading your personal portal...</p>
          </Card>
        ) : !user ? (
          <Card className="space-y-3">
            <p className="text-sm text-slate-700">Please sign in to access your Member Dashboard.</p>
            <Link href="/login" className="inline-block text-sm font-medium text-emerald-800 hover:underline">
              Go to Sign In →
            </Link>
          </Card>
        ) : error ? (
          <Card className="space-y-3">
            <Alert variant="error">{error}</Alert>
            <Button type="button" variant="secondary" onClick={() => void loadDashboard()}>
              Retry
            </Button>
          </Card>
        ) : summary ? (
          <>
            {summary.profileCompletionPercent < 100 ? (
              <Card className="flex flex-col justify-between gap-3 border-amber-200 bg-amber-50/50 sm:flex-row sm:items-center">
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Profile Completion: {summary.profileCompletionPercent}%
                  </p>
                  <p className="text-xs text-slate-600">
                    Complete your contact details and address so your Equb & Edir leaders can reach you.
                  </p>
                </div>
                <Link
                  href="/profile"
                  className="text-xs font-medium text-emerald-800 hover:underline"
                >
                  Update Profile →
                </Link>
              </Card>
            ) : null}

            <section className="space-y-3">
              <h2 className="text-lg font-semibold text-slate-900">My Organizations</h2>
              {summary.organizations.length === 0 ? (
                <Card>
                  <p className="text-sm text-slate-600">
                    No active or pending memberships yet.{' '}
                    <Link href="/organizations" className="text-emerald-800 hover:underline">
                      Browse or join an organization →
                    </Link>
                  </p>
                </Card>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {summary.organizations.map((org) => (
                    <Card key={org.id} className="flex flex-col justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant={org.type === OrganizationType.EQUB ? 'success' : 'warning'}>
                            {org.type}
                          </Badge>
                          <Badge variant={org.myStatus === 'ACTIVE' ? 'success' : 'neutral'}>
                            {org.myStatus ?? 'MEMBER'}
                          </Badge>
                        </div>
                        <h3 className="text-base font-semibold text-slate-900">{org.name}</h3>
                        <p className="text-xs text-slate-500">Role: {org.myRole}</p>
                      </div>
                      <Link
                        href={
                          org.type === OrganizationType.EQUB
                            ? `/dashboard/equb/${org.id}`
                            : `/dashboard/edir/${org.id}`
                        }
                        className="text-xs font-medium text-emerald-800 hover:underline"
                      >
                        Open {org.type} Portal →
                      </Link>
                    </Card>
                  ))}
                </div>
              )}
            </section>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card className="space-y-3">
                <h2 className="text-base font-semibold text-slate-900">
                  Outstanding Obligations by Organization
                </h2>
                {summary.outstandingByOrg.length === 0 ? (
                  <p className="text-xs text-slate-500">You have no pending obligations.</p>
                ) : (
                  <ul className="divide-y divide-slate-200 text-xs">
                    {summary.outstandingByOrg.map((item) => (
                      <li key={item.organizationId} className="flex items-center justify-between py-2">
                        <div>
                          <p className="font-medium text-slate-900">{item.organizationName}</p>
                          <p className="text-slate-500">{item.pendingCount} pending</p>
                        </div>
                        <span className="font-semibold text-slate-900">
                          {item.totalAmount.toLocaleString()} {item.currency}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card className="space-y-3">
                <h2 className="text-base font-semibold text-slate-900">Next Published Equb Payout</h2>
                {summary.nextEqubPayout ? (
                  <div className="space-y-1 text-xs">
                    <p className="font-medium text-slate-900">
                      Position #{summary.nextEqubPayout.position} · Cycle{' '}
                      {summary.nextEqubPayout.cycleNumber}
                    </p>
                    <p className="text-slate-600">
                      Recipient: {summary.nextEqubPayout.recipientName} ·{' '}
                      {summary.nextEqubPayout.amount.toLocaleString()}{' '}
                      {summary.nextEqubPayout.currency}
                    </p>
                    <p className="text-slate-500">
                      Scheduled: {new Date(summary.nextEqubPayout.scheduledDate).toLocaleDateString()}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">No published payout schedule available.</p>
                )}
              </Card>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card className="space-y-3">
                <h2 className="text-base font-semibold text-slate-900">Recent Transactions</h2>
                {summary.recentTransactions.length === 0 ? (
                  <p className="text-xs text-slate-500">No payments submitted yet.</p>
                ) : (
                  <ul className="divide-y divide-slate-200 text-xs">
                    {summary.recentTransactions.map((tx) => (
                      <li key={tx.id} className="flex items-center justify-between py-2">
                        <div>
                          <p className="font-medium text-slate-900">
                            {tx.organizationName} · {tx.reference}
                          </p>
                          <p className="text-slate-500">
                            {new Date(tx.paidAt).toLocaleDateString()} · {tx.method}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-slate-900">
                            {tx.amount.toLocaleString()} {tx.currency}
                          </p>
                          <Badge variant={tx.status === 'CONFIRMED' ? 'success' : 'neutral'}>
                            {tx.status}
                          </Badge>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card className="space-y-3">
                <h2 className="text-base font-semibold text-slate-900">Upcoming Edir Events</h2>
                {summary.upcomingEdirEvents.length === 0 ? (
                  <p className="text-xs text-slate-500">No upcoming Edir events.</p>
                ) : (
                  <ul className="divide-y divide-slate-200 text-xs">
                    {summary.upcomingEdirEvents.map((ev) => (
                      <li key={ev.id} className="py-2">
                        <p className="font-medium text-slate-900">
                          {ev.title} ({ev.eventType})
                        </p>
                        <p className="text-slate-500">
                          {ev.organizationName} · {new Date(ev.eventDate).toLocaleDateString()}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          </>
        ) : null}
      </main>
      <Footer locale={locale} />
    </div>
  );
}
