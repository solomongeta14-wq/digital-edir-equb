'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/context/AuthContext';
import { ApiClientError, forgotPassword, resetPassword } from '@/lib/api-client';
import { getMessages } from '@/lib/i18n';

export default function ForgotPasswordPage() {
  const { locale } = useAuth();
  const t = getMessages(locale);

  const [identifier, setIdentifier] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleRequest(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setSubmitting(true);
    try {
      const res = await forgotPassword({ identifier });
      setMessage(
        res.devResetToken
          ? `${res.message} (Dev token: ${res.devResetToken})`
          : res.message,
      );
      if (res.devResetToken) {
        setToken(res.devResetToken);
      }
      setStep('reset');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Request failed');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReset(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setSubmitting(true);
    try {
      await resetPassword({ token, newPassword });
      setMessage('Password reset successfully. You can now sign in.');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Reset failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="mx-auto flex w-full max-w-md flex-1 items-center px-4 py-10">
        <Card className="w-full space-y-5">
          <h1 className="text-xl font-bold text-slate-900">{t.forgotPasswordTitle}</h1>

          {message ? <Alert variant="success">{message}</Alert> : null}
          {error ? <Alert variant="error">{error}</Alert> : null}

          {step === 'request' ? (
            <form onSubmit={handleRequest} className="space-y-4">
              <Input
                label="Email or Phone"
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="name@example.com or +251911223344"
                required
              />
              <Button type="submit" loading={submitting} className="w-full">
                Send Reset Link
              </Button>
            </form>
          ) : (
            <form onSubmit={handleReset} className="space-y-4">
              <Input
                label="Reset Token"
                type="text"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                required
              />
              <Input
                label="New Password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
              <Button type="submit" loading={submitting} className="w-full">
                Confirm Password Reset
              </Button>
            </form>
          )}

          <p className="text-center text-xs text-slate-600">
            <Link href="/login" className="text-emerald-800 hover:underline">
              Back to Sign In
            </Link>
          </p>
        </Card>
      </main>
      <Footer locale={locale} />
    </div>
  );
}
