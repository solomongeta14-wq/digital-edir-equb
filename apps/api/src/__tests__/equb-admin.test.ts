import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { MembershipStatus, OrganizationRole, OrganizationType } from '@equb-edir/shared';
import { createApp } from '../app.js';
import { InMemoryAuthRepository } from '../repositories/auth.repository.js';
import { InMemoryEqubAdminRepository } from '../repositories/equb-admin.repository.js';
import { InMemoryMemberRepository } from '../repositories/member.repository.js';
import { InMemoryOrganizationRepository } from '../repositories/organization.repository.js';
import { AuthService } from '../services/auth.service.js';
import { EqubAdminService } from '../services/equb-admin.service.js';
import { MemberService } from '../services/member.service.js';
import { OrganizationService } from '../services/organization.service.js';

describe('Module 5: Equb Administration Acceptance Tests', () => {
  function setupTestApp() {
    const authRepo = new InMemoryAuthRepository();
    const orgRepo = new InMemoryOrganizationRepository(authRepo);
    const memberRepo = new InMemoryMemberRepository(orgRepo, authRepo);
    const equbRepo = new InMemoryEqubAdminRepository(memberRepo, orgRepo);

    const authService = new AuthService(authRepo);
    const organizationService = new OrganizationService(orgRepo);
    const memberService = new MemberService(memberRepo, orgRepo, authRepo);
    const equbAdminService = new EqubAdminService(equbRepo, memberRepo, orgRepo);

    const app = createApp({
      authService,
      organizationService,
      memberService,
      equbAdminService,
    });
    return { app, orgRepo };
  }

  it('runs end-to-end Equb lifecycle: cycle obligations, payment verification, auditable lottery, and payout completion', async () => {
    const { app, orgRepo } = setupTestApp();

    const adminReg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Equb Admin',
      email: 'equbadmin@example.com',
      password: 'Password123',
    });
    const memberReg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Equb Member',
      email: 'equbmember@example.com',
      password: 'Password123',
    });

    const adminToken = adminReg.body.data.tokens.accessToken;
    const memberToken = memberReg.body.data.tokens.accessToken;
    const memberId = memberReg.body.data.user.id;

    // 1. Create Equb and add member
    const orgRes = await request(app)
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Addis Gold Equb',
        type: OrganizationType.EQUB,
        contributionAmount: 2000,
        contributionFrequency: 'MONTHLY',
      });
    const orgId = orgRes.body.data.id;

    await orgRepo.upsertMembership({
      userId: memberId,
      organizationId: orgId,
      role: OrganizationRole.MEMBER,
      status: MembershipStatus.ACTIVE,
    });

    // Regular member is forbidden from Equb Admin endpoints
    const forbiddenOverview = await request(app)
      .get(`/api/v1/equb/${orgId}/overview`)
      .set('Authorization', `Bearer ${memberToken}`);
    expect(forbiddenOverview.status).toBe(403);

    // 2. Create Cycle 1 and generate obligations for both active members
    const cycleRes = await request(app)
      .post(`/api/v1/equb/${orgId}/cycles`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        cycleNumber: 1,
        label: 'Cycle 1 - Dec',
        dueDate: new Date(Date.now() + 86400_000).toISOString(),
        expectedAmountPerMember: 2000,
      });
    expect(cycleRes.status).toBe(201);
    expect(cycleRes.body.data.obligationCount).toBe(2);

    // Duplicate cycle prevented
    const dupCycle = await request(app)
      .post(`/api/v1/equb/${orgId}/cycles`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        cycleNumber: 1,
        label: 'Cycle 1 - Dup',
        dueDate: new Date(Date.now() + 86400_000).toISOString(),
        expectedAmountPerMember: 2000,
      });
    expect(dupCycle.status).toBe(409);

    // 3. Member submits payment and Admin verifies it
    const memberObs = await request(app)
      .get(`/api/v1/member/obligations?organizationId=${orgId}`)
      .set('Authorization', `Bearer ${memberToken}`);
    const memberObId = memberObs.body.data[0].id;

    const payRes = await request(app)
      .post('/api/v1/member/payments')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({
        organizationId: orgId,
        obligationId: memberObId,
        amount: 2000,
        method: 'TELEBIRR',
        reference: 'EQB-TEL-1001',
      });
    expect(payRes.status).toBe(201);
    const paymentId = payRes.body.data.id;

    // Reject without reason fails validation (400)
    const badReject = await request(app)
      .post(`/api/v1/equb/${orgId}/verifications/${paymentId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decision: 'REJECT' });
    expect(badReject.status).toBe(400);

    // Approve payment -> confirmed + receipt available
    const approveRes = await request(app)
      .post(`/api/v1/equb/${orgId}/verifications/${paymentId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decision: 'APPROVE' });
    expect(approveRes.status).toBe(200);

    const receiptRes = await request(app)
      .get(`/api/v1/member/payments/${paymentId}/receipt`)
      .set('Authorization', `Bearer ${memberToken}`);
    expect(receiptRes.status).toBe(200);
    expect(receiptRes.body.data.receiptNumber).toBeDefined();

    // 4. Conduct auditable lottery draw
    const drawRes = await request(app)
      .post(`/api/v1/equb/${orgId}/lottery/draw`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        cycleNumber: 1,
        scheduledDate: new Date(Date.now() + 86400_000).toISOString(),
        payoutAmount: 4000,
        witnesses: ['Witness One'],
      });
    expect(drawRes.status).toBe(201);
    expect(drawRes.body.data.draw.algorithmVersion).toBe('crypto-uniform-v1');
    expect(drawRes.body.data.draw.eligibleUserIds).toHaveLength(2);
    const payoutId = drawRes.body.data.payout.id;

    // Duplicate draw for Cycle 1 prevented
    const dupDraw = await request(app)
      .post(`/api/v1/equb/${orgId}/lottery/draw`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        cycleNumber: 1,
        scheduledDate: new Date(Date.now() + 86400_000).toISOString(),
        payoutAmount: 4000,
      });
    expect(dupDraw.status).toBe(409);

    // 5. Complete payout and prevent duplicate payout completion
    const completeRes = await request(app)
      .post(`/api/v1/equb/${orgId}/payouts/${payoutId}/complete`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ method: 'BANK_TRANSFER', transactionReference: 'CBE-OUT-101' });
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.isReceived).toBe(true);

    const dupComplete = await request(app)
      .post(`/api/v1/equb/${orgId}/payouts/${payoutId}/complete`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ method: 'BANK_TRANSFER', transactionReference: 'CBE-OUT-102' });
    expect(dupComplete.status).toBe(409);

    // 6. Overview reflects confirmed collection & completed payout
    const overviewRes = await request(app)
      .get(`/api/v1/equb/${orgId}/overview`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.data.confirmedCollection).toBe(2000);
    expect(overviewRes.body.data.remainingPayoutsCount).toBe(0);
  });
});
