import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { OrganizationRole, OrganizationType } from '@equb-edir/shared';
import { createApp } from '../app.js';
import { InMemoryAuthRepository } from '../repositories/auth.repository.js';
import { InMemoryOrganizationRepository } from '../repositories/organization.repository.js';
import { AuthService } from '../services/auth.service.js';
import { OrganizationService } from '../services/organization.service.js';

describe('Module 3: Organization Management API', () => {
  function setupTestApp() {
    const authRepo = new InMemoryAuthRepository();
    const orgRepo = new InMemoryOrganizationRepository(authRepo);
    const authService = new AuthService(authRepo);
    const organizationService = new OrganizationService(orgRepo);
    const app = createApp({ authService, organizationService });
    return { app };
  }

  it('creates an organization, assigns creator as ADMIN, and increments rulesVersion on update', async () => {
    const { app } = setupTestApp();

    const adminReg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Kebede Alemu',
      email: 'kebede@example.com',
      password: 'Password123',
    });
    const adminToken = adminReg.body.data.tokens.accessToken;

    const created = await request(app)
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Bole Unity Equb',
        type: OrganizationType.EQUB,
        location: 'Bole, Addis Ababa',
        contributionAmount: 2000,
        contributionFrequency: 'MONTHLY',
        isPublic: true,
      });

    expect(created.status).toBe(201);
    expect(created.body.data.myRole).toBe(OrganizationRole.ADMIN);
    expect(created.body.data.rulesVersion).toBe(1);

    const updated = await request(app)
      .patch(`/api/v1/organizations/${created.body.data.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ rulesSummary: 'Pay by the 5th of every month.' });

    expect(updated.status).toBe(200);
    expect(updated.body.data.rulesVersion).toBe(2);
  });

  it('enforces invitation join, join request review, member privacy, and last-admin protection', async () => {
    const { app } = setupTestApp();

    const adminReg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Admin One',
      email: 'admin1@example.com',
      password: 'Password123',
    });
    const memberReg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Member Two',
      email: 'member2@example.com',
      password: 'Password123',
    });
    const applicantReg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Applicant Three',
      email: 'applicant3@example.com',
      password: 'Password123',
    });

    const adminToken = adminReg.body.data.tokens.accessToken;
    const memberToken = memberReg.body.data.tokens.accessToken;
    const applicantToken = applicantReg.body.data.tokens.accessToken;

    const created = await request(app)
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Kazanchis Edir',
        type: OrganizationType.EDIR,
        isPublic: true,
      });
    const orgId = created.body.data.id;

    // Non-admin cannot create invitations
    const forbiddenInvite = await request(app)
      .post(`/api/v1/organizations/${orgId}/invitations`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({});
    expect(forbiddenInvite.status).toBe(403);

    // Admin creates invitation code
    const inviteRes = await request(app)
      .post(`/api/v1/organizations/${orgId}/invitations`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: OrganizationRole.MEMBER, maxUses: 5 });
    expect(inviteRes.status).toBe(201);
    const code = inviteRes.body.data.code;

    // Member Two joins by code
    const joined = await request(app)
      .post('/api/v1/organizations/join-by-code')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ code });
    expect(joined.status).toBe(200);
    expect(joined.body.data.myRole).toBe(OrganizationRole.MEMBER);

    // Member Two sees member list WITHOUT private email/phone fields
    const memberListView = await request(app)
      .get(`/api/v1/organizations/${orgId}/members`)
      .set('Authorization', `Bearer ${memberToken}`);
    expect(memberListView.status).toBe(200);
    expect(memberListView.body.data).toHaveLength(2);
    expect(memberListView.body.data[0].email).toBeUndefined();

    // Admin sees member list WITH email
    const adminListView = await request(app)
      .get(`/api/v1/organizations/${orgId}/members`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminListView.status).toBe(200);
    expect(adminListView.body.data[0].email).toBeDefined();

    // Last admin cannot leave without assigning another admin
    const soleAdminLeave = await request(app)
      .post(`/api/v1/organizations/${orgId}/leave`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(soleAdminLeave.status).toBe(400);

    // Applicant Three submits join request and Admin approves it
    const joinReq = await request(app)
      .post(`/api/v1/organizations/${orgId}/join-requests`)
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({ message: 'Neighbor on Bole road' });
    expect(joinReq.status).toBe(201);

    const review = await request(app)
      .patch(`/api/v1/organizations/${orgId}/join-requests/${joinReq.body.data.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decision: 'APPROVE' });
    expect(review.status).toBe(200);

    // Member Two leaves organization
    const memberLeave = await request(app)
      .post(`/api/v1/organizations/${orgId}/leave`)
      .set('Authorization', `Bearer ${memberToken}`);
    expect(memberLeave.status).toBe(200);
  });

  it('blocks non-members from viewing private organizations', async () => {
    const { app } = setupTestApp();
    const owner = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Owner',
      email: 'owner@example.com',
      password: 'Password123',
    });
    const outsider = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Outsider',
      email: 'outsider@example.com',
      password: 'Password123',
    });

    const priv = await request(app)
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${owner.body.data.tokens.accessToken}`)
      .send({
        name: 'Private Family Equb',
        type: OrganizationType.EQUB,
        isPublic: false,
      });

    const denied = await request(app)
      .get(`/api/v1/organizations/${priv.body.data.id}`)
      .set('Authorization', `Bearer ${outsider.body.data.tokens.accessToken}`);
    expect(denied.status).toBe(403);
  });
});
