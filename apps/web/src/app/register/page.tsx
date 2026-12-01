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
import { ApiClientError, registerUser } from '@/lib/api-client';
import { getMessages } from '@/lib/i18n';

export default function RegisterPage() {
  const router = useRouter();
  const { locale, setAuthSession } = useAuth();
  const t = getMessages(locale);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result = await registerUser({
        fullName,
        ...(email.trim() ? { email: email.trim() } : {}),
        ...(phone.trim() ? { phone: phone.trim() } : {}),
        password,
        preferredLocale: locale,
      });
      setAuthSession(result);
      router.push('/profile');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to register');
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
            <h1 className="text-xl font-bold text-slate-900">{t.registerTitle}</h1>
            <p className="mt-1 text-xs text-slate-600">
              Provide at least an email or Ethiopian phone number (+251 / 09 / 07).
            </p>
          </div>

          {error ? <Alert variant="error">{error}</Alert> : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Full Name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Abebe Bikila"
              required
            />
            <Input
              label="Email (Optional if phone provided)"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="abebe@example.com"
            />
            <Input
              label="Phone (Optional if email provided)"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+251911223344"
            />
            <Input
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min 8 chars, upper, lower & number"
              required
            />
            <Button type="submit" loading={submitting} className="w-full">
              {t.navRegister}
            </Button>
          </form>

          <p className="text-center text-xs text-slate-600">
            Already have an account?{' '}
            <Link href="/login" className="text-emerald-800 hover:underline">
              {t.navLogin}
            </Link>
          </p>
        </Card>
      </main>
      <Footer locale={locale} />
    </div>
  );
}
