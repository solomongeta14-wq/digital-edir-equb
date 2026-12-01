import { randomUUID } from 'node:crypto';
import {
  ERROR_CODES,
  type AdminUpdateUserStatusInput,
  type AuthResult,
  type AuthSessionInfo,
  type AuthUser,
  type ListUsersQuery,
  type LoginInput,
  type PaginationMeta,
  type RegisterInput,
  type UpdateProfileInput,
} from '@equb-edir/shared';
import { env } from '../config/env.js';
import {
  type IAuthRepository,
  PrismaAuthRepository,
  toAuthUser,
} from '../repositories/auth.repository.js';
import { AppError } from '../utils/errors.js';
import {
  generateRandomToken,
  hashOpaqueToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/jwt.js';
import { hashPassword, verifyPassword } from '../utils/password.js';

export interface RequestContext {
  userAgent: string | null;
  ipAddress: string | null;
}

export class AuthService {
  constructor(private readonly repo: IAuthRepository = new PrismaAuthRepository()) {}

  private refreshExpiryDate(): Date {
    return new Date(Date.now() + env.JWT_REFRESH_EXPIRES_IN_DAYS * 24 * 60 * 60 * 1000);
  }

  private async issueSessionTokens(
    user: { id: string; systemRole: AuthUser['systemRole'] },
    context: RequestContext,
  ): Promise<AuthResult['tokens']> {
    const sessionId = randomUUID();
    const accessToken = signAccessToken({
      sub: user.id,
      systemRole: user.systemRole,
      sessionId,
    });
    const refreshToken = signRefreshToken({
      sub: user.id,
      sessionId,
    });

    await this.repo.createSession({
      id: sessionId,
      userId: user.id,
      tokenHash: hashOpaqueToken(refreshToken),
      userAgent: context.userAgent,
      ipAddress: context.ipAddress,
      expiresAt: this.refreshExpiryDate(),
    });

    return {
      accessToken,
      refreshToken,
      expiresInSeconds: env.JWT_ACCESS_EXPIRES_IN_SECONDS,
    };
  }

  async register(input: RegisterInput, context: RequestContext): Promise<AuthResult> {
    if (input.email) {
      const existingEmail = await this.repo.findUserByIdentifier(input.email);
      if (existingEmail) {
        throw new AppError(ERROR_CODES.CONFLICT, 'An account with this email already exists');
      }
    }

    if (input.phone) {
      const existingPhone = await this.repo.findUserByIdentifier(input.phone);
      if (existingPhone) {
        throw new AppError(
          ERROR_CODES.CONFLICT,
          'An account with this phone number already exists',
        );
      }
    }

    const passwordHash = await hashPassword(input.password);
    const created = await this.repo.createUser({
      email: input.email ?? null,
      phone: input.phone ?? null,
      fullName: input.fullName,
      passwordHash,
      preferredLocale: input.preferredLocale,
    });

    const tokens = await this.issueSessionTokens(created, context);
    await this.repo.recordAuditLog({
      actorId: created.id,
      action: 'USER_REGISTERED',
      entityType: 'User',
      entityId: created.id,
    });

    return { user: toAuthUser(created), tokens };
  }

  async login(input: LoginInput, context: RequestContext): Promise<AuthResult> {
    const user = await this.repo.findUserByIdentifier(input.identifier);
    if (!user) {
      throw AppError.unauthorized('Invalid credentials');
    }

    const valid = await verifyPassword(input.password, user.passwordHash);
    if (!valid) {
      throw AppError.unauthorized('Invalid credentials');
    }

    if (!user.isActive) {
      throw AppError.forbidden('Account is deactivated. Contact support.');
    }

    const updated = await this.repo.updateUser(user.id, { lastLoginAt: new Date() });
    const tokens = await this.issueSessionTokens(updated, context);

    await this.repo.recordAuditLog({
      actorId: updated.id,
      action: 'USER_LOGGED_IN',
      entityType: 'User',
      entityId: updated.id,
    });

    return { user: toAuthUser(updated), tokens };
  }

  async refresh(refreshToken: string): Promise<AuthResult['tokens']> {
    let payload: ReturnType<typeof verifyRefreshToken>;
    try {
      payload = verifyRefreshToken(refreshToken);
    } catch {
      throw AppError.unauthorized('Invalid or expired refresh token');
    }

    const session = await this.repo.findSessionById(payload.sessionId);
    const presentedHash = hashOpaqueToken(refreshToken);

    if (!session || session.revokedAt || session.expiresAt <= new Date()) {
      if (session) {
        await this.repo.revokeAllUserSessions(session.userId);
      }
      throw AppError.unauthorized('Session is revoked or expired');
    }

    if (session.tokenHash !== presentedHash) {
      await this.repo.revokeAllUserSessions(session.userId);
      throw AppError.unauthorized('Refresh token reuse detected. All sessions revoked.');
    }

    const user = await this.repo.findUserById(payload.sub);
    if (!user || !user.isActive) {
      await this.repo.revokeSession(session.id);
      throw AppError.forbidden('Account is inactive or unavailable');
    }

    const newAccessToken = signAccessToken({
      sub: user.id,
      systemRole: user.systemRole,
      sessionId: session.id,
    });
    const newRefreshToken = signRefreshToken({
      sub: user.id,
      sessionId: session.id,
    });

    await this.repo.updateSessionTokenHash(
      session.id,
      hashOpaqueToken(newRefreshToken),
      this.refreshExpiryDate(),
    );

    return {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
      expiresInSeconds: env.JWT_ACCESS_EXPIRES_IN_SECONDS,
    };
  }

  async logout(refreshToken: string): Promise<void> {
    try {
      const payload = verifyRefreshToken(refreshToken);
      const session = await this.repo.findSessionById(payload.sessionId);
      if (session && !session.revokedAt) {
        await this.repo.revokeSession(session.id);
      }
    } catch {
      // Logout is idempotent
    }
  }

  async requestPasswordReset(
    identifier: string,
  ): Promise<{ message: string; devResetToken?: string }> {
    const user = await this.repo.findUserByIdentifier(identifier);
    if (!user || !user.isActive) {
      return {
        message: 'If an account matches that identifier, a password reset link has been issued.',
      };
    }

    const rawToken = generateRandomToken(24);
    await this.repo.createResetToken({
      userId: user.id,
      tokenHash: hashOpaqueToken(rawToken),
      expiresAt: new Date(Date.now() + 30 * 60 * 1000),
    });

    await this.repo.recordAuditLog({
      actorId: user.id,
      action: 'PASSWORD_RESET_REQUESTED',
      entityType: 'User',
      entityId: user.id,
    });

    return {
      message: 'If an account matches that identifier, a password reset link has been issued.',
      ...(env.NODE_ENV !== 'production' ? { devResetToken: rawToken } : {}),
    };
  }

  async resetPassword(token: string, newPassword: string): Promise<void> {
    const resetRecord = await this.repo.findValidResetToken(hashOpaqueToken(token));
    if (!resetRecord) {
      throw AppError.validation('Invalid or expired password reset token');
    }

    const passwordHash = await hashPassword(newPassword);
    await this.repo.updateUser(resetRecord.userId, { passwordHash });
    await this.repo.markResetTokenUsed(resetRecord.id);
    await this.repo.revokeAllUserSessions(resetRecord.userId);

    await this.repo.recordAuditLog({
      actorId: resetRecord.userId,
      action: 'PASSWORD_RESET_COMPLETED',
      entityType: 'User',
      entityId: resetRecord.userId,
    });
  }

  async getProfile(userId: string): Promise<AuthUser> {
    const user = await this.repo.findUserById(userId);
    if (!user) {
      throw AppError.notFound('User not found');
    }
    return toAuthUser(user);
  }

  async updateProfile(userId: string, input: UpdateProfileInput): Promise<AuthUser> {
    const existing = await this.repo.findUserById(userId);
    if (!existing) {
      throw AppError.notFound('User not found');
    }

    if (input.email && input.email !== existing.email) {
      const conflict = await this.repo.findUserByIdentifier(input.email);
      if (conflict && conflict.id !== userId) {
        throw new AppError(ERROR_CODES.CONFLICT, 'Email is already in use');
      }
    }

    if (input.phone && input.phone !== existing.phone) {
      const conflict = await this.repo.findUserByIdentifier(input.phone);
      if (conflict && conflict.id !== userId) {
        throw new AppError(ERROR_CODES.CONFLICT, 'Phone number is already in use');
      }
    }

    const updated = await this.repo.updateUser(userId, input);
    await this.repo.recordAuditLog({
      actorId: userId,
      action: 'PROFILE_UPDATED',
      entityType: 'User',
      entityId: userId,
    });
    return toAuthUser(updated);
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    const user = await this.repo.findUserById(userId);
    if (!user) {
      throw AppError.notFound('User not found');
    }

    const valid = await verifyPassword(currentPassword, user.passwordHash);
    if (!valid) {
      throw AppError.unauthorized('Current password is incorrect');
    }

    const passwordHash = await hashPassword(newPassword);
    await this.repo.updateUser(userId, { passwordHash });

    await this.repo.recordAuditLog({
      actorId: userId,
      action: 'PASSWORD_CHANGED',
      entityType: 'User',
      entityId: userId,
    });
  }

  async listSessions(userId: string, currentSessionId?: string): Promise<AuthSessionInfo[]> {
    const sessions = await this.repo.listActiveSessionsByUser(userId);
    return sessions.map((s) => ({
      id: s.id,
      userAgent: s.userAgent,
      ipAddress: s.ipAddress,
      createdAt: s.createdAt.toISOString(),
      expiresAt: s.expiresAt.toISOString(),
      isCurrent: s.id === currentSessionId,
    }));
  }

  async revokeSession(userId: string, sessionId: string): Promise<void> {
    const session = await this.repo.findSessionById(sessionId);
    if (!session) {
      throw AppError.notFound('Session not found');
    }
    if (session.userId !== userId) {
      throw AppError.forbidden('You cannot revoke another user session');
    }
    await this.repo.revokeSession(sessionId);
  }

  async listUsers(query: ListUsersQuery): Promise<{ items: AuthUser[]; meta: PaginationMeta }> {
    const { items, total } = await this.repo.listUsers(query);
    return {
      items: items.map(toAuthUser),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async adminUpdateUserStatus(
    actorId: string,
    targetUserId: string,
    input: AdminUpdateUserStatusInput,
  ): Promise<AuthUser> {
    if (actorId === targetUserId && input.isActive === false) {
      throw AppError.validation('Administrators cannot deactivate their own account');
    }
    if (actorId === targetUserId && input.systemRole && input.systemRole !== 'SUPER_ADMIN') {
      throw AppError.validation('Administrators cannot demote their own system role');
    }

    const target = await this.repo.findUserById(targetUserId);
    if (!target) {
      throw AppError.notFound('Target user not found');
    }

    const updated = await this.repo.updateUser(targetUserId, input);
    if (input.isActive === false) {
      await this.repo.revokeAllUserSessions(targetUserId);
    }

    await this.repo.recordAuditLog({
      actorId,
      action: 'ADMIN_USER_STATUS_UPDATED',
      entityType: 'User',
      entityId: targetUserId,
      metadata: input,
    });

    return toAuthUser(updated);
  }
}
