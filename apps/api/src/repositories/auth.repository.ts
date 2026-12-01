import { randomUUID } from 'node:crypto';
import type { AuthUser, ListUsersQuery, SupportedLocale, SystemRole } from '@equb-edir/shared';
import { SystemRole as SharedSystemRole } from '@equb-edir/shared';
import { prisma } from '../db/prisma.js';

export interface StoredUser {
  id: string;
  email: string | null;
  phone: string | null;
  fullName: string;
  passwordHash: string;
  address: string | null;
  profileImageUrl: string | null;
  preferredLocale: string;
  systemRole: SystemRole;
  isActive: boolean;
  emailVerified: boolean;
  phoneVerified: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface StoredSession {
  id: string;
  userId: string;
  tokenHash: string;
  userAgent: string | null;
  ipAddress: string | null;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}

export interface StoredResetToken {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

export interface CreateUserInput {
  email?: string | null;
  phone?: string | null;
  fullName: string;
  passwordHash: string;
  preferredLocale: SupportedLocale;
  systemRole?: SystemRole;
}

export interface UpdateUserInput {
  fullName?: string;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  profileImageUrl?: string | null;
  preferredLocale?: SupportedLocale;
  passwordHash?: string;
  lastLoginAt?: Date;
  isActive?: boolean;
  systemRole?: SystemRole;
}

export function toAuthUser(user: StoredUser): AuthUser {
  return {
    id: user.id,
    email: user.email,
    phone: user.phone,
    fullName: user.fullName,
    address: user.address,
    profileImageUrl: user.profileImageUrl,
    preferredLocale: (user.preferredLocale === 'am' ? 'am' : 'en') as SupportedLocale,
    systemRole: user.systemRole,
    isActive: user.isActive,
    emailVerified: user.emailVerified,
    phoneVerified: user.phoneVerified,
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    createdAt: user.createdAt.toISOString(),
  };
}

export interface IAuthRepository {
  findUserById(id: string): Promise<StoredUser | null>;
  findUserByIdentifier(identifier: string): Promise<StoredUser | null>;
  createUser(input: CreateUserInput): Promise<StoredUser>;
  updateUser(id: string, input: UpdateUserInput): Promise<StoredUser>;
  listUsers(query: ListUsersQuery): Promise<{ items: StoredUser[]; total: number }>;

  createSession(input: {
    id?: string;
    userId: string;
    tokenHash: string;
    userAgent: string | null;
    ipAddress: string | null;
    expiresAt: Date;
  }): Promise<StoredSession>;
  findSessionByTokenHash(tokenHash: string): Promise<StoredSession | null>;
  findSessionById(id: string): Promise<StoredSession | null>;
  listActiveSessionsByUser(userId: string): Promise<StoredSession[]>;
  updateSessionTokenHash(id: string, tokenHash: string, expiresAt: Date): Promise<void>;
  revokeSession(id: string): Promise<void>;
  revokeAllUserSessions(userId: string): Promise<void>;

  createResetToken(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<StoredResetToken>;
  findValidResetToken(tokenHash: string): Promise<StoredResetToken | null>;
  markResetTokenUsed(id: string): Promise<void>;

  recordAuditLog(input: {
    actorId?: string | null;
    action: string;
    entityType: string;
    entityId?: string | null;
    metadata?: Record<string, unknown>;
  }): Promise<void>;
}

export class PrismaAuthRepository implements IAuthRepository {
  async findUserById(id: string): Promise<StoredUser | null> {
    const user = await prisma.user.findUnique({ where: { id } });
    return user ? { ...user, systemRole: user.systemRole as SystemRole } : null;
  }

  async findUserByIdentifier(identifier: string): Promise<StoredUser | null> {
    const normalized = identifier.trim();
    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: normalized.toLowerCase() }, { phone: normalized }],
      },
    });
    return user ? { ...user, systemRole: user.systemRole as SystemRole } : null;
  }

  async createUser(input: CreateUserInput): Promise<StoredUser> {
    const user = await prisma.user.create({
      data: {
        email: input.email ?? null,
        phone: input.phone ?? null,
        fullName: input.fullName,
        passwordHash: input.passwordHash,
        preferredLocale: input.preferredLocale,
        systemRole: input.systemRole ?? SharedSystemRole.USER,
      },
    });
    return { ...user, systemRole: user.systemRole as SystemRole };
  }

  async updateUser(id: string, input: UpdateUserInput): Promise<StoredUser> {
    const user = await prisma.user.update({
      where: { id },
      data: input,
    });
    return { ...user, systemRole: user.systemRole as SystemRole };
  }

  async listUsers(query: ListUsersQuery): Promise<{ items: StoredUser[]; total: number }> {
    const where = {
      ...(query.role ? { systemRole: query.role } : {}),
      ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
      ...(query.search
        ? {
            OR: [
              { fullName: { contains: query.search, mode: 'insensitive' as const } },
              { email: { contains: query.search, mode: 'insensitive' as const } },
              { phone: { contains: query.search } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.user.count({ where }),
    ]);

    return {
      items: items.map((u) => ({ ...u, systemRole: u.systemRole as SystemRole })),
      total,
    };
  }

  async createSession(input: {
    id?: string;
    userId: string;
    tokenHash: string;
    userAgent: string | null;
    ipAddress: string | null;
    expiresAt: Date;
  }): Promise<StoredSession> {
    return prisma.session.create({
      data: {
        ...(input.id ? { id: input.id } : {}),
        userId: input.userId,
        tokenHash: input.tokenHash,
        userAgent: input.userAgent,
        ipAddress: input.ipAddress,
        expiresAt: input.expiresAt,
      },
    });
  }

  async findSessionByTokenHash(tokenHash: string): Promise<StoredSession | null> {
    return prisma.session.findUnique({ where: { tokenHash } });
  }

  async findSessionById(id: string): Promise<StoredSession | null> {
    return prisma.session.findUnique({ where: { id } });
  }

  async listActiveSessionsByUser(userId: string): Promise<StoredSession[]> {
    return prisma.session.findMany({
      where: {
        userId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateSessionTokenHash(id: string, tokenHash: string, expiresAt: Date): Promise<void> {
    await prisma.session.update({
      where: { id },
      data: { tokenHash, expiresAt },
    });
  }

  async revokeSession(id: string): Promise<void> {
    await prisma.session.update({
      where: { id },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllUserSessions(userId: string): Promise<void> {
    await prisma.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async createResetToken(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<StoredResetToken> {
    return prisma.passwordResetToken.create({ data: input });
  }

  async findValidResetToken(tokenHash: string): Promise<StoredResetToken | null> {
    return prisma.passwordResetToken.findFirst({
      where: {
        tokenHash,
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
    });
  }

  async markResetTokenUsed(id: string): Promise<void> {
    await prisma.passwordResetToken.update({
      where: { id },
      data: { usedAt: new Date() },
    });
  }

  async recordAuditLog(input: {
    actorId?: string | null;
    action: string;
    entityType: string;
    entityId?: string | null;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    await prisma.auditLog.create({
      data: {
        actorId: input.actorId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        metadata: (input.metadata ?? undefined) as object | undefined,
      },
    });
  }
}

export class InMemoryAuthRepository implements IAuthRepository {
  private users = new Map<string, StoredUser>();
  private sessions = new Map<string, StoredSession>();
  private resetTokens = new Map<string, StoredResetToken>();
  public auditLogs: Array<{
    actorId: string | null;
    action: string;
    entityType: string;
    entityId: string | null;
  }> = [];

  async findUserById(id: string): Promise<StoredUser | null> {
    return this.users.get(id) ?? null;
  }

  async findUserByIdentifier(identifier: string): Promise<StoredUser | null> {
    const normalized = identifier.trim();
    const lower = normalized.toLowerCase();
    for (const user of this.users.values()) {
      if ((user.email && user.email === lower) || (user.phone && user.phone === normalized)) {
        return user;
      }
    }
    return null;
  }

  async createUser(input: CreateUserInput): Promise<StoredUser> {
    const now = new Date();
    const user: StoredUser = {
      id: randomUUID(),
      email: input.email ?? null,
      phone: input.phone ?? null,
      fullName: input.fullName,
      passwordHash: input.passwordHash,
      address: null,
      profileImageUrl: null,
      preferredLocale: input.preferredLocale,
      systemRole: input.systemRole ?? SharedSystemRole.USER,
      isActive: true,
      emailVerified: false,
      phoneVerified: false,
      lastLoginAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.users.set(user.id, user);
    return user;
  }

  async updateUser(id: string, input: UpdateUserInput): Promise<StoredUser> {
    const existing = this.users.get(id);
    if (!existing) {
      throw new Error('User not found');
    }
    const updated: StoredUser = {
      ...existing,
      ...input,
      updatedAt: new Date(),
    };
    this.users.set(id, updated);
    return updated;
  }

  async listUsers(query: ListUsersQuery): Promise<{ items: StoredUser[]; total: number }> {
    let filtered = Array.from(this.users.values());
    if (query.role) {
      filtered = filtered.filter((u) => u.systemRole === query.role);
    }
    if (query.isActive !== undefined) {
      filtered = filtered.filter((u) => u.isActive === query.isActive);
    }
    if (query.search) {
      const q = query.search.toLowerCase();
      filtered = filtered.filter(
        (u) =>
          u.fullName.toLowerCase().includes(q) ||
          (u.email && u.email.toLowerCase().includes(q)) ||
          (u.phone && u.phone.includes(q)),
      );
    }
    filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const start = (query.page - 1) * query.limit;
    return {
      items: filtered.slice(start, start + query.limit),
      total: filtered.length,
    };
  }

  async createSession(input: {
    id?: string;
    userId: string;
    tokenHash: string;
    userAgent: string | null;
    ipAddress: string | null;
    expiresAt: Date;
  }): Promise<StoredSession> {
    const session: StoredSession = {
      id: input.id ?? randomUUID(),
      userId: input.userId,
      tokenHash: input.tokenHash,
      userAgent: input.userAgent,
      ipAddress: input.ipAddress,
      expiresAt: input.expiresAt,
      revokedAt: null,
      createdAt: new Date(),
    };
    this.sessions.set(session.id, session);
    return session;
  }

  async findSessionByTokenHash(tokenHash: string): Promise<StoredSession | null> {
    for (const session of this.sessions.values()) {
      if (session.tokenHash === tokenHash) {
        return session;
      }
    }
    return null;
  }

  async findSessionById(id: string): Promise<StoredSession | null> {
    return this.sessions.get(id) ?? null;
  }

  async listActiveSessionsByUser(userId: string): Promise<StoredSession[]> {
    const now = new Date();
    return Array.from(this.sessions.values())
      .filter((s) => s.userId === userId && !s.revokedAt && s.expiresAt > now)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async updateSessionTokenHash(id: string, tokenHash: string, expiresAt: Date): Promise<void> {
    const session = this.sessions.get(id);
    if (session) {
      this.sessions.set(id, { ...session, tokenHash, expiresAt });
    }
  }

  async revokeSession(id: string): Promise<void> {
    const session = this.sessions.get(id);
    if (session) {
      this.sessions.set(id, { ...session, revokedAt: new Date() });
    }
  }

  async revokeAllUserSessions(userId: string): Promise<void> {
    const now = new Date();
    for (const [id, session] of this.sessions.entries()) {
      if (session.userId === userId && !session.revokedAt) {
        this.sessions.set(id, { ...session, revokedAt: now });
      }
    }
  }

  async createResetToken(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<StoredResetToken> {
    const token: StoredResetToken = {
      id: randomUUID(),
      userId: input.userId,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
      usedAt: null,
      createdAt: new Date(),
    };
    this.resetTokens.set(token.id, token);
    return token;
  }

  async findValidResetToken(tokenHash: string): Promise<StoredResetToken | null> {
    const now = new Date();
    for (const token of this.resetTokens.values()) {
      if (token.tokenHash === tokenHash && !token.usedAt && token.expiresAt > now) {
        return token;
      }
    }
    return null;
  }

  async markResetTokenUsed(id: string): Promise<void> {
    const token = this.resetTokens.get(id);
    if (token) {
      this.resetTokens.set(id, { ...token, usedAt: new Date() });
    }
  }

  async recordAuditLog(input: {
    actorId?: string | null;
    action: string;
    entityType: string;
    entityId?: string | null;
  }): Promise<void> {
    this.auditLogs.push({
      actorId: input.actorId ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
    });
  }
}
