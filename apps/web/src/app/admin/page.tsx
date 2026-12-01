'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  SystemRole,
  type AuditLogView,
  type OrganizationVerificationView,
  type PlatformSupportTicketView,
  type SuperAdminOverview,
} from '@equb-edir/shared';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useAuth } from '@/context/AuthContext';
import {
  ApiClientError,
  fetchAuditLogs,
  fetchOrgVerifications,
  fetchPlatformTickets,
  fetchSuperAdminOverview,
  reviewOrgVerification,
  updatePlatformTicket,
} from '@/lib/api-client';

export default function SuperAdminGovernancePage() {
  const { user, tokens, locale, isLoading } = useAuth();

  const [overview, setOverview] = useState<SuperAdminOverview | null>(null);
  const [verifications, setVerifications] = useState<OrganizationVerificationView[]>([]);
  const [tickets, setTickets] = useState<PlatformSupportTicketView[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogView[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!tokens?.accessToken || user?.systemRole !== SystemRole.SUPER_ADMIN) return;
    setError(null);
    try {
      const [ov, ver, tix, logs] = await Promise.all([
        fetchSuperAdminOverview(tokens.accessToken),
        fetchOrgVerifications(tokens.accessToken),
        fetchPlatformTickets(tokens.accessToken),
        fetchAuditLogs(tokens.accessToken),
      ]);
      setOverview(ov);
      setVerifications(ver);
      setTickets(tix);
      setAuditLogs(logs);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load Super Admin console');
    }
  }, [tokens?.accessToken, user?.systemRole]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleReviewVerification(id: string, status: 'APPROVED' | 'REJECTED') {
    if (!tokens?.accessToken) return;
    setNotice(null);
    await reviewOrgVerification(tokens.accessToken, id, {
      status,
      reviewReason: status === 'APPROVED' ? 'Verified documentation' : 'Incomplete evidence',
    });
    setNotice(`Verification ${status.toLowerCase()}.`);
    await loadAll();
  }

  async function handleResolveTicket(id: string) {
    if (!tokens?.accessToken) return;
    setNotice(null);
    await updatePlatformTicket(tokens.accessToken, id, {
      status: 'RESOLVED',
      resolutionNote: 'Resolved by platform governance team',
    });
    setNotice('Support ticket resolved.');
    await loadAll();
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-bold text-slate-900">Super Admin Governance Console</h1>

        {notice ? <Alert variant="success">{notice}</Alert> : null}
        {error ? <Alert variant="error">{error}</Alert> : null}

        {isLoading ? (
          <Card>
            <p className="text-sm text-slate-600">Checking permissions...</p>
          </Card>
        ) : user?.systemRole !== SystemRole.SUPER_ADMIN ? (
          <Alert variant="error">Access denied. Super Admin privileges are required.</Alert>
        ) : (
          <>
            {overview ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card>
                  <p className="text-xs text-slate-500">Users (Active / Total)</p>
                  <p className="text-2xl font-bold text-slate-900">
                    {overview.activeUsers} / {overview.totalUsers}
                  </p>
                </Card>
                <Card>
                  <p className="text-xs text-slate-500">Equb / Edir Orgs</p>
                  <p className="text-2xl font-bold text-slate-900">
                    {overview.equbOrganizations} / {overview.edirOrganizations}
                  </p>
                </Card>
                <Card>
                  <p className="text-xs text-slate-500">Pending Verifications</p>
                  <p className="text-2xl font-bold text-slate-900">
                    {overview.pendingVerifications}
                  </p>
                </Card>
                <Card>
                  <p className="text-xs text-slate-500">Open Support Tickets</p>
                  <p className="text-2xl font-bold text-slate-900">{overview.openSupportTickets}</p>
                </Card>
              </div>
            ) : null}

            <div className="grid gap-6 lg:grid-cols-2">
              <Card className="space-y-3">
                <h2 className="text-base font-semibold text-slate-900">
                  Organization Verifications
                </h2>
                {verifications.length === 0 ? (
                  <p className="text-xs text-slate-500">No verification requests.</p>
                ) : (
                  <ul className="divide-y divide-slate-200 text-xs">
                    {verifications.map((v) => (
                      <li key={v.id} className="flex items-center justify-between gap-2 py-2">
                        <div>
                          <p className="font-medium text-slate-900">
                            {v.organizationName} ({v.organizationType})
                          </p>
                          <p className="text-slate-500">Ref: {v.evidenceRef ?? 'N/A'}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="neutral">{v.status}</Badge>
                          {v.status === 'SUBMITTED' ? (
                            <>
                              <Button
                                type="button"
                                onClick={() => void handleReviewVerification(v.id, 'APPROVED')}
                              >
                                Approve
                              </Button>
                              <Button
                                type="button"
                                variant="danger"
                                onClick={() => void handleReviewVerification(v.id, 'REJECTED')}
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
                <h2 className="text-base font-semibold text-slate-900">Platform Support Tickets</h2>
                {tickets.length === 0 ? (
                  <p className="text-xs text-slate-500">No support tickets.</p>
                ) : (
                  <ul className="divide-y divide-slate-200 text-xs">
                    {tickets.map((t) => (
                      <li key={t.id} className="flex items-center justify-between gap-2 py-2">
                        <div>
                          <p className="font-medium text-slate-900">
                            {t.subject} ({t.priority})
                          </p>
                          <p className="text-slate-500">
                            {t.requesterName} · {t.category}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="neutral">{t.status}</Badge>
                          {t.status === 'OPEN' ? (
                            <Button type="button" onClick={() => void handleResolveTicket(t.id)}>
                              Resolve
                            </Button>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>

            <Card className="space-y-3">
              <h2 className="text-base font-semibold text-slate-900">Recent Audit Trail</h2>
              {auditLogs.length === 0 ? (
                <p className="text-xs text-slate-500">No audit events recorded.</p>
              ) : (
                <ul className="divide-y divide-slate-200 text-xs">
                  {auditLogs.slice(0, 15).map((log) => (
                    <li key={log.id} className="flex items-center justify-between py-2">
                      <span className="font-mono text-slate-800">{log.action}</span>
                      <span className="text-slate-500">
                        {log.entityType} · {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </>
        )}
      </main>
      <Footer locale={locale} />
    </div>
  );
}
