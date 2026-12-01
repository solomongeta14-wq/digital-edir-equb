'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import type {
  ContributionObligationView,
  EqubPayoutView,
  OrganizationDetail,
} from '@equb-edir/shared';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useAuth } from '@/context/AuthContext';
import {
  acknowledgePayout,
  ApiClientError,
  fetchEqubMemberArea,
} from '@/lib/api-client';

export default function EqubMemberAreaPage() {
  const params = useParams<{ orgId: string }>();
  const { user, tokens, locale } = useAuth();

  const [org, setOrg] = useState<OrganizationDetail | null>(null);
  const [obligations, setObligations] = useState<ContributionObligationView[]>([]);
  const [payouts, setPayouts] = useState<EqubPayoutView[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!tokens?.accessToken) return;
    setError(null);
    try {
      const data = await fetchEqubMemberArea(tokens.accessToken, params.orgId);
      setOrg(data.organization);
      setObligations(data.obligations);
      setPayouts(data.publishedPayouts);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load Equb portal');
    }
  }, [tokens?.accessToken, params.orgId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleAcknowledge(payoutId: string) {
    if (!tokens?.accessToken) return;
    setNotice(null);
    setError(null);
    try {
      await acknowledgePayout(tokens.accessToken, payoutId);
      setNotice('Payout receipt acknowledged.');
      await loadData();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to acknowledge payout');
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        {notice ? <Alert variant="success">{notice}</Alert> : null}
        {error ? <Alert variant="error">{error}</Alert> : null}

        {org ? (
          <>
            <Card className="space-y-2">
              <div className="flex items-center gap-2">
                <Badge variant="success">EQUB MEMBER PORTAL</Badge>
                <span className="text-xs text-slate-500">Rules v{org.rulesVersion}</span>
              </div>
              <h1 className="text-2xl font-bold text-slate-900">{org.name}</h1>
              <p className="text-sm text-slate-600">
                Contribution: {org.contributionAmount ?? 'N/A'} {org.currency} ·{' '}
                {org.contributionFrequency ?? 'Scheduled'}
              </p>
              <p className="text-xs text-slate-500">
                {org.rulesSummary ?? 'Standard Equb group rules apply.'}
              </p>
            </Card>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card className="space-y-3">
                <h2 className="text-base font-semibold text-slate-900">My Obligations</h2>
                {obligations.length === 0 ? (
                  <p className="text-xs text-slate-500">No obligations recorded yet.</p>
                ) : (
                  <ul className="divide-y divide-slate-200 text-xs">
                    {obligations.map((ob) => (
                      <li key={ob.id} className="flex items-center justify-between py-2">
                        <div>
                          <p className="font-medium text-slate-900">{ob.cycleLabel}</p>
                          <p className="text-slate-500">
                            Due {new Date(ob.dueDate).toLocaleDateString()}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-slate-900">
                            {ob.amount.toLocaleString()} {ob.currency}
                          </p>
                          <Badge variant={ob.status === 'CONFIRMED' ? 'success' : 'neutral'}>
                            {ob.status}
                          </Badge>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card className="space-y-3">
                <h2 className="text-base font-semibold text-slate-900">Published Payout Schedule</h2>
                {payouts.length === 0 ? (
                  <p className="text-xs text-slate-500">No payout schedule published yet.</p>
                ) : (
                  <ul className="divide-y divide-slate-200 text-xs">
                    {payouts.map((p) => (
                      <li key={p.id} className="flex items-center justify-between gap-2 py-2">
                        <div>
                          <p className="font-medium text-slate-900">
                            #{p.position} · {p.recipientName}
                          </p>
                          <p className="text-slate-500">
                            Cycle {p.cycleNumber} · {p.amount.toLocaleString()} {p.currency}
                          </p>
                        </div>
                        {p.recipientUserId === user?.id && !p.isReceived ? (
                          <Button type="button" onClick={() => void handleAcknowledge(p.id)}>
                            Acknowledge Receipt
                          </Button>
                        ) : (
                          <Badge variant={p.isReceived ? 'success' : 'neutral'}>
                            {p.isReceived ? 'Received' : 'Scheduled'}
                          </Badge>
                        )}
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
