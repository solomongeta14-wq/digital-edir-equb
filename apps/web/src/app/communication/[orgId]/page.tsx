'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'next/navigation';
import type { AnnouncementView, MeetingRecordView } from '@equb-edir/shared';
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
  createMeeting,
  fetchAnnouncements,
  fetchMeetings,
  publishAnnouncement,
} from '@/lib/api-client';

export default function CommunicationPage() {
  const params = useParams<{ orgId: string }>();
  const { tokens, locale } = useAuth();
  const orgId = params.orgId;

  const [announcements, setAnnouncements] = useState<AnnouncementView[]>([]);
  const [meetings, setMeetings] = useState<MeetingRecordView[]>([]);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState<'ALL_MEMBERS' | 'LEADERSHIP_ONLY'>('ALL_MEMBERS');

  const [meetingTitle, setMeetingTitle] = useState('');
  const [agenda, setAgenda] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!tokens?.accessToken) return;
    setError(null);
    try {
      const [ann, mtg] = await Promise.all([
        fetchAnnouncements(tokens.accessToken, orgId),
        fetchMeetings(tokens.accessToken, orgId),
      ]);
      setAnnouncements(ann);
      setMeetings(mtg);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load communications');
    }
  }, [tokens?.accessToken, orgId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handlePublish(e: FormEvent) {
    e.preventDefault();
    if (!tokens?.accessToken) return;
    setNotice(null);
    setError(null);
    try {
      await publishAnnouncement(tokens.accessToken, orgId, { title, body, audience });
      setTitle('');
      setBody('');
      setNotice('Announcement published.');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to publish');
    }
  }

  async function handleMeeting(e: FormEvent) {
    e.preventDefault();
    if (!tokens?.accessToken) return;
    setNotice(null);
    setError(null);
    try {
      await createMeeting(tokens.accessToken, orgId, {
        title: meetingTitle,
        agenda,
        scheduledAt: new Date(Date.now() + 7 * 86400_000).toISOString(),
        attendeesCount: 0,
      });
      setMeetingTitle('');
      setAgenda('');
      setNotice('Meeting scheduled.');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to schedule meeting');
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-bold text-slate-900">Secretary & Communication</h1>

        {notice ? <Alert variant="success">{notice}</Alert> : null}
        {error ? <Alert variant="error">{error}</Alert> : null}

        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Publish Announcement</h2>
            <form onSubmit={handlePublish} className="space-y-3">
              <Input label="Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
              <Input label="Message" value={body} onChange={(e) => setBody(e.target.value)} required />
              <select
                aria-label="Audience"
                value={audience}
                onChange={(e) => setAudience(e.target.value as typeof audience)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              >
                <option value="ALL_MEMBERS">All Members</option>
                <option value="LEADERSHIP_ONLY">Leadership Only</option>
              </select>
              <Button type="submit">Publish Notice</Button>
            </form>

            <ul className="divide-y divide-slate-200 text-xs">
              {announcements.map((a) => (
                <li key={a.id} className="py-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">{a.title}</span>
                    <Badge variant="neutral">{a.audience}</Badge>
                  </div>
                  <p className="text-slate-600">{a.body}</p>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Meetings & Minutes</h2>
            <form onSubmit={handleMeeting} className="space-y-3">
              <Input
                label="Meeting Title"
                value={meetingTitle}
                onChange={(e) => setMeetingTitle(e.target.value)}
                required
              />
              <Input
                label="Agenda"
                value={agenda}
                onChange={(e) => setAgenda(e.target.value)}
                required
              />
              <Button type="submit">Schedule Meeting</Button>
            </form>

            <ul className="divide-y divide-slate-200 text-xs">
              {meetings.map((m) => (
                <li key={m.id} className="py-2">
                  <p className="font-semibold text-slate-900">{m.title}</p>
                  <p className="text-slate-600">{m.agenda}</p>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </main>
      <Footer locale={locale} />
    </div>
  );
}
