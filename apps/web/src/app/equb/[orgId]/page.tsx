'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'next/navigation';
import type {
  EqubAdminOverview,
  EqubCycleView,
  EqubLotteryDrawView,
  EqubPaymentVerificationItem,
  EqubPayoutView,
} from '@equb-edir/shared';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/context/AuthContext';
import {
  ApiClientError,
  completeEqubPayout,
  conductEqubLotteryDraw,
  createEqubCycle,
  fetchEqubAdminOverview,
  fetchEqubCycles,
  fetchEqubLotteryDraws,
  fetchEqubPayouts,
  fetchEqubVerifications,
  verifyEqubPayment,
} from '@/lib/api-client';

export default function EqubAdminDashboardPage() {
  const params = useParams<{ orgId: string }>();
  const { tokens, locale } = useAuth();
  const orgId = params.orgId;

  const [overview, setOverview] = useState<EqubAdminOverview | null>(null);
  const [cycles, setCycles] = useState<EqubCycleView[]>([]);
  const [verifications, setVerifications] = useState<EqubPaymentVerificationItem[]>([]);
  const [draws, setDraws] = useState<EqubLotteryDrawView[]>([]);
  const [payouts, setPayouts] = useState<EqubPayoutView[]>([]);

  const [cycleNumber, setCycleNumber] = useState('1');
  const [cycleLabel, setCycleLabel] = useState('Cycle 1');
  const [cycleAmount, setCycleAmount] = useState('1000');

  const [lotteryCycle, setLotteryCycle] = useState('1');
  const [lotteryAmount, setLotteryAmount] = useState('5000');
  const [witnesses, setWitnesses] = useState('');

  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!tokens?.accessToken) return;
    setError(null);
    try {
      const [ov, cy, ver, dr, pay] = await Promise.all([
        fetchEqubAdminOverview(tokens.accessToken, orgId),
        fetchEqubCycles(tokens.accessToken, orgId),
        fetchEqubVerifications(tokens.accessToken, orgId),
        fetchEqubLotteryDraws(tokens.accessToken, orgId),
        fetchEqubPayouts(tokens.accessToken, orgId),
      ]);
      setOverview(ov);
      setCycles(cy);
      setVerifications(ver);
      setDraws(dr);
      setPayouts(pay);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load Equb admin console');
    }
  }, [tokens?.accessToken, orgId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleCreateCycle(e: FormEvent) {
    e.preventDefault();
    if (!tokens?.accessToken) return;
    setNotice(null);
    setError(null);
    try {
      await createEqubCycle(tokens.accessToken, orgId, {
        cycleNumber: Number(cycleNumber),
        label: cycleLabel,
        dueDate: new Date(Date.now() + 7 * 86400_000).toISOString(),
        expectedAmountPerMember: Number(cycleAmount),
      });
      setNotice(`Created ${cycleLabel} and generated member obligations.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to create cycle');
    }
  }

  async function handleVerify(paymentId: string, decision: 'APPROVE' | 'REJECT') {
    if (!tokens?.accessToken) return;
    setNotice(null);
    setError(null);
    try {
      await verifyEqubPayment(tokens.accessToken, orgId, paymentId, {
        decision,
        ...(decision === 'REJECT' ? { rejectionReason: 'Evidence unclear or reference mismatch' } : {}),
      });
      setNotice(`Payment ${decision.toLowerCase()}d.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Verification failed');
    }
  }

  async function handleConductLottery(e: FormEvent) {
    e.preventDefault();
    if (!tokens?.accessToken) return;
    setNotice(null);
    setError(null);
    try {
      const res = await conductEqubLotteryDraw(tokens.accessToken, orgId, {
        cycleNumber: Number(lotteryCycle),
        scheduledDate: new Date(Date.now() + 86400_000).toISOString(),
        payoutAmount: Number(lotteryAmount),
        witnesses: witnesses
          .split(',')
          .map((w) => w.trim())
          .filter(Boolean),
      });
      setNotice(`Lottery winner selected: ${res.draw.winnerName}`);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Lottery draw failed');
    }
  }

  async function handleCompletePayout(payoutId: string) {
    if (!tokens?.accessToken) return;
    setNotice(null);
    setError(null);
    try {
      await completeEqubPayout(tokens.accessToken, orgId, payoutId, {
        method: 'BANK_TRANSFER',
        transactionReference: `PAYOUT-${Date.now().toString(36).toUpperCase()}`,
      });
      setNotice('Payout marked complete.');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Payout completion failed');
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {overview ? `${overview.organizationName} — Equb Admin` : 'Equb Administration'}
            </h1>
            <p className="text-xs text-slate-600">
              Cycles, payment verification queue, auditable lottery draws, and payouts.
            </p>
          </div>
          {overview ? <Badge variant="success">{overview.payoutMethod}</Badge> : null}
        </div>

        {notice ? <Alert variant="success">{notice}</Alert> : null}
        {error ? <Alert variant="error">{error}</Alert> : null}

        {overview ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <p className="text-xs text-slate-500">Active Members</p>
              <p className="text-2xl font-bold text-slate-900">{overview.activeMembersCount}</p>
            </Card>
            <Card>
              <p className="text-xs text-slate-500">Confirmed / Expected</p>
              <p className="text-xl font-bold text-slate-900">
                {overview.confirmedCollection.toLocaleString()} /{' '}
                {overview.expectedCollection.toLocaleString()}
              </p>
              <p className="text-xs text-emerald-700">{overview.completionRatePercent}% complete</p>
            </Card>
            <Card>
              <p className="text-xs text-slate-500">Pending Verifications</p>
              <p className="text-2xl font-bold text-slate-900">
                {overview.pendingVerificationsCount}
              </p>
            </Card>
            <Card>
              <p className="text-xs text-slate-500">Remaining Payouts</p>
              <p className="text-2xl font-bold text-slate-900">{overview.remainingPayoutsCount}</p>
            </Card>
          </div>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Create Contribution Cycle</h2>
            <form onSubmit={handleCreateCycle} className="grid gap-3 sm:grid-cols-3">
              <Input
                label="Cycle #"
                type="number"
                value={cycleNumber}
                onChange={(e) => setCycleNumber(e.target.value)}
                required
              />
              <Input
                label="Label"
                value={cycleLabel}
                onChange={(e) => setCycleLabel(e.target.value)}
                required
              />
              <Input
                label="Amount / Member"
                type="number"
                value={cycleAmount}
                onChange={(e) => setCycleAmount(e.target.value)}
                required
              />
              <div className="sm:col-span-3">
                <Button type="submit">Create Cycle & Generate Obligations</Button>
              </div>
            </form>

            {cycles.length > 0 ? (
              <ul className="divide-y divide-slate-200 text-xs">
                {cycles.map((c) => (
                  <li key={c.id} className="flex items-center justify-between py-2">
                    <span className="font-medium text-slate-900">
                      #{c.cycleNumber} · {c.label}
                    </span>
                    <span className="text-slate-600">
                      {c.obligationCount} obligations · {c.confirmedTotal.toLocaleString()} confirmed
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </Card>

          <Card className="space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Auditable Lottery Draw</h2>
            <form onSubmit={handleConductLottery} className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Cycle #"
                type="number"
                value={lotteryCycle}
                onChange={(e) => setLotteryCycle(e.target.value)}
                required
              />
              <Input
                label="Payout Amount"
                type="number"
                value={lotteryAmount}
                onChange={(e) => setLotteryAmount(e.target.value)}
                required
              />
              <div className="sm:col-span-2">
                <Input
                  label="Witnesses (comma-separated)"
                  value={witnesses}
                  onChange={(e) => setWitnesses(e.target.value)}
                  placeholder="Abebe, Tigist"
                />
              </div>
              <div className="sm:col-span-2">
                <Button type="submit">Run Auditable Draw</Button>
              </div>
            </form>

            {draws.length > 0 ? (
              <ul className="divide-y divide-slate-200 text-xs">
                {draws.map((d) => (
                  <li key={d.id} className="py-2">
                    <p className="font-medium text-slate-900">
                      Cycle {d.cycleNumber} Winner: {d.winnerName}
                    </p>
                    <p className="text-slate-500">
                      Algorithm: {d.algorithmVersion} · Eligible: {d.eligibleUserIds.length}
                    </p>
                  </li>
                ))}
              </ul>
            ) : null}
          </Card>
        </div>

        <Card className="space-y-3">
          <h2 className="text-base font-semibold text-slate-900">Payment Verification Queue</h2>
          {verifications.length === 0 ? (
            <p className="text-xs text-slate-500">No payment submissions yet.</p>
          ) : (
            <ul className="divide-y divide-slate-200 text-xs">
              {verifications.map((v) => (
                <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <p className="font-medium text-slate-900">
                      {v.memberName} · {v.amount.toLocaleString()} {v.currency} ({v.method})
                    </p>
                    <p className="text-slate-500">
                      Ref: {v.reference}{' '}
                      {v.hasDuplicateReference ? <Badge variant="warning">Duplicate Ref</Badge> : null}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={v.status === 'CONFIRMED' ? 'success' : 'neutral'}>
                      {v.status}
                    </Badge>
                    {v.status === 'SUBMITTED' ? (
                      <>
                        <Button type="button" onClick={() => void handleVerify(v.id, 'APPROVE')}>
                          Approve
                        </Button>
                        <Button
                          type="button"
                          variant="danger"
                          onClick={() => void handleVerify(v.id, 'REJECT')}
                        >
                          Reject
                        </Button>
                      </>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="space-y-3">
          <h2 className="text-base font-semibold text-slate-900">Payout Management</h2>
          {payouts.length === 0 ? (
            <p className="text-xs text-slate-500">No payouts scheduled yet.</p>
          ) : (
            <ul className="divide-y divide-slate-200 text-xs">
              {payouts.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div>
                    <p className="font-medium text-slate-900">
                      Cycle {p.cycleNumber} · {p.recipientName}
                    </p>
                    <p className="text-slate-500">
                      {p.amount.toLocaleString()} {p.currency}
                    </p>
                  </div>
                  {p.isReceived ? (
                    <Badge variant="success">Completed</Badge>
                  ) : (
                    <Button type="button" onClick={() => void handleCompletePayout(p.id)}>
                      Mark Payout Complete
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </main>
      <Footer locale={locale} />
    </div>
  );
}
