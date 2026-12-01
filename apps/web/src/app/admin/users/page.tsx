'use client';

import { useCallback, useEffect, useState } from 'react';
import { SystemRole, type AuthUser } from '@equb-edir/shared';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/context/AuthContext';
import { adminListUsers, adminUpdateUserStatus, ApiClientError } from '@/lib/api-client';
import { getMessages } from '@/lib/i18n';

export default function AdminUsersPage() {
  const { user, tokens, locale, isLoading } = useAuth();
  const t = getMessages(locale);

  const [users, setUsers] = useState<AuthUser[]>([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loadingList, setLoadingList] = useState(false);

  const loadUsers = useCallback(async () => {
    if (!tokens?.accessToken || user?.systemRole !== SystemRole.SUPER_ADMIN) return;
    setLoadingList(true);
    setError(null);
    try {
      const res = await adminListUsers(tokens.accessToken, { search: search.trim() || undefined });
      setUsers(res.data);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load users');
    } finally {
      setLoadingList(false);
    }
  }, [tokens?.accessToken, user?.systemRole, search]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  async function handleToggleActive(target: AuthUser) {
    if (!tokens?.accessToken) return;
    setError(null);
    try {
      await adminUpdateUserStatus(tokens.accessToken, target.id, { isActive: !target.isActive });
      await loadUsers();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to update user');
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-bold text-slate-900">{t.adminUsersTitle}</h1>

        {isLoading ? (
          <Card>
            <p className="text-sm text-slate-600">Checking permissions...</p>
          </Card>
        ) : user?.systemRole !== SystemRole.SUPER_ADMIN ? (
          <Alert variant="error">Access denied. Super Admin privileges are required.</Alert>
        ) : (
          <Card className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="w-full sm:max-w-xs">
                <Input
                  label="Search Users"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Name, email, or phone"
                />
              </div>
              <Button type="button" variant="secondary" onClick={() => void loadUsers()} loading={loadingList}>
                Refresh
              </Button>
            </div>

            {error ? <Alert variant="error">{error}</Alert> : null}

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4 font-medium">Name</th>
                    <th className="py-2 pr-4 font-medium">Contact</th>
                    <th className="py-2 pr-4 font-medium">Role</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((item) => (
                    <tr key={item.id}>
                      <td className="py-2.5 pr-4 font-medium text-slate-900">{item.fullName}</td>
                      <td className="py-2.5 pr-4 text-slate-600">{item.email ?? item.phone ?? '—'}</td>
                      <td className="py-2.5 pr-4">
                        <Badge variant={item.systemRole === SystemRole.SUPER_ADMIN ? 'warning' : 'neutral'}>
                          {item.systemRole}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-4">
                        <Badge variant={item.isActive ? 'success' : 'danger'}>
                          {item.isActive ? 'Active' : 'Suspended'}
                        </Badge>
                      </td>
                      <td className="py-2.5">
                        {item.id !== user.id ? (
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => void handleToggleActive(item)}
                          >
                            {item.isActive ? 'Deactivate' : 'Activate'}
                          </Button>
                        ) : (
                          <span className="text-xs text-slate-400">Self</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </main>
      <Footer locale={locale} />
    </div>
  );
}
