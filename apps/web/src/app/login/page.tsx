'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/context/AuthContext';
import { ApiClientError, loginUser } from '@/lib/api-client';
import { getMessages } from '@/lib/i18n';

export default function LoginPage() {
  const router = useRouter();
  const { locale, setAuthSession } = useAuth();
  const t = getMessages(locale);

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result = await loginUser({ identifier, password });
      setAuthSession(result);
      router.push('/profile');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="mx-auto flex w-full max-w-md flex-1 items-center px-4 py-10">
        <Card className="w-full space-y-5">
          <div>
            <h1 className="text-xl font-bold text-slate-900">{t.loginTitle}</h1>
            <p className="mt-1 text-xs text-slate-600">
              Sign in with your registered email address or Ethiopian phone number.
            </p>
          </div>

          {error ? <Alert variant="error">{error}</Alert> : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Email or Phone"
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="name@example.com or +251911223344"
              required
            />
            <Input
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              required
            />
            <Button type="submit" loading={submitting} className="w-full">
              {t.navLogin}
            </Button>
          </form>

          <div className="flex items-center justify-between text-xs text-slate-600">
            <Link href="/forgot-password" className="text-emerald-800 hover:underline">
              Forgot password?
            </Link>
            <Link href="/register" className="text-emerald-800 hover:underline">
              Create account
            </Link>
          </div>
        </Card>
      </main>
      <Footer locale={locale} />
    </div>
  );
}
