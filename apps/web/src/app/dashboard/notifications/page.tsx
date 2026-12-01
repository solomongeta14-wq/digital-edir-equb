'use client';

import { useCallback, useEffect, useState } from 'react';
import type { MemberNotificationView } from '@equb-edir/shared';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useAuth } from '@/context/AuthContext';
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/lib/api-client';
import { getMessages } from '@/lib/i18n';

export default function MemberNotificationsPage() {
  const { tokens, locale } = useAuth();
  const t = getMessages(locale);

  const [notifications, setNotifications] = useState<MemberNotificationView[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [category, setCategory] = useState('');

  const loadNotifications = useCallback(async () => {
    if (!tokens?.accessToken) return;
    const res = await fetchNotifications(tokens.accessToken, {
      category: category || undefined,
    });
    setNotifications(res.items);
    setUnreadCount(res.unreadCount);
  }, [tokens?.accessToken, category]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  async function handleMarkRead(id: string) {
    if (!tokens?.accessToken) return;
    await markNotificationRead(tokens.accessToken, id);
    await loadNotifications();
  }

  async function handleMarkAllRead() {
    if (!tokens?.accessToken) return;
    await markAllNotificationsRead(tokens.accessToken);
    await loadNotifications();
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{t.notificationsTitle}</h1>
            <p className="text-xs text-slate-600">{unreadCount} unread notifications</p>
          </div>
          <div className="flex items-center gap-2">
            <select
              aria-label="Filter notifications"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="">All Categories</option>
              <option value="DUE_DATE">Due Dates</option>
              <option value="PAYMENT">Payments</option>
              <option value="PAYOUT">Payouts</option>
              <option value="EVENT">Events</option>
              <option value="MEMBERSHIP">Membership</option>
            </select>
            <Button type="button" variant="secondary" onClick={() => void handleMarkAllRead()}>
              Mark All Read
            </Button>
          </div>
        </div>

        <Card>
          {notifications.length === 0 ? (
            <p className="text-sm text-slate-600">You have no notifications.</p>
          ) : (
            <ul className="divide-y divide-slate-200">
              {notifications.map((n) => (
                <li key={n.id} className="flex items-start justify-between gap-4 py-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant={n.isRead ? 'neutral' : 'success'}>{n.category}</Badge>
                      <span className="text-sm font-semibold text-slate-900">{n.title}</span>
                    </div>
                    <p className="text-xs text-slate-600">{n.message}</p>
                    <p className="text-[11px] text-slate-400">
                      {new Date(n.createdAt).toLocaleString()}
                    </p>
                  </div>
                  {!n.isRead ? (
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => void handleMarkRead(n.id)}
                    >
                      Mark Read
                    </Button>
                  ) : null}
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
