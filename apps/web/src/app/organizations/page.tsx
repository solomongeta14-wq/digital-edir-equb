'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { OrganizationType, type OrganizationSummary } from '@equb-edir/shared';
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
  createOrganization,
  discoverOrganizations,
  fetchMyOrganizations,
  joinByInvitationCode,
  requestToJoinOrganization,
} from '@/lib/api-client';
import { getMessages } from '@/lib/i18n';

export default function OrganizationsPage() {
  const { user, tokens, locale } = useAuth();
  const t = getMessages(locale);

  const [myOrgs, setMyOrgs] = useState<OrganizationSummary[]>([]);
  const [publicOrgs, setPublicOrgs] = useState<OrganizationSummary[]>([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [inviteCode, setInviteCode] = useState('');

  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<OrganizationType>(OrganizationType.EQUB);
  const [newLocation, setNewLocation] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [newDescription, setNewDescription] = useState('');

  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const pubRes = await discoverOrganizations({
        search: search.trim() || undefined,
        type: typeFilter || undefined,
      });
      setPublicOrgs(pubRes.data);

      if (tokens?.accessToken) {
        const myRes = await fetchMyOrganizations(tokens.accessToken, {
          search: search.trim() || undefined,
          type: typeFilter || undefined,
        });
        setMyOrgs(myRes.data);
      } else {
        setMyOrgs([]);
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load organizations');
    } finally {
      setLoading(false);
    }
  }, [tokens?.accessToken, search, typeFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleJoinByCode(e: FormEvent) {
    e.preventDefault();
    if (!tokens?.accessToken) return;
    setNotice(null);
    setError(null);
    try {
      const joined = await joinByInvitationCode(tokens.accessToken, inviteCode);
      setInviteCode('');
      setNotice(`Joined "${joined.name}" successfully.`);
      await loadData();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Invalid invitation code');
    }
  }

  async function handleCreateOrg(e: FormEvent) {
    e.preventDefault();
    if (!tokens?.accessToken) return;
    setNotice(null);
    setError(null);
    try {
      const created = await createOrganization(tokens.accessToken, {
        name: newName,
        type: newType,
        location: newLocation.trim() || undefined,
        description: newDescription.trim() || undefined,
        contributionAmount: newAmount ? Number(newAmount) : undefined,
        contributionFrequency: newAmount ? 'MONTHLY' : undefined,
        currency: 'ETB',
        isPublic: true,
        allowSelfLeave: true,
      });
      setShowCreate(false);
      setNewName('');
      setNewLocation('');
      setNewAmount('');
      setNewDescription('');
      setNotice(`Created "${created.name}" successfully.`);
      await loadData();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to create organization');
    }
  }

  async function handleRequestJoin(orgId: string) {
    if (!tokens?.accessToken) return;
    setNotice(null);
    setError(null);
    try {
      await requestToJoinOrganization(tokens.accessToken, orgId);
      setNotice('Join request submitted for administrator review.');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to submit join request');
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{t.organizationsTitle}</h1>
            <p className="text-sm text-slate-600">
              Manage your Equb & Edir memberships or discover public community groups.
            </p>
          </div>
          {user ? (
            <Button type="button" onClick={() => setShowCreate((v) => !v)}>
              {showCreate ? 'Close Form' : '+ New Organization'}
            </Button>
          ) : null}
        </div>

        {notice ? <Alert variant="success">{notice}</Alert> : null}
        {error ? <Alert variant="error">{error}</Alert> : null}

        {showCreate && user ? (
          <Card className="space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Create Equb or Edir</h2>
            <form onSubmit={handleCreateOrg} className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Organization Name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Addis Unity Equb"
                required
              />
              <div className="space-y-1">
                <label htmlFor="org-type" className="block text-xs font-medium text-slate-700">
                  Type
                </label>
                <select
                  id="org-type"
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as OrganizationType)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                >
                  <option value={OrganizationType.EQUB}>EQUB (Rotating Savings)</option>
                  <option value={OrganizationType.EDIR}>EDIR (Mutual Support)</option>
                </select>
              </div>
              <Input
                label="Location"
                value={newLocation}
                onChange={(e) => setNewLocation(e.target.value)}
                placeholder="Bole, Addis Ababa"
              />
              <Input
                label="Monthly Contribution (ETB)"
                type="number"
                value={newAmount}
                onChange={(e) => setNewAmount(e.target.value)}
                placeholder="1000"
              />
              <div className="sm:col-span-2">
                <Input
                  label="Description"
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Purpose and schedule overview"
                />
              </div>
              <div className="sm:col-span-2">
                <Button type="submit">Create Organization</Button>
              </div>
            </form>
          </Card>
        ) : null}

        <Card className="grid gap-4 sm:grid-cols-3">
          <Input
            label="Search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Name or location"
          />
          <div className="space-y-1">
            <label htmlFor="filter-type" className="block text-xs font-medium text-slate-700">
              Filter by Type
            </label>
            <select
              id="filter-type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            >
              <option value="">All Types</option>
              <option value="EQUB">Equb</option>
              <option value="EDIR">Edir</option>
            </select>
          </div>
          {user ? (
            <form onSubmit={handleJoinByCode} className="flex items-end gap-2">
              <div className="flex-1">
                <Input
                  label="Join by Invite Code"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  placeholder="A1B2C3D4"
                />
              </div>
              <Button type="submit" variant="secondary">
                Join
              </Button>
            </form>
          ) : null}
        </Card>

        {user ? (
          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-slate-900">My Organizations</h2>
            {myOrgs.length === 0 ? (
              <Card>
                <p className="text-sm text-slate-600">
                  You do not belong to any organizations yet. Create one or join using an invite code.
                </p>
              </Card>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {myOrgs.map((org) => (
                  <Card key={org.id} className="flex flex-col justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant={org.type === OrganizationType.EQUB ? 'success' : 'warning'}>
                          {org.type}
                        </Badge>
                        {org.myRole ? <Badge variant="neutral">{org.myRole}</Badge> : null}
                      </div>
                      <h3 className="text-base font-semibold text-slate-900">{org.name}</h3>
                      <p className="text-xs text-slate-500">
                        {org.location ?? 'Ethiopia'} · {org.memberCount ?? 0} members
                      </p>
                    </div>
                    <Link
                      href={`/organizations/${org.id}`}
                      className="text-xs font-medium text-emerald-800 hover:underline"
                    >
                      Open Organization →
                    </Link>
                  </Card>
                ))}
              </div>
            )}
          </section>
        ) : null}

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-slate-900">Discover Public Organizations</h2>
          {loading ? (
            <Card>
              <p className="text-sm text-slate-600">Loading organizations...</p>
            </Card>
          ) : publicOrgs.length === 0 ? (
            <Card>
              <p className="text-sm text-slate-600">No public organizations found.</p>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {publicOrgs.map((org) => (
                <Card key={org.id} className="flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant={org.type === OrganizationType.EQUB ? 'success' : 'warning'}>
                        {org.type}
                      </Badge>
                      <span className="text-xs text-slate-500">{org.currency}</span>
                    </div>
                    <h3 className="text-base font-semibold text-slate-900">{org.name}</h3>
                    <p className="text-xs text-slate-600">{org.description ?? 'Community group'}</p>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/organizations/${org.id}`}
                      className="text-xs font-medium text-emerald-800 hover:underline"
                    >
                      View Details
                    </Link>
                    {user ? (
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => void handleRequestJoin(org.id)}
                      >
                        Request Join
                      </Button>
                    ) : null}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>
      </main>
      <Footer locale={locale} />
    </div>
  );
}
