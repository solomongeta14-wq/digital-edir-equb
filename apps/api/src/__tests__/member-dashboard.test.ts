import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { MembershipStatus, OrganizationRole, OrganizationType } from '@equb-edir/shared';
import { createApp } from '../app.js';
import { InMemoryAuthRepository } from '../repositories/auth.repository.js';
import { InMemoryMemberRepository } from '../repositories/member.repository.js';
import { InMemoryOrganizationRepository } from '../repositories/organization.repository.js';
import { AuthService } from '../services/auth.service.js';
import { MemberService } from '../services/member.service.js';
import { OrganizationService } from '../services/organization.service.js';

describe('Module 4: Member Dashboard Acceptance Tests', () => {
  function setupTestApp() {
    const authRepo = new InMemoryAuthRepository();
    const orgRepo = new InMemoryOrganizationRepository(authRepo);
    const memberRepo = new InMemoryMemberRepository(orgRepo, authRepo);

    const authService = new AuthService(authRepo);
    const organizationService = new OrganizationService(orgRepo);
    const memberService = new MemberService(memberRepo, orgRepo, authRepo);

    const app = createApp({ authService, organizationService, memberService });
    return { app, orgRepo, memberRepo };
  }

  it('shows only active/pending memberships, tracks obligations, and handles duplicate payment refs', async () => {
    const { app, orgRepo, memberRepo } = setupTestApp();

    const memberReg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Selamawit Tadesse',
      email: 'selam@example.com',
      password: 'Password123',
    });
    const token = memberReg.body.data.tokens.accessToken;
    const userId = memberReg.body.data.user.id;

    // Create 2 orgs: 1 active, 1 left (should not appear on dashboard home)
    const equbRes = await request(app)
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Selam Equb', type: OrganizationType.EQUB, contributionAmount: 1500 });
    const equbId = equbRes.body.data.id;

    const leftOrg = await orgRepo.createOrganizationWithAdmin({
      name: 'Old Edir',
      slug: 'old-edir',
      type: OrganizationType.EDIR,
      description: null,
      location: null,
      contactEmail: null,
      contactPhone: null,
      currency: 'ETB',
      isPublic: true,
      contributionAmount: 200,
      contributionFrequency: 'MONTHLY',
      rulesSummary: null,
      allowSelfLeave: true,
      creatorUserId: userId,
    });
    await orgRepo.updateMembership(leftOrg.membership.id, { status: MembershipStatus.LEFT });

    // Seed an obligation for Selam
    const obligationId = randomUUID();
    memberRepo.obligations.set(obligationId, {
      id: obligationId,
      organizationId: equbId,
      organizationName: 'Selam Equb',
      userId,
      cycleLabel: 'Cycle 1 - Dec',
      amount: 1500,
      currency: 'ETB',
      dueDate: new Date(Date.now() + 86400_000),
      status: 'PENDING',
      notes: null,
    });

    const dash = await request(app)
      .get('/api/v1/member/dashboard')
      .set('Authorization', `Bearer ${token}`);
    expect(dash.status).toBe(200);
    expect(dash.body.data.organizations).toHaveLength(1);
    expect(dash.body.data.organizations[0].name).toBe('Selam Equb');
    expect(dash.body.data.outstandingByOrg[0].totalAmount).toBe(1500);

    // Submit payment evidence
    const pay1 = await request(app)
      .post('/api/v1/member/payments')
      .set('Authorization', `Bearer ${token}`)
      .send({
        organizationId: equbId,
        obligationId,
        amount: 1500,
        method: 'TELEBIRR',
        reference: 'TEL-001122',
      });
    expect(pay1.status).toBe(201);
    expect(pay1.body.data.status).toBe('SUBMITTED');

    // Duplicate reference warns with 409 CONFLICT
    const dupPay = await request(app)
      .post('/api/v1/member/payments')
      .set('Authorization', `Bearer ${token}`)
      .send({
        organizationId: equbId,
        amount: 1500,
        method: 'TELEBIRR',
        reference: 'TEL-001122',
      });
    expect(dupPay.status).toBe(409);

    // Unconfirmed payment cannot open receipt
    const unconfirmedReceipt = await request(app)
      .get(`/api/v1/member/payments/${pay1.body.data.id}/receipt`)
      .set('Authorization', `Bearer ${token}`);
    expect(unconfirmedReceipt.status).toBe(400);
  });

  it('allows receipts only for confirmed payments and blocks cross-member access', async () => {
    const { app, memberRepo } = setupTestApp();

    const userA = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Member A',
      email: 'ma@example.com',
      password: 'Password123',
    });
    const userB = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Member B',
      email: 'mb@example.com',
      password: 'Password123',
    });

    const tokenA = userA.body.data.tokens.accessToken;
    const tokenB = userB.body.data.tokens.accessToken;
    const userAId = userA.body.data.user.id;

    const orgRes = await request(app)
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'Confirmed Equb', type: OrganizationType.EQUB });
    const orgId = orgRes.body.data.id;

    // Seed a confirmed payment & verified obligation for Member A
    const verifiedObId = randomUUID();
    memberRepo.obligations.set(verifiedObId, {
      id: verifiedObId,
      organizationId: orgId,
      organizationName: 'Confirmed Equb',
      userId: userAId,
      cycleLabel: 'Cycle 1',
      amount: 1000,
      currency: 'ETB',
      dueDate: new Date(),
      status: 'CONFIRMED',
      notes: null,
    });

    const confirmedPayId = randomUUID();
    memberRepo.payments.set(confirmedPayId, {
      id: confirmedPayId,
      organizationId: orgId,
      organizationName: 'Confirmed Equb',
      userId: userAId,
      obligationId: verifiedObId,
      category: 'CONTRIBUTION',
      amount: 1000,
      currency: 'ETB',
      method: 'CBE_BIRR',
      reference: 'CBE-9988',
      evidenceUrl: null,
      status: 'CONFIRMED',
      rejectionReason: null,
      receiptNumber: 'RCP-2026-0001',
      paidAt: new Date(),
      verifiedAt: new Date(),
    });

    // Member A opens receipt
    const receiptA = await request(app)
      .get(`/api/v1/member/payments/${confirmedPayId}/receipt`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(receiptA.status).toBe(200);
    expect(receiptA.body.data.receiptNumber).toBe('RCP-2026-0001');

    // Member B cannot open Member A's receipt
    const receiptB = await request(app)
      .get(`/api/v1/member/payments/${confirmedPayId}/receipt`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(receiptB.status).toBe(403);

    // Member A cannot alter a verified/confirmed obligation
    const alterVerified = await request(app)
      .post('/api/v1/member/payments')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        organizationId: orgId,
        obligationId: verifiedObId,
        amount: 500,
        method: 'CASH',
        reference: 'NEW-REF',
      });
    expect(alterVerified.status).toBe(400);
  });

  it('supports Edir RSVP, private support requests, and notification center', async () => {
    const { app, orgRepo, memberRepo } = setupTestApp();

    const user1 = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Edir Member 1',
      email: 'em1@example.com',
      password: 'Password123',
    });
    const user2 = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Edir Member 2',
      email: 'em2@example.com',
      password: 'Password123',
    });
    const token1 = user1.body.data.tokens.accessToken;
    const token2 = user2.body.data.tokens.accessToken;

    const edirRes = await request(app)
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${token1}`)
      .send({ name: 'Bole Edir', type: OrganizationType.EDIR });
    const edirId = edirRes.body.data.id;

    await orgRepo.upsertMembership({
      userId: user2.body.data.user.id,
      organizationId: edirId,
      role: OrganizationRole.MEMBER,
      status: MembershipStatus.ACTIVE,
    });

    const eventId = randomUUID();
    memberRepo.events.set(eventId, {
      id: eventId,
      organizationId: edirId,
      organizationName: 'Bole Edir',
      title: 'Monthly Community Meeting',
      eventType: 'MEETING',
      description: 'Quarterly review',
      eventDate: new Date(Date.now() + 86400_000),
      location: 'Community Hall',
      allowRsvp: true,
      isMemberVisible: true,
    });

    const rsvp = await request(app)
      .post(`/api/v1/member/edir/events/${eventId}/rsvp`)
      .set('Authorization', `Bearer ${token1}`)
      .send({ status: 'VOLUNTEER' });
    expect(rsvp.status).toBe(200);

    // Member 1 submits a private support request
    const req1 = await request(app)
      .post(`/api/v1/member/edir/${edirId}/support-requests`)
      .set('Authorization', `Bearer ${token1}`)
      .send({ category: 'MEDICAL', description: 'Hospital support request for family.' });
    expect(req1.status).toBe(201);

    // Member 2 views Edir Member Area and does NOT see Member 1's private support request
    const edir2 = await request(app)
      .get(`/api/v1/member/edir/${edirId}`)
      .set('Authorization', `Bearer ${token2}`);
    expect(edir2.status).toBe(200);
    expect(edir2.body.data.events).toHaveLength(1);
    expect(edir2.body.data.mySupportRequests).toHaveLength(0);
  });
});
