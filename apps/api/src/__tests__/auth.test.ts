import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { SystemRole } from '@equb-edir/shared';
import { createApp } from '../app.js';
import { InMemoryAuthRepository } from '../repositories/auth.repository.js';
import { AuthService } from '../services/auth.service.js';
import { hashPassword } from '../utils/password.js';

describe('Module 2: Authentication & User Management API', () => {
  function setupTestApp() {
    const repo = new InMemoryAuthRepository();
    const authService = new AuthService(repo);
    const app = createApp({ authService });
    return { app, repo, authService };
  }

  it('registers, logs in, fetches /auth/me, and rejects duplicate email', async () => {
    const { app } = setupTestApp();

    const reg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Tigist Haile',
      email: 'tigist@example.com',
      phone: '+251911223344',
      password: 'Password123',
      preferredLocale: 'en',
    });

    expect(reg.status).toBe(201);
    expect(reg.body.success).toBe(true);
    expect(reg.body.data.user.email).toBe('tigist@example.com');
    expect(reg.body.data.user.passwordHash).toBeUndefined();
    expect(reg.body.data.tokens.accessToken).toBeDefined();

    const dup = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Duplicate User',
      email: 'tigist@example.com',
      password: 'Password123',
    });
    expect(dup.status).toBe(409);

    const loginPhone = await request(app).post('/api/v1/auth/login').send({
      identifier: '+251911223344',
      password: 'Password123',
    });
    expect(loginPhone.status).toBe(200);

    const meUnauth = await request(app).get('/api/v1/auth/me');
    expect(meUnauth.status).toBe(401);

    const meAuth = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${loginPhone.body.data.tokens.accessToken}`);
    expect(meAuth.status).toBe(200);
    expect(meAuth.body.data.fullName).toBe('Tigist Haile');
  });

  it('rotates refresh tokens and revokes sessions on token reuse', async () => {
    const { app } = setupTestApp();
    const reg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Dawit Bekele',
      email: 'dawit@example.com',
      password: 'Password123',
    });

    const firstRefresh = reg.body.data.tokens.refreshToken;
    const rotated = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: firstRefresh });
    expect(rotated.status).toBe(200);
    expect(rotated.body.data.tokens.refreshToken).not.toBe(firstRefresh);

    // Reusing old refresh token triggers reuse detection
    const reuse = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: firstRefresh });
    expect(reuse.status).toBe(401);

    // Even the rotated token is now revoked
    const afterReuse = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: rotated.body.data.tokens.refreshToken });
    expect(afterReuse.status).toBe(401);
  });

  it('supports profile update, password change, password reset, and session ownership', async () => {
    const { app } = setupTestApp();

    const userA = await request(app).post('/api/v1/auth/register').send({
      fullName: 'User A',
      email: 'usera@example.com',
      password: 'Password123',
    });
    const userB = await request(app).post('/api/v1/auth/register').send({
      fullName: 'User B',
      email: 'userb@example.com',
      password: 'Password123',
    });

    const tokenA = userA.body.data.tokens.accessToken;
    const tokenB = userB.body.data.tokens.accessToken;

    const updated = await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ fullName: 'User A Updated', address: 'Bole, Addis Ababa', preferredLocale: 'am' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.preferredLocale).toBe('am');

    const sessionsA = await request(app)
      .get('/api/v1/users/me/sessions')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(sessionsA.status).toBe(200);
    expect(sessionsA.body.data).toHaveLength(1);

    // User B cannot revoke User A's session
    const forbiddenRevoke = await request(app)
      .delete(`/api/v1/users/me/sessions/${sessionsA.body.data[0].id}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(forbiddenRevoke.status).toBe(403);

    // Change password
    const chg = await request(app)
      .post('/api/v1/users/me/change-password')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ currentPassword: 'Password123', newPassword: 'NewPassword456' });
    expect(chg.status).toBe(200);

    // Forgot & reset password
    const forgot = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ identifier: 'usera@example.com' });
    expect(forgot.status).toBe(200);
    expect(forgot.body.data.devResetToken).toBeDefined();

    const reset = await request(app).post('/api/v1/auth/reset-password').send({
      token: forgot.body.data.devResetToken,
      newPassword: 'ResetPassword789',
    });
    expect(reset.status).toBe(200);

    const loginReset = await request(app).post('/api/v1/auth/login').send({
      identifier: 'usera@example.com',
      password: 'ResetPassword789',
    });
    expect(loginReset.status).toBe(200);
  });

  it('enforces SUPER_ADMIN RBAC on /users endpoints and blocks deactivated users', async () => {
    const { app, repo } = setupTestApp();

    const adminRecord = await repo.createUser({
      email: 'super@example.com',
      fullName: 'Super Admin',
      passwordHash: await hashPassword('AdminPass123'),
      preferredLocale: 'en',
      systemRole: SystemRole.SUPER_ADMIN,
    });

    const memberReg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Regular Member',
      email: 'member@example.com',
      password: 'Password123',
    });
    const memberToken = memberReg.body.data.tokens.accessToken;
    const memberId = memberReg.body.data.user.id;

    // Regular member forbidden from listing users
    const memberList = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${memberToken}`);
    expect(memberList.status).toBe(403);

    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      identifier: 'super@example.com',
      password: 'AdminPass123',
    });
    const adminToken = adminLogin.body.data.tokens.accessToken;

    const adminList = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminList.status).toBe(200);
    expect(adminList.body.data.length).toBe(2);

    // Prevent self-deactivation
    const selfDeactivate = await request(app)
      .patch(`/api/v1/users/${adminRecord.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(selfDeactivate.status).toBe(400);

    // Deactivate regular member
    const deactivate = await request(app)
      .patch(`/api/v1/users/${memberId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(deactivate.status).toBe(200);
    expect(deactivate.body.data.isActive).toBe(false);

    // Deactivated member cannot log in
    const blockedLogin = await request(app).post('/api/v1/auth/login').send({
      identifier: 'member@example.com',
      password: 'Password123',
    });
    expect(blockedLogin.status).toBe(403);
  });
});
