import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { MembershipStatus, OrganizationRole, OrganizationType, SystemRole } from '@equb-edir/shared';
import { createApp } from '../app.js';
import { InMemoryAuthRepository } from '../repositories/auth.repository.js';
import { InMemoryEdirAdminRepository } from '../repositories/edir-admin.repository.js';
import { InMemoryEqubAdminRepository } from '../repositories/equb-admin.repository.js';
import { InMemoryFinanceRepository } from '../repositories/finance.repository.js';
import { InMemoryMemberRepository } from '../repositories/member.repository.js';
import { InMemoryOrganizationRepository } from '../repositories/organization.repository.js';
import { InMemoryPlatformRepository } from '../repositories/platform.repository.js';
import { AuthService } from '../services/auth.service.js';
import { CommunicationService } from '../services/communication.service.js';
import { EdirAdminService } from '../services/edir-admin.service.js';
import { EqubAdminService } from '../services/equb-admin.service.js';
import { FinanceService } from '../services/finance.service.js';
import { MemberService } from '../services/member.service.js';
import { OrganizationService } from '../services/organization.service.js';
import { PaymentIntegrationService, signWebhookPayload } from '../services/payment-integration.service.js';
import { ReportsService } from '../services/reports.service.js';
import { SuperAdminService } from '../services/super-admin.service.js';
import { hashPassword } from '../utils/password.js';

describe('Modules 6-11: Edir, Finance, Communication, Webhooks, Reports & Super Admin', () => {
  function setupTestApp() {
    const authRepo = new InMemoryAuthRepository();
    const orgRepo = new InMemoryOrganizationRepository(authRepo);
    const memberRepo = new InMemoryMemberRepository(orgRepo, authRepo);
    const equbRepo = new InMemoryEqubAdminRepository(memberRepo, orgRepo);
    const edirRepo = new InMemoryEdirAdminRepository(memberRepo, authRepo);
    const financeRepo = new InMemoryFinanceRepository(memberRepo, authRepo);
    const platformRepo = new InMemoryPlatformRepository(authRepo);

    const app = createApp({
      authService: new AuthService(authRepo),
      organizationService: new OrganizationService(orgRepo),
      memberService: new MemberService(memberRepo, orgRepo, authRepo),
      equbAdminService: new EqubAdminService(equbRepo, memberRepo, orgRepo),
      edirAdminService: new EdirAdminService(edirRepo, memberRepo, orgRepo),
      financeService: new FinanceService(financeRepo, orgRepo, authRepo),
      communicationService: new CommunicationService(platformRepo, orgRepo, authRepo),
      paymentIntegrationService: new PaymentIntegrationService(platformRepo, orgRepo, memberRepo),
      reportsService: new ReportsService(orgRepo, equbRepo, financeRepo),
      superAdminService: new SuperAdminService(platformRepo, orgRepo, authRepo),
    });
    return { app, authRepo, orgRepo };
  }

  it('covers Module 6 (Edir Admin) & Module 8 (Communication) with anti-double-distribution and audience filtering', async () => {
    const { app, orgRepo } = setupTestApp();

    const adminReg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Edir Chair',
      email: 'edirchair@example.com',
      password: 'Password123',
    });
    const memberReg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Edir Member',
      email: 'edirmember@example.com',
      password: 'Password123',
    });
    const adminToken = adminReg.body.data.tokens.accessToken;
    const memberToken = memberReg.body.data.tokens.accessToken;

    const edirRes = await request(app)
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Merkato Edir', type: OrganizationType.EDIR });
    const edirId = edirRes.body.data.id;

    await orgRepo.upsertMembership({
      userId: memberReg.body.data.user.id,
      organizationId: edirId,
      role: OrganizationRole.MEMBER,
      status: MembershipStatus.ACTIVE,
    });

    // Register household & create event
    const hh = await request(app)
      .post(`/api/v1/edir/${edirId}/households`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ headUserId: memberReg.body.data.user.id, householdName: 'Bekele Family', memberCount: 5 });
    expect(hh.status).toBe(201);

    // Member submits support request, Admin approves & distributes once (double distribution blocked)
    const reqRes = await request(app)
      .post(`/api/v1/member/edir/${edirId}/support-requests`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ category: 'FUNERAL', description: 'Bereavement support request for family.' });
    const reqId = reqRes.body.data.id;

    await request(app)
      .patch(`/api/v1/edir/${edirId}/support-requests/${reqId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'APPROVED' });

    const dist1 = await request(app)
      .post(`/api/v1/edir/${edirId}/support-requests/${reqId}/distribute`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ amount: 3000, reference: 'EDIR-ASSIST-1' });
    expect(dist1.status).toBe(200);

    const dist2 = await request(app)
      .post(`/api/v1/edir/${edirId}/support-requests/${reqId}/distribute`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ amount: 3000, reference: 'EDIR-ASSIST-2' });
    expect(dist2.status).toBe(409);

    // Module 8: Leadership-only announcement hidden from regular members
    await request(app)
      .post(`/api/v1/communication/${edirId}/announcements`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Public Notice', body: 'Sunday meeting', audience: 'ALL_MEMBERS' });
    await request(app)
      .post(`/api/v1/communication/${edirId}/announcements`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Committee Only', body: 'Budget draft', audience: 'LEADERSHIP_ONLY' });

    const memberNotices = await request(app)
      .get(`/api/v1/communication/${edirId}/announcements`)
      .set('Authorization', `Bearer ${memberToken}`);
    expect(memberNotices.status).toBe(200);
    expect(memberNotices.body.data).toHaveLength(1);
    expect(memberNotices.body.data[0].title).toBe('Public Notice');
  });

  it('covers Module 7 (Immutable Ledger & Reversals) & Module 10 (Reports & CSV Export)', async () => {
    const { app } = setupTestApp();
    const adminReg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Treasurer Admin',
      email: 'treasurer@example.com',
      password: 'Password123',
    });
    const token = adminReg.body.data.tokens.accessToken;

    const orgRes = await request(app)
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Finance Equb', type: OrganizationType.EQUB });
    const orgId = orgRes.body.data.id;

    // Post Income & Expense
    const inc = await request(app)
      .post(`/api/v1/finance/${orgId}/entries`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        transactionType: 'INCOME',
        category: 'DUES',
        amount: 5000,
        reference: 'INC-01',
        idempotencyKey: 'idem-inc-01',
        description: 'Cycle 1 dues',
      });
    expect(inc.status).toBe(201);

    // Duplicate idempotencyKey blocked
    const dupInc = await request(app)
      .post(`/api/v1/finance/${orgId}/entries`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        transactionType: 'INCOME',
        category: 'DUES',
        amount: 5000,
        reference: 'INC-01',
        idempotencyKey: 'idem-inc-01',
        description: 'Retry',
      });
    expect(dupInc.status).toBe(409);

    const exp = await request(app)
      .post(`/api/v1/finance/${orgId}/entries`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        transactionType: 'EXPENSE',
        category: 'HALL_RENT',
        amount: 1000,
        reference: 'EXP-01',
        idempotencyKey: 'idem-exp-01',
        description: 'Meeting hall',
      });
    expect(exp.status).toBe(201);

    // Reverse the expense
    const rev = await request(app)
      .post(`/api/v1/finance/${orgId}/entries/${exp.body.data.id}/reverse`)
      .set('Authorization', `Bearer ${token}`)
      .send({ reason: 'Paid by sponsor instead', idempotencyKey: 'idem-rev-01' });
    expect(rev.status).toBe(201);

    // Net balance should be 5000 after expense reversal
    const recon = await request(app)
      .get(`/api/v1/finance/${orgId}/reconciliation`)
      .set('Authorization', `Bearer ${token}`);
    expect(recon.status).toBe(200);
    expect(recon.body.data.netBalance).toBe(5000);

    // Module 10: Report summary & CSV export
    const summary = await request(app)
      .get(`/api/v1/reports/${orgId}/summary`)
      .set('Authorization', `Bearer ${token}`);
    expect(summary.status).toBe(200);
    expect(summary.body.data.netBalance).toBe(5000);

    const csv = await request(app)
      .get(`/api/v1/reports/${orgId}/export.csv`)
      .set('Authorization', `Bearer ${token}`);
    expect(csv.status).toBe(200);
    expect(csv.text).toContain('id,effectiveDate,transactionType');
    expect(csv.text).toContain('INC-01');
  });

  it('covers Module 9 (HMAC Webhook & Replay Protection) & Module 11 (Super Admin Governance)', async () => {
    const { app, authRepo } = setupTestApp();

    await authRepo.createUser({
      email: 'platformadmin@example.com',
      fullName: 'Platform Admin',
      passwordHash: await hashPassword('AdminPass123'),
      preferredLocale: 'en',
      systemRole: SystemRole.SUPER_ADMIN,
    });

    const userReg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Org Owner',
      email: 'orgowner@example.com',
      password: 'Password123',
    });
    const userToken = userReg.body.data.tokens.accessToken;

    const orgRes = await request(app)
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'Verified Equb', type: OrganizationType.EQUB });
    const orgId = orgRes.body.data.id;

    // Module 9: Create Payment Intent & verify HMAC webhook
    const intent = await request(app)
      .post('/api/v1/payments/intents')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ organizationId: orgId, provider: 'TELEBIRR', amount: 1200 });
    expect(intent.status).toBe(201);
    const ref = intent.body.data.providerReference;

    const webhookBody = {
      providerReference: ref,
      status: 'CONFIRMED',
      amount: 1200,
      eventId: 'evt-telebirr-001',
    };

    const badSig = await request(app)
      .post('/api/v1/payments/webhooks/telebirr')
      .set('X-Webhook-Signature', 'invalid-sig')
      .send(webhookBody);
    expect(badSig.status).toBe(401);

    const validSig = signWebhookPayload(JSON.stringify(webhookBody));
    const okWebhook = await request(app)
      .post('/api/v1/payments/webhooks/telebirr')
      .set('X-Webhook-Signature', validSig)
      .send(webhookBody);
    expect(okWebhook.status).toBe(200);
    expect(okWebhook.body.data.status).toBe('CONFIRMED');

    // Replay blocked
    const replay = await request(app)
      .post('/api/v1/payments/webhooks/telebirr')
      .set('X-Webhook-Signature', validSig)
      .send(webhookBody);
    expect(replay.status).toBe(409);

    // Module 11: Org verification & Super Admin review
    const verReq = await request(app)
      .post(`/api/v1/admin/organizations/${orgId}/verify`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ evidenceRef: 'REG-CERT-2026' });
    expect(verReq.status).toBe(201);

    // Regular user cannot review verification
    const forbiddenReview = await request(app)
      .patch(`/api/v1/admin/verifications/${verReq.body.data.id}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ status: 'APPROVED', reviewReason: 'Self-approve attempt' });
    expect(forbiddenReview.status).toBe(403);

    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      identifier: 'platformadmin@example.com',
      password: 'AdminPass123',
    });
    const adminToken = adminLogin.body.data.tokens.accessToken;

    const approved = await request(app)
      .patch(`/api/v1/admin/verifications/${verReq.body.data.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'APPROVED', reviewReason: 'Valid registration certificate' });
    expect(approved.status).toBe(200);
    expect(approved.body.data.status).toBe('APPROVED');
  });
});
