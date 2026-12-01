'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import type { OrganizationReportSummary } from '@equb-edir/shared';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useAuth } from '@/context/AuthContext';
import { ApiClientError, fetchOrganizationReportSummary } from '@/lib/api-client';
import { webEnv } from '@/lib/env';

export default function OrganizationReportsPage() {
  const params = useParams<{ orgId: string }>();
  const { tokens, locale } = useAuth();
  const orgId = params.orgId;

  const [report, setReport] = useState<OrganizationReportSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadReport = useCallback(async () => {
    if (!tokens?.accessToken) return;
    setError(null);
    try {
      const data = await fetchOrganizationReportSummary(tokens.accessToken, orgId);
      setReport(data);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load reports');
    }
  }, [tokens?.accessToken, orgId]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  async function handleExportCsv() {
    if (!tokens?.accessToken) return;
    const response = await fetch(`${webEnv.apiUrl}/reports/${orgId}/export.csv`, {
      headers: { Authorization: `Bearer ${tokens.accessToken}` },
    });
    if (!response.ok) return;
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ledger-${orgId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-slate-900">
            {report ? `${report.organizationName} — Reports` : 'Reports & Analytics'}
          </h1>
          <Button type="button" onClick={() => void handleExportCsv()}>
            Export Ledger CSV
          </Button>
        </div>

        {error ? <Alert variant="error">{error}</Alert> : null}

        {report ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <p className="text-xs text-slate-500">Active Members</p>
              <p className="text-2xl font-bold text-slate-900">{report.activeMembers}</p>
            </Card>
            <Card>
              <p className="text-xs text-slate-500">Collection Rate</p>
              <p className="text-2xl font-bold text-emerald-800">{report.collectionRatePercent}%</p>
              <p className="text-xs text-slate-500">
                {report.confirmedCollections.toLocaleString()} /{' '}
                {report.totalObligations.toLocaleString()} {report.currency}
              </p>
            </Card>
            <Card>
              <p className="text-xs text-slate-500">Ledger Income / Expenses</p>
              <p className="text-sm font-semibold text-slate-900">
                +{report.ledgerIncome.toLocaleString()} / -{report.ledgerExpenses.toLocaleString()}{' '}
                {report.currency}
              </p>
            </Card>
            <Card>
              <p className="text-xs text-slate-500">Net Balance</p>
              <p className="text-2xl font-bold text-slate-900">
                {report.netBalance.toLocaleString()} {report.currency}
              </p>
            </Card>
          </div>
        ) : null}
      </main>
      <Footer locale={locale} />
    </div>
  );
}
