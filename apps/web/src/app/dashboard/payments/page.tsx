'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type {
  OrganizationSummary,
  PaymentMethod,
  PaymentReceiptView,
  PaymentTransactionView,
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
  fetchMyOrganizations,
  fetchMyPayments,
  fetchPaymentReceipt,
  submitPaymentEvidence,
} from '@/lib/api-client';
import { getMessages } from '@/lib/i18n';

export default function MemberPaymentsPage() {
  const { tokens, locale } = useAuth();
  const t = getMessages(locale);

  const [orgs, setOrgs] = useState<OrganizationSummary[]>([]);
  const [payments, setPayments] = useState<PaymentTransactionView[]>([]);
  const [receipt, setReceipt] = useState<PaymentReceiptView | null>(null);

  const [orgId, setOrgId] = useState('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('TELEBIRR');
  const [reference, setReference] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [duplicateWarning, setDuplicateWarning] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!tokens?.accessToken) return;
    try {
      const [orgRes, payRes] = await Promise.all([
        fetchMyOrganizations(tokens.accessToken, { status: 'ACTIVE' }),
        fetchMyPayments(tokens.accessToken, { status: statusFilter || undefined }),
      ]);
      setOrgs(orgRes.data);
      if (!orgId && orgRes.data[0]) {
        setOrgId(orgRes.data[0].id);
      }
      setPayments(payRes.data);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load payments');
    }
  }, [tokens?.accessToken, statusFilter, orgId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function submitEvidence(allowDuplicateOverride = false) {
    if (!tokens?.accessToken || !orgId) return;
    setNotice(null);
    setError(null);
    setDuplicateWarning(false);
    try {
      await submitPaymentEvidence(tokens.accessToken, {
        organizationId: orgId,
        category: 'CONTRIBUTION',
        amount: Number(amount),
        method,
        reference,
        ...(evidenceUrl.trim() ? { evidenceUrl: evidenceUrl.trim() } : {}),
        allowDuplicateOverride,
      });
      setAmount('');
      setReference('');
      setEvidenceUrl('');
      setNotice('Payment evidence submitted for verification.');
      await loadData();
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'CONFLICT') {
        setDuplicateWarning(true);
        setError(err.message);
      } else {
        setError(err instanceof ApiClientError ? err.message : 'Submission failed');
      }
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    await submitEvidence(false);
  }

  async function handleOpenReceipt(paymentId: string) {
    if (!tokens?.accessToken) return;
    setError(null);
    try {
      const data = await fetchPaymentReceipt(tokens.accessToken, paymentId);
      setReceipt(data);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load receipt');
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-bold text-slate-900">{t.paymentsTitle}</h1>

        {notice ? <Alert variant="success">{notice}</Alert> : null}
        {error ? <Alert variant="error">{error}</Alert> : null}

        {duplicateWarning ? (
          <Card className="flex items-center justify-between gap-3 border-amber-200 bg-amber-50">
            <p className="text-xs text-amber-900">
              Duplicate reference detected. Only proceed if this is a deliberate resubmission.
            </p>
            <Button type="button" variant="secondary" onClick={() => void submitEvidence(true)}>
              Submit Anyway
            </Button>
          </Card>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Submit Payment Evidence</h2>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="space-y-1">
                <label htmlFor="pay-org" className="block text-xs font-medium text-slate-700">
                  Organization
                </label>
                <select
                  id="pay-org"
                  value={orgId}
                  onChange={(e) => setOrgId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  required
                >
                  {orgs.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name} ({o.type})
                    </option>
                  ))}
                </select>
              </div>
              <Input
                label="Amount"
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
              <div className="space-y-1">
                <label htmlFor="pay-method" className="block text-xs font-medium text-slate-700">
                  Method
                </label>
                <select
                  id="pay-method"
                  value={method}
                  onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                >
                  <option value="TELEBIRR">Telebirr</option>
                  <option value="CBE_BIRR">CBE Birr</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="CASH">Cash</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
              <Input
                label="Payment Reference"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="TXN-987654"
                required
              />
              <Input
                label="Evidence URL (Optional)"
                type="url"
                value={evidenceUrl}
                onChange={(e) => setEvidenceUrl(e.target.value)}
                placeholder="https://..."
              />
              <Button type="submit" className="w-full">
                Submit Evidence
              </Button>
            </form>
          </Card>

          <Card className="space-y-4 lg:col-span-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">Transaction History</h2>
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs text-slate-700"
              >
                <option value="">All Statuses</option>
                <option value="SUBMITTED">Submitted</option>
                <option value="CONFIRMED">Confirmed</option>
                <option value="REJECTED">Rejected</option>
              </select>
            </div>

            {payments.length === 0 ? (
              <p className="text-xs text-slate-500">No transactions match the current filter.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3 font-medium">Date</th>
                      <th className="py-2 pr-3 font-medium">Organization</th>
                      <th className="py-2 pr-3 font-medium">Ref / Method</th>
                      <th className="py-2 pr-3 font-medium">Amount</th>
                      <th className="py-2 pr-3 font-medium">Status</th>
                      <th className="py-2 font-medium">Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {payments.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2 pr-3 text-slate-600">
                          {new Date(p.paidAt).toLocaleDateString()}
                        </td>
                        <td className="py-2 pr-3 font-medium text-slate-900">{p.organizationName}</td>
                        <td className="py-2 pr-3 text-slate-600">
                          {p.reference} ({p.method})
                          {p.rejectionReason ? (
                            <p className="text-rose-600">Reason: {p.rejectionReason}</p>
                          ) : null}
                        </td>
                        <td className="py-2 pr-3 font-medium text-slate-900">
                          {p.amount.toLocaleString()} {p.currency}
                        </td>
                        <td className="py-2 pr-3">
                          <Badge
                            variant={
                              p.status === 'CONFIRMED'
                                ? 'success'
                                : p.status === 'REJECTED'
                                  ? 'danger'
                                  : 'neutral'
                            }
                          >
                            {p.status}
                          </Badge>
                        </td>
                        <td className="py-2">
                          {p.status === 'CONFIRMED' ? (
                            <Button
                              type="button"
                              variant="secondary"
                              onClick={() => void handleOpenReceipt(p.id)}
                            >
                              View Receipt
                            </Button>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        {receipt ? (
          <Card className="space-y-2 border-emerald-300 bg-emerald-50/40">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Official Payment Receipt · {receipt.receiptNumber}
              </h2>
              <Button type="button" variant="secondary" onClick={() => setReceipt(null)}>
                Close
              </Button>
            </div>
            <p className="text-xs text-slate-700">
              Member: <strong>{receipt.memberName}</strong> · Organization:{' '}
              <strong>{receipt.organizationName}</strong>
            </p>
            <p className="text-xs text-slate-700">
              Amount: <strong>{receipt.amount.toLocaleString()} {receipt.currency}</strong> · Method:{' '}
              {receipt.method} · Ref: {receipt.reference}
            </p>
            <p className="text-xs text-slate-500">
              Verified At: {new Date(receipt.verifiedAt).toLocaleString()}
            </p>
          </Card>
        ) : null}
      </main>
      <Footer locale={locale} />
    </div>
  );
}
