'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'next/navigation';
import type {
  EdirAdminOverview,
  EdirSupportRequestAdminView,
  HouseholdView,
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
  createEdirEvent,
  distributeEdirAssistance,
  fetchEdirAdminOverview,
  fetchEdirHouseholds,
  fetchEdirSupportRequests,
  reviewEdirSupportRequest,
} from '@/lib/api-client';

export default function EdirAdminDashboardPage() {
  const params = useParams<{ orgId: string }>();
  const { tokens, locale } = useAuth();
  const orgId = params.orgId;

  const [overview, setOverview] = useState<EdirAdminOverview | null>(null);
  const [households, setHouseholds] = useState<HouseholdView[]>([]);
  const [requests, setRequests] = useState<EdirSupportRequestAdminView[]>([]);

  const [eventTitle, setEventTitle] = useState('');
  const [eventType, setEventType] = useState<'MEETING' | 'FUNERAL' | 'EMERGENCY' | 'ANNOUNCEMENT'>('MEETING');
  const [eventDesc, setEventDesc] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!tokens?.accessToken) return;
    setError(null);
    try {
      const [ov, hh, reqs] = await Promise.all([
        fetchEdirAdminOverview(tokens.accessToken, orgId),
        fetchEdirHouseholds(tokens.accessToken, orgId),
        fetchEdirSupportRequests(tokens.accessToken, orgId),
      ]);
      setOverview(ov);
      setHouseholds(hh);
      setRequests(reqs);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load Edir admin console');
    }
  }, [tokens?.accessToken, orgId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleCreateEvent(e: FormEvent) {
    e.preventDefault();
    if (!tokens?.accessToken) return;
    setNotice(null);
    setError(null);
    try {
      await createEdirEvent(tokens.accessToken, orgId, {
        title: eventTitle,
        eventType,
        description: eventDesc,
        eventDate: new Date(Date.now() + 3 * 86400_000).toISOString(),
        allowRsvp: true,
        isMemberVisible: true,
      });
      setEventTitle('');
      setEventDesc('');
      setNotice('Edir event published to members.');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to create event');
    }
  }

  async function handleReview(requestId: string, status: 'APPROVED' | 'REJECTED') {
    if (!tokens?.accessToken) return;
    setNotice(null);
    setError(null);
    try {
      await reviewEdirSupportRequest(tokens.accessToken, orgId, requestId, { status });
      setNotice(`Support request ${status.toLowerCase()}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Review failed');
    }
  }

  async function handleDistribute(requestId: string) {
    if (!tokens?.accessToken) return;
    setNotice(null);
    setError(null);
    try {
      await distributeEdirAssistance(tokens.accessToken, orgId, requestId, {
        amount: 2500,
        reference: `ASSIST-${Date.now().toString(36).toUpperCase()}`,
      });
      setNotice('Assistance distributed and recorded.');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Distribution failed');
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-bold text-slate-900">
          {overview ? `${overview.organizationName} — Edir Admin` : 'Edir Administration'}
        </h1>

        {notice ? <Alert variant="success">{notice}</Alert> : null}
        {error ? <Alert variant="error">{error}</Alert> : null}

        {overview ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <p className="text-xs text-slate-500">Active Members</p>
              <p className="text-2xl font-bold text-slate-900">{overview.activeMembersCount}</p>
            </Card>
            <Card>
              <p className="text-xs text-slate-500">Registered Households</p>
              <p className="text-2xl font-bold text-slate-900">{overview.householdsCount}</p>
            </Card>
            <Card>
              <p className="text-xs text-slate-500">Pending Support Requests</p>
              <p className="text-2xl font-bold text-slate-900">
                {overview.pendingSupportRequestsCount}
              </p>
            </Card>
            <Card>
              <p className="text-xs text-slate-500">Support Distributed</p>
              <p className="text-2xl font-bold text-slate-900">
                {overview.totalSupportDistributed.toLocaleString()} {overview.currency}
              </p>
            </Card>
          </div>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Create Community Event</h2>
            <form onSubmit={handleCreateEvent} className="space-y-3">
              <Input
                label="Event Title"
                value={eventTitle}
                onChange={(e) => setEventTitle(e.target.value)}
                required
              />
              <select
                aria-label="Event type"
                value={eventType}
                onChange={(e) => setEventType(e.target.value as typeof eventType)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              >
                <option value="MEETING">Meeting</option>
                <option value="FUNERAL">Funeral Support</option>
                <option value="EMERGENCY">Emergency</option>
                <option value="ANNOUNCEMENT">Announcement</option>
              </select>
              <Input
                label="Description"
                value={eventDesc}
                onChange={(e) => setEventDesc(e.target.value)}
                required
              />
              <Button type="submit">Publish Event</Button>
            </form>
          </Card>

          <Card className="space-y-3">
            <h2 className="text-base font-semibold text-slate-900">
              Households ({households.length})
            </h2>
            {households.length === 0 ? (
              <p className="text-xs text-slate-500">No households registered yet.</p>
            ) : (
              <ul className="divide-y divide-slate-200 text-xs">
                {households.map((h) => (
                  <li key={h.id} className="flex items-center justify-between py-2">
                    <div>
                      <p className="font-medium text-slate-900">{h.householdName}</p>
                      <p className="text-slate-500">
                        Head: {h.headName} · {h.memberCount} members
                      </p>
                    </div>
                    <Badge variant="neutral">{h.emergencyContactPhone ?? 'No emergency #'}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Card className="space-y-3">
          <h2 className="text-base font-semibold text-slate-900">
            Assistance & Support Requests
          </h2>
          {requests.length === 0 ? (
            <p className="text-xs text-slate-500">No support requests submitted.</p>
          ) : (
            <ul className="divide-y divide-slate-200 text-xs">
              {requests.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <p className="font-medium text-slate-900">
                      {r.requesterName} · {r.category}
                    </p>
                    <p className="text-slate-600">{r.description}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="neutral">{r.status}</Badge>
                    {r.status === 'SUBMITTED' ? (
                      <>
                        <Button type="button" onClick={() => void handleReview(r.id, 'APPROVED')}>
                          Approve
                        </Button>
                        <Button
                          type="button"
                          variant="danger"
                          onClick={() => void handleReview(r.id, 'REJECTED')}
                        >
                          Reject
                        </Button>
                      </>
                    ) : null}
                    {r.status === 'APPROVED' && !r.distributedAt ? (
                      <Button type="button" onClick={() => void handleDistribute(r.id)}>
                        Distribute 2,500
                      </Button>
                    ) : null}
                  </div>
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
