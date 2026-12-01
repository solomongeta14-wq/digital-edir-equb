'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'next/navigation';
import type { FinanceReconciliationSummary, LedgerEntryView } from '@equb-edir/shared';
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
  createFinanceEntry,
  fetchFinanceLedger,
  fetchFinanceReconciliation,
  reverseFinanceEntry,
} from '@/lib/api-client';

export default function FinanceLedgerPage() {
  const params = useParams<{ orgId: string }>();
  const { tokens, locale } = useAuth();
  const orgId = params.orgId;

  const [entries, setEntries] = useState<LedgerEntryView[]>([]);
  const [recon, setRecon] = useState<FinanceReconciliationSummary | null>(null);

  const [txType, setTxType] = useState<'INCOME' | 'EXPENSE' | 'TRANSFER' | 'ADJUSTMENT'>('INCOME');
  const [category, setCategory] = useState('CONTRIBUTION');
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [description, setDescription] = useState('');

  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!tokens?.accessToken) return;
    setError(null);
    try {
      const [list, summary] = await Promise.all([
        fetchFinanceLedger(tokens.accessToken, orgId),
        fetchFinanceReconciliation(tokens.accessToken, orgId),
      ]);
      setEntries(list);
      setRecon(summary);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load financial ledger');
    }
  }, [tokens?.accessToken, orgId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handlePost(e: FormEvent) {
    e.preventDefault();
    if (!tokens?.accessToken) return;
    setNotice(null);
    setError(null);
    try {
      await createFinanceEntry(tokens.accessToken, orgId, {
        transactionType: txType,
        category,
        amount: Number(amount),
        reference,
        idempotencyKey: `web-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        description,
      });
      setAmount('');
      setReference('');
      setDescription('');
      setNotice('Immutable ledger entry posted.');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to post entry');
    }
  }

  async function handleReverse(entryId: string) {
    if (!tokens?.accessToken) return;
    setNotice(null);
    setError(null);
    try {
      await reverseFinanceEntry(tokens.accessToken, orgId, entryId, {
        reason: 'Treasurer correction / reversal',
        idempotencyKey: `rev-${entryId}-${Date.now()}`,
      });
      setNotice('Linked reversal entry posted.');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Reversal failed');
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-bold text-slate-900">Treasurer & Immutable Ledger</h1>

        {notice ? <Alert variant="success">{notice}</Alert> : null}
        {error ? <Alert variant="error">{error}</Alert> : null}

        {recon ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <p className="text-xs text-slate-500">Total Income</p>
              <p className="text-xl font-bold text-emerald-800">
                {recon.totalIncome.toLocaleString()} {recon.currency}
              </p>
            </Card>
            <Card>
              <p className="text-xs text-slate-500">Total Expenses</p>
              <p className="text-xl font-bold text-rose-700">
                {recon.totalExpenses.toLocaleString()} {recon.currency}
              </p>
            </Card>
            <Card>
              <p className="text-xs text-slate-500">Net Balance</p>
              <p className="text-xl font-bold text-slate-900">
                {recon.netBalance.toLocaleString()} {recon.currency}
              </p>
            </Card>
            <Card>
              <p className="text-xs text-slate-500">Confirmed Member Payments</p>
              <p className="text-xl font-bold text-slate-900">
                {recon.confirmedPaymentsTotal.toLocaleString()} {recon.currency}
              </p>
            </Card>
          </div>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Post Ledger Entry</h2>
            <form onSubmit={handlePost} className="space-y-3">
              <select
                aria-label="Transaction type"
                value={txType}
                onChange={(e) => setTxType(e.target.value as typeof txType)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              >
                <option value="INCOME">INCOME</option>
                <option value="EXPENSE">EXPENSE</option>
                <option value="TRANSFER">TRANSFER</option>
                <option value="ADJUSTMENT">ADJUSTMENT</option>
              </select>
              <Input
                label="Category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                required
              />
              <Input
                label="Amount"
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
              <Input
                label="Reference"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                required
              />
              <Input
                label="Description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />
              <Button type="submit" className="w-full">
                Post Entry
              </Button>
            </form>
          </Card>

          <Card className="space-y-3 lg:col-span-2">
            <h2 className="text-base font-semibold text-slate-900">Posted Ledger History</h2>
            {entries.length === 0 ? (
              <p className="text-xs text-slate-500">No ledger entries posted yet.</p>
            ) : (
              <ul className="divide-y divide-slate-200 text-xs">
                {entries.map((entry) => (
                  <li key={entry.id} className="flex items-center justify-between gap-2 py-2.5">
                    <div>
                      <p className="font-medium text-slate-900">
                        <Badge variant={entry.transactionType === 'REVERSAL' ? 'warning' : 'neutral'}>
                          {entry.transactionType}
                        </Badge>{' '}
                        {entry.reference} · {entry.category}
                      </p>
                      <p className="text-slate-600">{entry.description}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900">
                        {entry.amount.toLocaleString()} {entry.currency}
                      </span>
                      {entry.transactionType !== 'REVERSAL' ? (
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => void handleReverse(entry.id)}
                        >
                          Reverse
                        </Button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </main>
      <Footer locale={locale} />
    </div>
  );
}
