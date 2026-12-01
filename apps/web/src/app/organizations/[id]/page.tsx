'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  OrganizationRole,
  type JoinRequestView,
  type OrganizationDetail,
  type OrganizationInvitationView,
  type OrganizationMemberView,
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
  createOrganizationInvitation,
  fetchJoinRequests,
  fetchOrganizationDetail,
  fetchOrganizationInvitations,
  fetchOrganizationMembers,
  leaveOrganization,
  reviewJoinRequest,
  updateOrganization,
} from '@/lib/api-client';

export default function OrganizationDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user, tokens, locale } = useAuth();
  const orgId = params.id;

  const [org, setOrg] = useState<OrganizationDetail | null>(null);
  const [members, setMembers] = useState<OrganizationMemberView[]>([]);
  const [invitations, setInvitations] = useState<OrganizationInvitationView[]>([]);
  const [joinRequests, setJoinRequests] = useState<JoinRequestView[]>([]);
  const [rulesInput, setRulesInput] = useState('');

  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isAdmin = org?.myRole === OrganizationRole.ADMIN;

  const loadAll = useCallback(async () => {
    setError(null);
    try {
      const detail = await fetchOrganizationDetail(orgId, tokens?.accessToken);
      setOrg(detail);
      setRulesInput(detail.rulesSummary ?? '');

      if (tokens?.accessToken && detail.myStatus === 'ACTIVE') {
        const memberList = await fetchOrganizationMembers(tokens.accessToken, orgId);
        setMembers(memberList);

        if (detail.myRole === OrganizationRole.ADMIN) {
          const [invList, reqList] = await Promise.all([
            fetchOrganizationInvitations(tokens.accessToken, orgId),
            fetchJoinRequests(tokens.accessToken, orgId),
          ]);
          setInvitations(invList);
          setJoinRequests(reqList);
        }
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load organization');
    }
  }, [orgId, tokens?.accessToken]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleSaveRules(e: FormEvent) {
    e.preventDefault();
    if (!tokens?.accessToken) return;
    setNotice(null);
    setError(null);
    try {
      const updated = await updateOrganization(tokens.accessToken, orgId, {
        rulesSummary: rulesInput,
      });
      setOrg(updated);
      setNotice(`Rules updated (version ${updated.rulesVersion}).`);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to update rules');
    }
  }

  async function handleCreateInvite() {
    if (!tokens?.accessToken) return;
    setNotice(null);
    setError(null);
    try {
      const inv = await createOrganizationInvitation(tokens.accessToken, orgId, {
        role: OrganizationRole.MEMBER,
        expiresInHours: 72,
        maxUses: 10,
      });
      setInvitations((prev) => [inv, ...prev]);
      setNotice(`Created invite code: ${inv.code}`);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to create invite');
    }
  }

  async function handleReviewRequest(requestId: string, decision: 'APPROVE' | 'REJECT') {
    if (!tokens?.accessToken) return;
    setNotice(null);
    setError(null);
    try {
      const updated = await reviewJoinRequest(tokens.accessToken, orgId, requestId, { decision });
      setJoinRequests(updated);
      await loadAll();
      setNotice(`Join request ${decision.toLowerCase()}d.`);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to review request');
    }
  }

  async function handleLeave() {
    if (!tokens?.accessToken) return;
    setNotice(null);
    setError(null);
    try {
      await leaveOrganization(tokens.accessToken, orgId);
      router.push('/organizations');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to leave organization');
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
            <Card className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Badge variant="success">{org.type}</Badge>
                  {org.myRole ? <Badge variant="neutral">{org.myRole}</Badge> : null}
                  <span className="text-xs text-slate-500">Rules v{org.rulesVersion}</span>
                </div>
                <h1 className="text-2xl font-bold text-slate-900">{org.name}</h1>
                <p className="text-sm text-slate-600">
                  {org.description ?? 'No description provided'} · {org.location ?? 'Ethiopia'}
                </p>
              </div>
              {user && org.myStatus === 'ACTIVE' && org.type === 'EQUB' && (org.myRole === 'ADMIN' || org.myRole === 'TREASURER') ? (
                <Button type="button" onClick={() => router.push(`/equb/${org.id}`)}>
                  Equb Admin Console
                </Button>
              ) : null}
              {user && org.myStatus === 'ACTIVE' && org.type === 'EDIR' && (org.myRole === 'ADMIN' || org.myRole === 'SECRETARY') ? (
                <Button type="button" onClick={() => router.push(`/edir/${org.id}`)}>
                  Edir Admin Console
                </Button>
              ) : null}
              {user && org.myStatus === 'ACTIVE' && (org.myRole === 'ADMIN' || org.myRole === 'TREASURER') ? (
                <>
                  <Button type="button" variant="secondary" onClick={() => router.push(`/finance/${org.id}`)}>
                    Ledger
                  </Button>
                  <Button type="button" variant="secondary" onClick={() => router.push(`/reports/${org.id}`)}>
                    Reports
                  </Button>
                </>
              ) : null}
              {user && org.myStatus === 'ACTIVE' ? (
                <Button type="button" variant="secondary" onClick={() => router.push(`/communication/${org.id}`)}>
                  Notices & Meetings
                </Button>
              ) : null}
              {user && org.myStatus === 'ACTIVE' && org.allowSelfLeave ? (
                <Button type="button" variant="secondary" onClick={() => void handleLeave()}>
                  Leave Organization
                </Button>
              ) : null}
            </Card>

            <Card className="space-y-3">
              <h2 className="text-base font-semibold text-slate-900">Rules & Contribution Policy</h2>
              {isAdmin ? (
                <form onSubmit={handleSaveRules} className="space-y-3">
                  <Input
                    label="Rules Summary"
                    value={rulesInput}
                    onChange={(e) => setRulesInput(e.target.value)}
                  />
                  <Button type="submit">Update Rules</Button>
                </form>
              ) : (
                <p className="text-sm text-slate-700">
                  {org.rulesSummary ?? 'Standard organization rules apply.'}
                </p>
              )}
            </Card>

            {members.length > 0 ? (
              <Card className="space-y-3">
                <h2 className="text-base font-semibold text-slate-900">
                  Members ({members.length})
                </h2>
                <ul className="divide-y divide-slate-200 text-sm">
                  {members.map((m) => (
                    <li key={m.membershipId} className="flex items-center justify-between py-2">
                      <div>
                        <p className="font-medium text-slate-900">{m.fullName}</p>
                        {m.email || m.phone ? (
                          <p className="text-xs text-slate-500">{m.email ?? m.phone}</p>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="neutral">{m.role}</Badge>
                        <Badge variant={m.status === 'ACTIVE' ? 'success' : 'warning'}>
                          {m.status}
                        </Badge>
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
            ) : null}

            {isAdmin ? (
              <div className="grid gap-6 lg:grid-cols-2">
                <Card className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-semibold text-slate-900">Invitation Codes</h2>
                    <Button type="button" onClick={() => void handleCreateInvite()}>
                      Generate Code
                    </Button>
                  </div>
                  {invitations.length === 0 ? (
                    <p className="text-xs text-slate-500">No invitation codes generated yet.</p>
                  ) : (
                    <ul className="divide-y divide-slate-200 text-xs">
                      {invitations.map((inv) => (
                        <li key={inv.id} className="flex items-center justify-between py-2">
                          <span className="font-mono font-semibold text-slate-900">{inv.code}</span>
                          <span className="text-slate-600">
                            {inv.usedCount}/{inv.maxUses} used · {inv.role}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>

                <Card className="space-y-3">
                  <h2 className="text-base font-semibold text-slate-900">Join Requests</h2>
                  {joinRequests.length === 0 ? (
                    <p className="text-xs text-slate-500">No join requests.</p>
                  ) : (
                    <ul className="divide-y divide-slate-200 text-xs">
                      {joinRequests.map((req) => (
                        <li key={req.id} className="flex items-center justify-between gap-2 py-2">
                          <div>
                            <p className="font-medium text-slate-900">{req.fullName}</p>
                            <p className="text-slate-500">{req.status}</p>
                          </div>
                          {req.status === 'PENDING' ? (
                            <div className="flex gap-2">
                              <Button
                                type="button"
                                onClick={() => void handleReviewRequest(req.id, 'APPROVE')}
                              >
                                Approve
                              </Button>
                              <Button
                                type="button"
                                variant="danger"
                                onClick={() => void handleReviewRequest(req.id, 'REJECT')}
                              >
                                Reject
                              </Button>
                            </div>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              </div>
            ) : null}
          </>
        ) : null}
      </main>
      <Footer locale={locale} />
    </div>
  );
}
