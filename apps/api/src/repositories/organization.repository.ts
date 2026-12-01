import { randomUUID } from 'node:crypto';
import type {
  ContributionFrequency,
  JoinRequestStatus,
  JoinRequestView,
  ListOrganizationsQuery,
  MembershipStatus,
  OrganizationDetail,
  OrganizationInvitationView,
  OrganizationMemberView,
  OrganizationRole,
  OrganizationSummary,
  OrganizationType,
  SupportedCurrency,
} from '@equb-edir/shared';
import { prisma } from '../db/prisma.js';
import type { IAuthRepository } from './auth.repository.js';

export interface StoredOrganization {
  id: string;
  name: string;
  slug: string;
  type: OrganizationType;
  description: string | null;
  location: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  currency: string;
  isPublic: boolean;
  isActive: boolean;
  contributionAmount: number | null;
  contributionFrequency: string | null;
  rulesSummary: string | null;
  rulesVersion: number;
  allowSelfLeave: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface StoredMembership {
  id: string;
  userId: string;
  organizationId: string;
  role: OrganizationRole;
  status: MembershipStatus;
  joinedAt: Date;
  updatedAt: Date;
}

export interface StoredInvitation {
  id: string;
  organizationId: string;
  code: string;
  role: OrganizationRole;
  createdById: string;
  maxUses: number;
  usedCount: number;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}

export interface StoredJoinRequest {
  id: string;
  organizationId: string;
  userId: string;
  message: string | null;
  status: JoinRequestStatus;
  reviewedById: string | null;
  reviewNote: string | null;
  createdAt: Date;
  reviewedAt: Date | null;
}

export function toOrganizationSummary(
  org: StoredOrganization,
  extras?: {
    memberCount?: number;
    myRole?: OrganizationRole | null;
    myStatus?: MembershipStatus | null;
  },
): OrganizationSummary {
  return {
    id: org.id,
    name: org.name,
    slug: org.slug,
    type: org.type,
    description: org.description,
    location: org.location,
    currency: (org.currency === 'USD' ? 'USD' : 'ETB') as SupportedCurrency,
    isPublic: org.isPublic,
    isActive: org.isActive,
    contributionAmount: org.contributionAmount,
    contributionFrequency: (org.contributionFrequency as ContributionFrequency | null) ?? null,
    ...(extras?.memberCount !== undefined ? { memberCount: extras.memberCount } : {}),
    ...(extras?.myRole !== undefined ? { myRole: extras.myRole } : {}),
    ...(extras?.myStatus !== undefined ? { myStatus: extras.myStatus } : {}),
    createdAt: org.createdAt.toISOString(),
  };
}

export function toOrganizationDetail(
  org: StoredOrganization,
  extras?: {
    memberCount?: number;
    myRole?: OrganizationRole | null;
    myStatus?: MembershipStatus | null;
  },
): OrganizationDetail {
  return {
    ...toOrganizationSummary(org, extras),
    contactEmail: org.contactEmail,
    contactPhone: org.contactPhone,
    rulesSummary: org.rulesSummary,
    rulesVersion: org.rulesVersion,
    allowSelfLeave: org.allowSelfLeave,
    updatedAt: org.updatedAt.toISOString(),
  };
}

export interface IOrganizationRepository {
  createOrganizationWithAdmin(input: {
    name: string;
    slug: string;
    type: OrganizationType;
    description: string | null;
    location: string | null;
    contactEmail: string | null;
    contactPhone: string | null;
    currency: string;
    isPublic: boolean;
    contributionAmount: number | null;
    contributionFrequency: string | null;
    rulesSummary: string | null;
    allowSelfLeave: boolean;
    creatorUserId: string;
  }): Promise<{ organization: StoredOrganization; membership: StoredMembership }>;

  findById(id: string): Promise<StoredOrganization | null>;
  findBySlug(slug: string): Promise<StoredOrganization | null>;
  updateOrganization(
    id: string,
    data: Partial<Omit<StoredOrganization, 'id' | 'slug' | 'type' | 'createdAt' | 'updatedAt'>>,
  ): Promise<StoredOrganization>;

  listPublicOrganizations(
    query: ListOrganizationsQuery,
  ): Promise<{ items: Array<{ org: StoredOrganization; memberCount: number }>; total: number }>;

  listUserOrganizations(
    userId: string,
    query: ListOrganizationsQuery,
  ): Promise<{
    items: Array<{ org: StoredOrganization; membership: StoredMembership; memberCount: number }>;
    total: number;
  }>;

  findMembership(userId: string, organizationId: string): Promise<StoredMembership | null>;
  findMembershipById(membershipId: string): Promise<StoredMembership | null>;
  countActiveMembers(organizationId: string): Promise<number>;
  countActiveAdmins(organizationId: string): Promise<number>;
  listMembers(organizationId: string): Promise<OrganizationMemberView[]>;
  upsertMembership(input: {
    userId: string;
    organizationId: string;
    role: OrganizationRole;
    status: MembershipStatus;
  }): Promise<StoredMembership>;
  updateMembership(
    membershipId: string,
    data: { role?: OrganizationRole; status?: MembershipStatus },
  ): Promise<StoredMembership>;

  createInvitation(input: {
    organizationId: string;
    code: string;
    role: OrganizationRole;
    createdById: string;
    maxUses: number;
    expiresAt: Date;
  }): Promise<StoredInvitation>;
  findInvitationByCode(code: string): Promise<StoredInvitation | null>;
  incrementInvitationUse(id: string): Promise<void>;
  listInvitations(organizationId: string): Promise<OrganizationInvitationView[]>;

  createJoinRequest(input: {
    organizationId: string;
    userId: string;
    message: string | null;
  }): Promise<StoredJoinRequest>;
  findPendingJoinRequest(organizationId: string, userId: string): Promise<StoredJoinRequest | null>;
  findJoinRequestById(requestId: string): Promise<StoredJoinRequest | null>;
  listJoinRequests(organizationId: string): Promise<JoinRequestView[]>;
  updateJoinRequest(
    requestId: string,
    data: {
      status: JoinRequestStatus;
      reviewedById: string;
      reviewNote: string | null;
      reviewedAt: Date;
    },
  ): Promise<StoredJoinRequest>;

  recordAuditLog(input: {
    actorId?: string | null;
    organizationId?: string | null;
    action: string;
    entityType: string;
    entityId?: string | null;
    metadata?: Record<string, unknown>;
  }): Promise<void>;
}

export class PrismaOrganizationRepository implements IOrganizationRepository {
  async createOrganizationWithAdmin(input: {
    name: string;
    slug: string;
    type: OrganizationType;
    description: string | null;
    location: string | null;
    contactEmail: string | null;
    contactPhone: string | null;
    currency: string;
    isPublic: boolean;
    contributionAmount: number | null;
    contributionFrequency: string | null;
    rulesSummary: string | null;
    allowSelfLeave: boolean;
    creatorUserId: string;
  }): Promise<{ organization: StoredOrganization; membership: StoredMembership }> {
    const { creatorUserId, ...orgData } = input;
    const org = await prisma.organization.create({
      data: {
        ...orgData,
        memberships: {
          create: {
            userId: creatorUserId,
            role: 'ADMIN',
            status: 'ACTIVE',
          },
        },
      },
      include: { memberships: true },
    });

    const membership = org.memberships[0]!;
    return {
      organization: { ...org, type: org.type as OrganizationType },
      membership: {
        ...membership,
        role: membership.role as OrganizationRole,
        status: membership.status as MembershipStatus,
      },
    };
  }

  async findById(id: string): Promise<StoredOrganization | null> {
    const org = await prisma.organization.findUnique({ where: { id } });
    return org ? { ...org, type: org.type as OrganizationType } : null;
  }

  async findBySlug(slug: string): Promise<StoredOrganization | null> {
    const org = await prisma.organization.findUnique({ where: { slug } });
    return org ? { ...org, type: org.type as OrganizationType } : null;
  }

  async updateOrganization(
    id: string,
    data: Partial<Omit<StoredOrganization, 'id' | 'slug' | 'type' | 'createdAt' | 'updatedAt'>>,
  ): Promise<StoredOrganization> {
    const org = await prisma.organization.update({ where: { id }, data });
    return { ...org, type: org.type as OrganizationType };
  }

  async listPublicOrganizations(
    query: ListOrganizationsQuery,
  ): Promise<{ items: Array<{ org: StoredOrganization; memberCount: number }>; total: number }> {
    const where = {
      isPublic: true,
      isActive: true,
      ...(query.type ? { type: query.type } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' as const } },
              { location: { contains: query.search, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };

    const [orgs, total] = await Promise.all([
      prisma.organization.findMany({
        where,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        include: {
          _count: { select: { memberships: { where: { status: 'ACTIVE' } } } },
        },
      }),
      prisma.organization.count({ where }),
    ]);

    return {
      items: orgs.map((o) => ({
        org: { ...o, type: o.type as OrganizationType },
        memberCount: o._count.memberships,
      })),
      total,
    };
  }

  async listUserOrganizations(
    userId: string,
    query: ListOrganizationsQuery,
  ): Promise<{
    items: Array<{ org: StoredOrganization; membership: StoredMembership; memberCount: number }>;
    total: number;
  }> {
    const where = {
      userId,
      ...(query.status ? { status: query.status } : {}),
      organization: {
        ...(query.type ? { type: query.type } : {}),
        ...(query.search
          ? { name: { contains: query.search, mode: 'insensitive' as const } }
          : {}),
      },
    };

    const [rows, total] = await Promise.all([
      prisma.membership.findMany({
        where,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        orderBy: { joinedAt: 'desc' },
        include: {
          organization: {
            include: {
              _count: { select: { memberships: { where: { status: 'ACTIVE' } } } },
            },
          },
        },
      }),
      prisma.membership.count({ where }),
    ]);

    return {
      items: rows.map((row) => ({
        org: { ...row.organization, type: row.organization.type as OrganizationType },
        membership: {
          id: row.id,
          userId: row.userId,
          organizationId: row.organizationId,
          role: row.role as OrganizationRole,
          status: row.status as MembershipStatus,
          joinedAt: row.joinedAt,
          updatedAt: row.updatedAt,
        },
        memberCount: row.organization._count.memberships,
      })),
      total,
    };
  }

  async findMembership(userId: string, organizationId: string): Promise<StoredMembership | null> {
    const m = await prisma.membership.findUnique({
      where: { userId_organizationId: { userId, organizationId } },
    });
    return m
      ? { ...m, role: m.role as OrganizationRole, status: m.status as MembershipStatus }
      : null;
  }

  async findMembershipById(membershipId: string): Promise<StoredMembership | null> {
    const m = await prisma.membership.findUnique({ where: { id: membershipId } });
    return m
      ? { ...m, role: m.role as OrganizationRole, status: m.status as MembershipStatus }
      : null;
  }

  async countActiveMembers(organizationId: string): Promise<number> {
    return prisma.membership.count({ where: { organizationId, status: 'ACTIVE' } });
  }

  async countActiveAdmins(organizationId: string): Promise<number> {
    return prisma.membership.count({
      where: { organizationId, status: 'ACTIVE', role: 'ADMIN' },
    });
  }

  async listMembers(organizationId: string): Promise<OrganizationMemberView[]> {
    const rows = await prisma.membership.findMany({
      where: { organizationId },
      include: { user: true },
      orderBy: { joinedAt: 'asc' },
    });
    return rows.map((r) => ({
      membershipId: r.id,
      userId: r.userId,
      fullName: r.user.fullName,
      email: r.user.email,
      phone: r.user.phone,
      role: r.role as OrganizationRole,
      status: r.status as MembershipStatus,
      joinedAt: r.joinedAt.toISOString(),
    }));
  }

  async upsertMembership(input: {
    userId: string;
    organizationId: string;
    role: OrganizationRole;
    status: MembershipStatus;
  }): Promise<StoredMembership> {
    const m = await prisma.membership.upsert({
      where: {
        userId_organizationId: {
          userId: input.userId,
          organizationId: input.organizationId,
        },
      },
      update: { role: input.role, status: input.status },
      create: input,
    });
    return { ...m, role: m.role as OrganizationRole, status: m.status as MembershipStatus };
  }

  async updateMembership(
    membershipId: string,
    data: { role?: OrganizationRole; status?: MembershipStatus },
  ): Promise<StoredMembership> {
    const m = await prisma.membership.update({ where: { id: membershipId }, data });
    return { ...m, role: m.role as OrganizationRole, status: m.status as MembershipStatus };
  }

  async createInvitation(input: {
    organizationId: string;
    code: string;
    role: OrganizationRole;
    createdById: string;
    maxUses: number;
    expiresAt: Date;
  }): Promise<StoredInvitation> {
    const inv = await prisma.organizationInvitation.create({ data: input });
    return { ...inv, role: inv.role as OrganizationRole };
  }

  async findInvitationByCode(code: string): Promise<StoredInvitation | null> {
    const inv = await prisma.organizationInvitation.findUnique({ where: { code } });
    return inv ? { ...inv, role: inv.role as OrganizationRole } : null;
  }

  async incrementInvitationUse(id: string): Promise<void> {
    await prisma.organizationInvitation.update({
      where: { id },
      data: { usedCount: { increment: 1 } },
    });
  }

  async listInvitations(organizationId: string): Promise<OrganizationInvitationView[]> {
    const rows = await prisma.organizationInvitation.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r) => ({
      id: r.id,
      organizationId: r.organizationId,
      code: r.code,
      role: r.role as OrganizationRole,
      maxUses: r.maxUses,
      usedCount: r.usedCount,
      expiresAt: r.expiresAt.toISOString(),
      revokedAt: r.revokedAt ? r.revokedAt.toISOString() : null,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  async createJoinRequest(input: {
    organizationId: string;
    userId: string;
    message: string | null;
  }): Promise<StoredJoinRequest> {
    const req = await prisma.joinRequest.create({ data: input });
    return { ...req, status: req.status as JoinRequestStatus };
  }

  async findPendingJoinRequest(
    organizationId: string,
    userId: string,
  ): Promise<StoredJoinRequest | null> {
    const req = await prisma.joinRequest.findFirst({
      where: { organizationId, userId, status: 'PENDING' },
    });
    return req ? { ...req, status: req.status as JoinRequestStatus } : null;
  }

  async findJoinRequestById(requestId: string): Promise<StoredJoinRequest | null> {
    const req = await prisma.joinRequest.findUnique({ where: { id: requestId } });
    return req ? { ...req, status: req.status as JoinRequestStatus } : null;
  }

  async listJoinRequests(organizationId: string): Promise<JoinRequestView[]> {
    const rows = await prisma.joinRequest.findMany({
      where: { organizationId },
      include: { user: true },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r) => ({
      id: r.id,
      organizationId: r.organizationId,
      userId: r.userId,
      fullName: r.user.fullName,
      email: r.user.email,
      phone: r.user.phone,
      message: r.message,
      status: r.status as JoinRequestStatus,
      reviewNote: r.reviewNote,
      createdAt: r.createdAt.toISOString(),
      reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : null,
    }));
  }

  async updateJoinRequest(
    requestId: string,
    data: {
      status: JoinRequestStatus;
      reviewedById: string;
      reviewNote: string | null;
      reviewedAt: Date;
    },
  ): Promise<StoredJoinRequest> {
    const req = await prisma.joinRequest.update({ where: { id: requestId }, data });
    return { ...req, status: req.status as JoinRequestStatus };
  }

  async recordAuditLog(input: {
    actorId?: string | null;
    organizationId?: string | null;
    action: string;
    entityType: string;
    entityId?: string | null;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    await prisma.auditLog.create({
      data: {
        actorId: input.actorId ?? null,
        organizationId: input.organizationId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        metadata: (input.metadata ?? undefined) as object | undefined,
      },
    });
  }
}

export class InMemoryOrganizationRepository implements IOrganizationRepository {
  private orgs = new Map<string, StoredOrganization>();
  private memberships = new Map<string, StoredMembership>();
  private invitations = new Map<string, StoredInvitation>();
  private joinRequests = new Map<string, StoredJoinRequest>();

  constructor(private readonly authRepo?: IAuthRepository) {}

  async createOrganizationWithAdmin(input: {
    name: string;
    slug: string;
    type: OrganizationType;
    description: string | null;
    location: string | null;
    contactEmail: string | null;
    contactPhone: string | null;
    currency: string;
    isPublic: boolean;
    contributionAmount: number | null;
    contributionFrequency: string | null;
    rulesSummary: string | null;
    allowSelfLeave: boolean;
    creatorUserId: string;
  }): Promise<{ organization: StoredOrganization; membership: StoredMembership }> {
    const now = new Date();
    const org: StoredOrganization = {
      id: randomUUID(),
      name: input.name,
      slug: input.slug,
      type: input.type,
      description: input.description,
      location: input.location,
      contactEmail: input.contactEmail,
      contactPhone: input.contactPhone,
      currency: input.currency,
      isPublic: input.isPublic,
      isActive: true,
      contributionAmount: input.contributionAmount,
      contributionFrequency: input.contributionFrequency,
      rulesSummary: input.rulesSummary,
      rulesVersion: 1,
      allowSelfLeave: input.allowSelfLeave,
      createdAt: now,
      updatedAt: now,
    };
    this.orgs.set(org.id, org);

    const membership: StoredMembership = {
      id: randomUUID(),
      userId: input.creatorUserId,
      organizationId: org.id,
      role: 'ADMIN' as OrganizationRole,
      status: 'ACTIVE' as MembershipStatus,
      joinedAt: now,
      updatedAt: now,
    };
    this.memberships.set(membership.id, membership);

    return { organization: org, membership };
  }

  async findById(id: string): Promise<StoredOrganization | null> {
    return this.orgs.get(id) ?? null;
  }

  async findBySlug(slug: string): Promise<StoredOrganization | null> {
    for (const org of this.orgs.values()) {
      if (org.slug === slug) return org;
    }
    return null;
  }

  async updateOrganization(
    id: string,
    data: Partial<Omit<StoredOrganization, 'id' | 'slug' | 'type' | 'createdAt' | 'updatedAt'>>,
  ): Promise<StoredOrganization> {
    const existing = this.orgs.get(id);
    if (!existing) throw new Error('Organization not found');
    const updated: StoredOrganization = { ...existing, ...data, updatedAt: new Date() };
    this.orgs.set(id, updated);
    return updated;
  }

  async listPublicOrganizations(
    query: ListOrganizationsQuery,
  ): Promise<{ items: Array<{ org: StoredOrganization; memberCount: number }>; total: number }> {
    let list = Array.from(this.orgs.values()).filter((o) => o.isPublic && o.isActive);
    if (query.type) list = list.filter((o) => o.type === query.type);
    if (query.search) {
      const q = query.search.toLowerCase();
      list = list.filter(
        (o) =>
          o.name.toLowerCase().includes(q) || (o.location && o.location.toLowerCase().includes(q)),
      );
    }
    list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const start = (query.page - 1) * query.limit;
    const sliced = list.slice(start, start + query.limit);
    const items = await Promise.all(
      sliced.map(async (org) => ({
        org,
        memberCount: await this.countActiveMembers(org.id),
      })),
    );
    return { items, total: list.length };
  }

  async listUserOrganizations(
    userId: string,
    query: ListOrganizationsQuery,
  ): Promise<{
    items: Array<{ org: StoredOrganization; membership: StoredMembership; memberCount: number }>;
    total: number;
  }> {
    let rows = Array.from(this.memberships.values()).filter((m) => m.userId === userId);
    if (query.status) rows = rows.filter((m) => m.status === query.status);

    const paired: Array<{ org: StoredOrganization; membership: StoredMembership }> = [];
    for (const m of rows) {
      const org = this.orgs.get(m.organizationId);
      if (!org) continue;
      if (query.type && org.type !== query.type) continue;
      if (query.search && !org.name.toLowerCase().includes(query.search.toLowerCase())) continue;
      paired.push({ org, membership: m });
    }

    paired.sort((a, b) => b.membership.joinedAt.getTime() - a.membership.joinedAt.getTime());
    const start = (query.page - 1) * query.limit;
    const sliced = paired.slice(start, start + query.limit);
    const items = await Promise.all(
      sliced.map(async ({ org, membership }) => ({
        org,
        membership,
        memberCount: await this.countActiveMembers(org.id),
      })),
    );
    return { items, total: paired.length };
  }

  async findMembership(userId: string, organizationId: string): Promise<StoredMembership | null> {
    for (const m of this.memberships.values()) {
      if (m.userId === userId && m.organizationId === organizationId) return m;
    }
    return null;
  }

  async findMembershipById(membershipId: string): Promise<StoredMembership | null> {
    return this.memberships.get(membershipId) ?? null;
  }

  async countActiveMembers(organizationId: string): Promise<number> {
    return Array.from(this.memberships.values()).filter(
      (m) => m.organizationId === organizationId && m.status === 'ACTIVE',
    ).length;
  }

  async countActiveAdmins(organizationId: string): Promise<number> {
    return Array.from(this.memberships.values()).filter(
      (m) => m.organizationId === organizationId && m.status === 'ACTIVE' && m.role === 'ADMIN',
    ).length;
  }

  async listMembers(organizationId: string): Promise<OrganizationMemberView[]> {
    const rows = Array.from(this.memberships.values())
      .filter((m) => m.organizationId === organizationId)
      .sort((a, b) => a.joinedAt.getTime() - b.joinedAt.getTime());

    return Promise.all(
      rows.map(async (m) => {
        const user = this.authRepo ? await this.authRepo.findUserById(m.userId) : null;
        return {
          membershipId: m.id,
          userId: m.userId,
          fullName: user?.fullName ?? 'Member',
          email: user?.email ?? null,
          phone: user?.phone ?? null,
          role: m.role,
          status: m.status,
          joinedAt: m.joinedAt.toISOString(),
        };
      }),
    );
  }

  async upsertMembership(input: {
    userId: string;
    organizationId: string;
    role: OrganizationRole;
    status: MembershipStatus;
  }): Promise<StoredMembership> {
    const existing = await this.findMembership(input.userId, input.organizationId);
    const now = new Date();
    if (existing) {
      const updated = { ...existing, role: input.role, status: input.status, updatedAt: now };
      this.memberships.set(existing.id, updated);
      return updated;
    }
    const created: StoredMembership = {
      id: randomUUID(),
      userId: input.userId,
      organizationId: input.organizationId,
      role: input.role,
      status: input.status,
      joinedAt: now,
      updatedAt: now,
    };
    this.memberships.set(created.id, created);
    return created;
  }

  async updateMembership(
    membershipId: string,
    data: { role?: OrganizationRole; status?: MembershipStatus },
  ): Promise<StoredMembership> {
    const existing = this.memberships.get(membershipId);
    if (!existing) throw new Error('Membership not found');
    const updated: StoredMembership = { ...existing, ...data, updatedAt: new Date() };
    this.memberships.set(membershipId, updated);
    return updated;
  }

  async createInvitation(input: {
    organizationId: string;
    code: string;
    role: OrganizationRole;
    createdById: string;
    maxUses: number;
    expiresAt: Date;
  }): Promise<StoredInvitation> {
    const inv: StoredInvitation = {
      id: randomUUID(),
      ...input,
      usedCount: 0,
      revokedAt: null,
      createdAt: new Date(),
    };
    this.invitations.set(inv.id, inv);
    return inv;
  }

  async findInvitationByCode(code: string): Promise<StoredInvitation | null> {
    for (const inv of this.invitations.values()) {
      if (inv.code === code) return inv;
    }
    return null;
  }

  async incrementInvitationUse(id: string): Promise<void> {
    const inv = this.invitations.get(id);
    if (inv) {
      this.invitations.set(id, { ...inv, usedCount: inv.usedCount + 1 });
    }
  }

  async listInvitations(organizationId: string): Promise<OrganizationInvitationView[]> {
    return Array.from(this.invitations.values())
      .filter((i) => i.organizationId === organizationId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((r) => ({
        id: r.id,
        organizationId: r.organizationId,
        code: r.code,
        role: r.role,
        maxUses: r.maxUses,
        usedCount: r.usedCount,
        expiresAt: r.expiresAt.toISOString(),
        revokedAt: r.revokedAt ? r.revokedAt.toISOString() : null,
        createdAt: r.createdAt.toISOString(),
      }));
  }

  async createJoinRequest(input: {
    organizationId: string;
    userId: string;
    message: string | null;
  }): Promise<StoredJoinRequest> {
    const req: StoredJoinRequest = {
      id: randomUUID(),
      organizationId: input.organizationId,
      userId: input.userId,
      message: input.message,
      status: 'PENDING',
      reviewedById: null,
      reviewNote: null,
      createdAt: new Date(),
      reviewedAt: null,
    };
    this.joinRequests.set(req.id, req);
    return req;
  }

  async findPendingJoinRequest(
    organizationId: string,
    userId: string,
  ): Promise<StoredJoinRequest | null> {
    for (const req of this.joinRequests.values()) {
      if (req.organizationId === organizationId && req.userId === userId && req.status === 'PENDING') {
        return req;
      }
    }
    return null;
  }

  async findJoinRequestById(requestId: string): Promise<StoredJoinRequest | null> {
    return this.joinRequests.get(requestId) ?? null;
  }

  async listJoinRequests(organizationId: string): Promise<JoinRequestView[]> {
    const rows = Array.from(this.joinRequests.values())
      .filter((r) => r.organizationId === organizationId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    return Promise.all(
      rows.map(async (r) => {
        const user = this.authRepo ? await this.authRepo.findUserById(r.userId) : null;
        return {
          id: r.id,
          organizationId: r.organizationId,
          userId: r.userId,
          fullName: user?.fullName ?? 'Applicant',
          email: user?.email ?? null,
          phone: user?.phone ?? null,
          message: r.message,
          status: r.status,
          reviewNote: r.reviewNote,
          createdAt: r.createdAt.toISOString(),
          reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : null,
        };
      }),
    );
  }

  async updateJoinRequest(
    requestId: string,
    data: {
      status: JoinRequestStatus;
      reviewedById: string;
      reviewNote: string | null;
      reviewedAt: Date;
    },
  ): Promise<StoredJoinRequest> {
    const existing = this.joinRequests.get(requestId);
    if (!existing) throw new Error('Join request not found');
    const updated = { ...existing, ...data };
    this.joinRequests.set(requestId, updated);
    return updated;
  }

  async recordAuditLog(): Promise<void> {
    // No-op for unit/integration tests
  }
}
