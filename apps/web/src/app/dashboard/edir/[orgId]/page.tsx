'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'next/navigation';
import type {
  ContributionObligationView,
  EdirEventView,
  OrganizationDetail,
  SupportRequestView,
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
  fetchEdirMemberArea,
  rsvpToEvent,
  submitSupportRequest,
} from '@/lib/api-client';

export default function EdirMemberAreaPage() {
  const params = useParams<{ orgId: string }>();
  const { tokens, locale } = useAuth();

  const [org, setOrg] = useState<OrganizationDetail | null>(null);
  const [obligations, setObligations] = useState<ContributionObligationView[]>([]);
  const [events, setEvents] = useState<EdirEventView[]>([]);
  const [requests, setRequests] = useState<SupportRequestView[]>([]);

  const [category, setCategory] = useState<'FUNERAL' | 'EMERGENCY' | 'MEDICAL' | 'OTHER'>(
    'EMERGENCY',
  );
  const [description, setDescription] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!tokens?.accessToken) return;
    setError(null);
    try {
      const data = await fetchEdirMemberArea(tokens.accessToken, params.orgId);
      setOrg(data.organization);
      setObligations(data.obligations);
      setEvents(data.events);
      setRequests(data.mySupportRequests);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load Edir portal');
    }
  }, [tokens?.accessToken, params.orgId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleRsvp(eventId: string, status: 'GOING' | 'VOLUNTEER') {
    if (!tokens?.accessToken) return;
    await rsvpToEvent(tokens.accessToken, eventId, status);
    setNotice(`RSVP updated to ${status}.`);
    await loadData();
  }

  async function handleSupportSubmit(e: FormEvent) {
    e.preventDefault();
    if (!tokens?.accessToken) return;
    setNotice(null);
    setError(null);
    try {
      await submitSupportRequest(tokens.accessToken, params.orgId, { category, description });
      setDescription('');
      setNotice('Support request submitted privately to Edir officers.');
      await loadData();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to submit request');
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
                <Badge variant="warning">EDIR MEMBER PORTAL</Badge>
                <span className="text-xs text-slate-500">Rules v{org.rulesVersion}</span>
              </div>
              <h1 className="text-2xl font-bold text-slate-900">{org.name}</h1>
              <p className="text-sm text-slate-600">
                {org.rulesSummary ?? 'Community mutual-support rules apply.'}
              </p>
            </Card>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card className="space-y-3">
                <h2 className="text-base font-semibold text-slate-900">
                  Community Events & Meetings
                </h2>
                {events.length === 0 ? (
                  <p className="text-xs text-slate-500">No upcoming events.</p>
                ) : (
                  <ul className="divide-y divide-slate-200 text-xs">
                    {events.map((ev) => (
                      <li key={ev.id} className="space-y-2 py-3">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-900">{ev.title}</span>
                          <Badge variant="neutral">{ev.eventType}</Badge>
                        </div>
                        <p className="text-slate-600">{ev.description}</p>
                        <p className="text-slate-500">
                          {new Date(ev.eventDate).toLocaleDateString()} · {ev.location ?? 'TBD'}
                        </p>
                        {ev.allowRsvp ? (
                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              variant="secondary"
                              onClick={() => void handleRsvp(ev.id, 'GOING')}
                            >
                              {ev.myRsvpStatus === 'GOING' ? '✓ Going' : 'RSVP Going'}
                            </Button>
                            <Button
                              type="button"
                              variant="secondary"
                              onClick={() => void handleRsvp(ev.id, 'VOLUNTEER')}
                            >
                              {ev.myRsvpStatus === 'VOLUNTEER' ? '✓ Volunteering' : 'Volunteer'}
                            </Button>
                          </div>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <div className="space-y-6">
                <Card className="space-y-3">
                  <h2 className="text-base font-semibold text-slate-900">
                    Request Assistance / Report Event
                  </h2>
                  <form onSubmit={handleSupportSubmit} className="space-y-3">
                    <div className="space-y-1">
                      <label htmlFor="req-cat" className="block text-xs font-medium text-slate-700">
                        Category
                      </label>
                      <select
                        id="req-cat"
                        value={category}
                        onChange={(e) => setCategory(e.target.value as typeof category)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                      >
                        <option value="FUNERAL">Funeral Support</option>
                        <option value="EMERGENCY">Emergency</option>
                        <option value="MEDICAL">Medical</option>
                        <option value="OTHER">Other</option>
                      </select>
                    </div>
                    <Input
                      label="Details (Private to authorized Edir officers)"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Describe the assistance needed..."
                      required
                    />
                    <Button type="submit">Submit Request</Button>
                  </form>
                </Card>

                <Card className="space-y-3">
                  <h2 className="text-base font-semibold text-slate-900">My Support Requests</h2>
                  {requests.length === 0 ? (
                    <p className="text-xs text-slate-500">No support requests submitted.</p>
                  ) : (
                    <ul className="divide-y divide-slate-200 text-xs">
                      {requests.map((r) => (
                        <li key={r.id} className="flex items-center justify-between py-2">
                          <span>
                            <strong>{r.category}</strong>: {r.description}
                          </span>
                          <Badge variant="neutral">{r.status}</Badge>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>

                <Card className="space-y-3">
                  <h2 className="text-base font-semibold text-slate-900">My Edir Obligations</h2>
                  {obligations.length === 0 ? (
                    <p className="text-xs text-slate-500">No pending obligations.</p>
                  ) : (
                    <ul className="divide-y divide-slate-200 text-xs">
                      {obligations.map((ob) => (
                        <li key={ob.id} className="flex items-center justify-between py-2">
                          <span>{ob.cycleLabel}</span>
                          <Badge variant={ob.status === 'CONFIRMED' ? 'success' : 'neutral'}>
                            {ob.status}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              </div>
            </div>
          </>
        ) : null}
      </main>
      <Footer locale={locale} />
    </div>
  );
}
