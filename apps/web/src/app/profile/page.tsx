'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import type { AuthSessionInfo, SupportedLocale } from '@equb-edir/shared';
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
  changeMyPassword,
  fetchMySessions,
  revokeMySession,
  updateMyProfile,
} from '@/lib/api-client';
import { getMessages } from '@/lib/i18n';

export default function ProfilePage() {
  const { user, tokens, locale, isLoading, updateUserState } = useAuth();
  const t = getMessages(locale);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [preferredLocale, setPreferredLocale] = useState<SupportedLocale>('en');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [sessions, setSessions] = useState<AuthSessionInfo[]>([]);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [passwordNotice, setPasswordNotice] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const loadSessions = useCallback(async () => {
    if (!tokens?.accessToken) return;
    try {
      const data = await fetchMySessions(tokens.accessToken);
      setSessions(data);
    } catch {
      // Non-blocking if sessions fail to load
    }
  }, [tokens?.accessToken]);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName);
      setEmail(user.email ?? '');
      setPhone(user.phone ?? '');
      setAddress(user.address ?? '');
      setPreferredLocale(user.preferredLocale);
    }
    void loadSessions();
  }, [user, loadSessions]);

  async function handleProfileSubmit(e: FormEvent) {
    e.preventDefault();
    if (!tokens?.accessToken) return;
    setProfileNotice(null);
    setProfileError(null);
    setSavingProfile(true);
    try {
      const updated = await updateMyProfile(tokens.accessToken, {
        fullName,
        email: email.trim() || null,
        phone: phone.trim() || null,
        address: address.trim() || null,
        preferredLocale,
      });
      updateUserState(updated);
      setProfileNotice('Profile updated successfully.');
    } catch (err) {
      setProfileError(err instanceof ApiClientError ? err.message : 'Failed to update profile');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePasswordSubmit(e: FormEvent) {
    e.preventDefault();
    if (!tokens?.accessToken) return;
    setPasswordNotice(null);
    setPasswordError(null);
    setSavingPassword(true);
    try {
      await changeMyPassword(tokens.accessToken, { currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setPasswordNotice('Password updated successfully.');
    } catch (err) {
      setPasswordError(err instanceof ApiClientError ? err.message : 'Failed to change password');
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleRevokeSession(sessionId: string) {
    if (!tokens?.accessToken) return;
    await revokeMySession(tokens.accessToken, sessionId);
    await loadSessions();
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-slate-900">{t.profileTitle}</h1>
          {user ? <Badge variant="success">{user.systemRole}</Badge> : null}
        </div>

        {isLoading ? (
          <Card>
            <p className="text-sm text-slate-600">Loading your profile...</p>
          </Card>
        ) : !user ? (
          <Card className="space-y-3">
            <p className="text-sm text-slate-700">You must be signed in to view your profile.</p>
            <Link href="/login" className="inline-block text-sm font-medium text-emerald-800 hover:underline">
              Go to Sign In →
            </Link>
          </Card>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="space-y-4">
              <h2 className="text-base font-semibold text-slate-900">Personal Details</h2>
              {profileNotice ? <Alert variant="success">{profileNotice}</Alert> : null}
              {profileError ? <Alert variant="error">{profileError}</Alert> : null}

              <form onSubmit={handleProfileSubmit} className="space-y-3">
                <Input label="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
                <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                <Input label="Phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
                <Input label="Address" value={address} onChange={(e) => setAddress(e.target.value)} />

                <div className="space-y-1">
                  <label htmlFor="preferred-locale" className="block text-xs font-medium text-slate-700">
                    Preferred Language
                  </label>
                  <select
                    id="preferred-locale"
                    value={preferredLocale}
                    onChange={(e) => setPreferredLocale(e.target.value === 'am' ? 'am' : 'en')}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  >
                    <option value="en">English</option>
                    <option value="am">አማርኛ (Amharic)</option>
                  </select>
                </div>

                <Button type="submit" loading={savingProfile}>
                  Save Profile
                </Button>
              </form>
            </Card>

            <div className="space-y-6">
              <Card className="space-y-4">
                <h2 className="text-base font-semibold text-slate-900">Change Password</h2>
                {passwordNotice ? <Alert variant="success">{passwordNotice}</Alert> : null}
                {passwordError ? <Alert variant="error">{passwordError}</Alert> : null}

                <form onSubmit={handlePasswordSubmit} className="space-y-3">
                  <Input
                    label="Current Password"
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                  />
                  <Input
                    label="New Password"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                  <Button type="submit" loading={savingPassword}>
                    Update Password
                  </Button>
                </form>
              </Card>

              <Card className="space-y-3">
                <h2 className="text-base font-semibold text-slate-900">{t.sessionsTitle}</h2>
                {sessions.length === 0 ? (
                  <p className="text-xs text-slate-500">No active sessions found.</p>
                ) : (
                  <ul className="divide-y divide-slate-200">
                    {sessions.map((session) => (
                      <li key={session.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                        <div>
                          <p className="font-medium text-slate-800">
                            {session.userAgent ?? 'Unknown device'}{' '}
                            {session.isCurrent ? <Badge variant="success">Current</Badge> : null}
                          </p>
                          <p className="text-slate-500">
                            IP: {session.ipAddress ?? 'N/A'} · Expires:{' '}
                            {new Date(session.expiresAt).toLocaleDateString()}
                          </p>
                        </div>
                        {!session.isCurrent ? (
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => void handleRevokeSession(session.id)}
                          >
                            Revoke
                          </Button>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          </div>
        )}
      </main>
      <Footer locale={locale} />
    </div>
  );
}
