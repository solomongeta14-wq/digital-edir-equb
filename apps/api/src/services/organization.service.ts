import { randomBytes } from 'node:crypto';
import {
  ERROR_CODES,
  MembershipStatus,
  OrganizationRole,
  PERMISSIONS,
  SystemRole,
  hasOrganizationPermission,
  type CreateInvitationInput,
  type CreateOrganizationInput,
  type JoinRequestView,
  type ListOrganizationsQuery,
  type OrganizationDetail,
  type OrganizationInvitationView,
  type OrganizationMemberView,
  type OrganizationSummary,
  type PaginationMeta,
  type ReviewJoinRequestInput,
  type UpdateMembershipRoleInput,
  type UpdateOrganizationInput,
} from '@equb-edir/shared';
import {
  type IOrganizationRepository,
  PrismaOrganizationRepository,
  toOrganizationDetail,
  toOrganizationSummary,
} from '../repositories/organization.repository.js';
import { AppError } from '../utils/errors.js';

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${base || 'org'}-${randomBytes(2).toString('hex')}`;
}

function generateInviteCode(): string {
  return randomBytes(4).toString('hex').toUpperCase();
}

export class OrganizationService {
  constructor(
    private readonly repo: IOrganizationRepository = new PrismaOrganizationRepository(),
  ) {}

  private async requireOrgPermission(
    orgId: string,
    actorId: string,
    actorSystemRole: SystemRole,
    permission: (typeof PERMISSIONS)[keyof typeof PERMISSIONS],
  ): Promise<void> {
    if (actorSystemRole === SystemRole.SUPER_ADMIN) {
      return;
    }
    const membership = await this.repo.findMembership(actorId, orgId);
    if (!membership || membership.status !== MembershipStatus.ACTIVE) {
      throw AppError.forbidden('Active organization membership is required');
    }
    if (!hasOrganizationPermission(membership.role, permission)) {
      throw AppError.forbidden('You do not have permission to perform this action');
    }
  }

  async createOrganization(
    creatorUserId: string,
    input: CreateOrganizationInput,
  ): Promise<OrganizationDetail> {
    const slug = slugify(input.name);
    const { organization, membership } = await this.repo.createOrganizationWithAdmin({
      name: input.name,
      slug,
      type: input.type,
      description: input.description ?? null,
      location: input.location ?? null,
      contactEmail: input.contactEmail ?? null,
      contactPhone: input.contactPhone ?? null,
      currency: input.currency,
      isPublic: input.isPublic,
      contributionAmount: input.contributionAmount ?? null,
      contributionFrequency: input.contributionFrequency ?? null,
      rulesSummary: input.rulesSummary ?? null,
      allowSelfLeave: input.allowSelfLeave,
      creatorUserId,
    });

    await this.repo.recordAuditLog({
      actorId: creatorUserId,
      organizationId: organization.id,
      action: 'ORGANIZATION_CREATED',
      entityType: 'Organization',
      entityId: organization.id,
    });

    return toOrganizationDetail(organization, {
      memberCount: 1,
      myRole: membership.role,
      myStatus: membership.status,
    });
  }

  async listPublicOrganizations(
    query: ListOrganizationsQuery,
  ): Promise<{ items: OrganizationSummary[]; meta: PaginationMeta }> {
    const { items, total } = await this.repo.listPublicOrganizations(query);
    return {
      items: items.map(({ org, memberCount }) => toOrganizationSummary(org, { memberCount })),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async listMyOrganizations(
    userId: string,
    query: ListOrganizationsQuery,
  ): Promise<{ items: OrganizationSummary[]; meta: PaginationMeta }> {
    const { items, total } = await this.repo.listUserOrganizations(userId, query);
    return {
      items: items.map(({ org, membership, memberCount }) =>
        toOrganizationSummary(org, {
          memberCount,
          myRole: membership.role,
          myStatus: membership.status,
        }),
      ),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async getOrganizationDetail(
    orgId: string,
    userId?: string,
    systemRole?: SystemRole,
  ): Promise<OrganizationDetail> {
    const org = await this.repo.findById(orgId);
    if (!org) {
      throw AppError.notFound('Organization not found');
    }

    const membership = userId ? await this.repo.findMembership(userId, orgId) : null;
    if (!org.isPublic && systemRole !== SystemRole.SUPER_ADMIN && !membership) {
      throw AppError.forbidden('This organization is private');
    }

    const memberCount = await this.repo.countActiveMembers(orgId);
    return toOrganizationDetail(org, {
      memberCount,
      myRole: membership?.role ?? null,
      myStatus: membership?.status ?? null,
    });
  }

  async updateOrganization(
    orgId: string,
    actorId: string,
    actorSystemRole: SystemRole,
    input: UpdateOrganizationInput,
  ): Promise<OrganizationDetail> {
    await this.requireOrgPermission(orgId, actorId, actorSystemRole, PERMISSIONS.ORG_UPDATE);

    const existing = await this.repo.findById(orgId);
    if (!existing) {
      throw AppError.notFound('Organization not found');
    }

    const rulesChanged =
      input.rulesSummary !== undefined ||
      input.contributionAmount !== undefined ||
      input.contributionFrequency !== undefined;

    const updated = await this.repo.updateOrganization(orgId, {
      ...input,
      ...(rulesChanged ? { rulesVersion: existing.rulesVersion + 1 } : {}),
    });

    await this.repo.recordAuditLog({
      actorId,
      organizationId: orgId,
      action: 'ORGANIZATION_UPDATED',
      entityType: 'Organization',
      entityId: orgId,
      metadata: { rulesVersion: updated.rulesVersion },
    });

    const membership = await this.repo.findMembership(actorId, orgId);
    const memberCount = await this.repo.countActiveMembers(orgId);
    return toOrganizationDetail(updated, {
      memberCount,
      myRole: membership?.role ?? null,
      myStatus: membership?.status ?? null,
    });
  }

  async listMembers(
    orgId: string,
    actorId: string,
    actorSystemRole: SystemRole,
  ): Promise<OrganizationMemberView[]> {
    await this.requireOrgPermission(orgId, actorId, actorSystemRole, PERMISSIONS.ORG_VIEW);
    const actorMembership = await this.repo.findMembership(actorId, orgId);
    const isAdmin =
      actorSystemRole === SystemRole.SUPER_ADMIN ||
      actorMembership?.role === OrganizationRole.ADMIN;

    const members = await this.repo.listMembers(orgId);
    if (isAdmin) {
      return members;
    }

    // Protect private contact info from non-admin members
    return members.map(({ email: _email, phone: _phone, ...publicFields }) => publicFields);
  }

  async updateMemberRoleOrStatus(
    orgId: string,
    actorId: string,
    actorSystemRole: SystemRole,
    membershipId: string,
    input: UpdateMembershipRoleInput,
  ): Promise<OrganizationMemberView[]> {
    await this.requireOrgPermission(orgId, actorId, actorSystemRole, PERMISSIONS.MEMBER_MANAGE);

    const target = await this.repo.findMembershipById(membershipId);
    if (!target || target.organizationId !== orgId) {
      throw AppError.notFound('Membership record not found');
    }

    const demotingAdmin =
      target.role === OrganizationRole.ADMIN &&
      target.status === MembershipStatus.ACTIVE &&
      ((input.role && input.role !== OrganizationRole.ADMIN) ||
        (input.status && input.status !== MembershipStatus.ACTIVE));

    if (demotingAdmin) {
      const adminCount = await this.repo.countActiveAdmins(orgId);
      if (adminCount <= 1) {
        throw AppError.validation('Cannot remove or demote the last active administrator');
      }
    }

    await this.repo.updateMembership(membershipId, input);
    await this.repo.recordAuditLog({
      actorId,
      organizationId: orgId,
      action: 'MEMBERSHIP_UPDATED',
      entityType: 'Membership',
      entityId: membershipId,
      metadata: input,
    });

    return this.repo.listMembers(orgId);
  }

  async createInvitation(
    orgId: string,
    actorId: string,
    actorSystemRole: SystemRole,
    input: CreateInvitationInput,
  ): Promise<OrganizationInvitationView> {
    await this.requireOrgPermission(orgId, actorId, actorSystemRole, PERMISSIONS.MEMBER_MANAGE);

    const org = await this.repo.findById(orgId);
    if (!org) {
      throw AppError.notFound('Organization not found');
    }

    const inv = await this.repo.createInvitation({
      organizationId: orgId,
      code: generateInviteCode(),
      role: input.role,
      createdById: actorId,
      maxUses: input.maxUses,
      expiresAt: new Date(Date.now() + input.expiresInHours * 60 * 60 * 1000),
    });

    await this.repo.recordAuditLog({
      actorId,
      organizationId: orgId,
      action: 'INVITATION_CREATED',
      entityType: 'OrganizationInvitation',
      entityId: inv.id,
    });

    return {
      id: inv.id,
      organizationId: inv.organizationId,
      code: inv.code,
      role: inv.role,
      maxUses: inv.maxUses,
      usedCount: inv.usedCount,
      expiresAt: inv.expiresAt.toISOString(),
      revokedAt: null,
      createdAt: inv.createdAt.toISOString(),
    };
  }

  async listInvitations(
    orgId: string,
    actorId: string,
    actorSystemRole: SystemRole,
  ): Promise<OrganizationInvitationView[]> {
    await this.requireOrgPermission(orgId, actorId, actorSystemRole, PERMISSIONS.MEMBER_MANAGE);
    return this.repo.listInvitations(orgId);
  }

  async joinByInvitationCode(userId: string, code: string): Promise<OrganizationDetail> {
    const normalized = code.trim().toUpperCase();
    const inv = await this.repo.findInvitationByCode(normalized);
    if (!inv || inv.revokedAt || inv.expiresAt <= new Date() || inv.usedCount >= inv.maxUses) {
      throw AppError.validation('Invitation code is invalid, expired, or fully used');
    }

    const existing = await this.repo.findMembership(userId, inv.organizationId);
    if (existing && existing.status === MembershipStatus.ACTIVE) {
      throw new AppError(ERROR_CODES.CONFLICT, 'You are already an active member');
    }

    await this.repo.upsertMembership({
      userId,
      organizationId: inv.organizationId,
      role: inv.role,
      status: MembershipStatus.ACTIVE,
    });
    await this.repo.incrementInvitationUse(inv.id);

    await this.repo.recordAuditLog({
      actorId: userId,
      organizationId: inv.organizationId,
      action: 'MEMBER_JOINED_BY_INVITE',
      entityType: 'OrganizationInvitation',
      entityId: inv.id,
    });

    return this.getOrganizationDetail(inv.organizationId, userId);
  }

  async requestToJoin(orgId: string, userId: string, message?: string): Promise<JoinRequestView> {
    const org = await this.repo.findById(orgId);
    if (!org || !org.isPublic || !org.isActive) {
      throw AppError.notFound('Public organization not found');
    }

    const existingMembership = await this.repo.findMembership(userId, orgId);
    if (existingMembership && existingMembership.status === MembershipStatus.ACTIVE) {
      throw new AppError(ERROR_CODES.CONFLICT, 'You are already an active member');
    }

    const pending = await this.repo.findPendingJoinRequest(orgId, userId);
    if (pending) {
      throw new AppError(ERROR_CODES.CONFLICT, 'You already have a pending join request');
    }

    const created = await this.repo.createJoinRequest({
      organizationId: orgId,
      userId,
      message: message ?? null,
    });

    return {
      id: created.id,
      organizationId: created.organizationId,
      userId: created.userId,
      fullName: 'Applicant',
      email: null,
      phone: null,
      message: created.message,
      status: created.status,
      reviewNote: created.reviewNote,
      createdAt: created.createdAt.toISOString(),
      reviewedAt: null,
    };
  }

  async listJoinRequests(
    orgId: string,
    actorId: string,
    actorSystemRole: SystemRole,
  ): Promise<JoinRequestView[]> {
    await this.requireOrgPermission(orgId, actorId, actorSystemRole, PERMISSIONS.MEMBER_MANAGE);
    return this.repo.listJoinRequests(orgId);
  }

  async reviewJoinRequest(
    orgId: string,
    actorId: string,
    actorSystemRole: SystemRole,
    requestId: string,
    input: ReviewJoinRequestInput,
  ): Promise<JoinRequestView[]> {
    await this.requireOrgPermission(orgId, actorId, actorSystemRole, PERMISSIONS.MEMBER_MANAGE);

    const joinReq = await this.repo.findJoinRequestById(requestId);
    if (!joinReq || joinReq.organizationId !== orgId) {
      throw AppError.notFound('Join request not found');
    }
    if (joinReq.status !== 'PENDING') {
      throw AppError.validation('Join request has already been reviewed');
    }

    const nextStatus = input.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    await this.repo.updateJoinRequest(requestId, {
      status: nextStatus,
      reviewedById: actorId,
      reviewNote: input.reviewNote ?? null,
      reviewedAt: new Date(),
    });

    if (input.decision === 'APPROVE') {
      await this.repo.upsertMembership({
        userId: joinReq.userId,
        organizationId: orgId,
        role: OrganizationRole.MEMBER,
        status: MembershipStatus.ACTIVE,
      });
    }

    await this.repo.recordAuditLog({
      actorId,
      organizationId: orgId,
      action: `JOIN_REQUEST_${nextStatus}`,
      entityType: 'JoinRequest',
      entityId: requestId,
    });

    return this.repo.listJoinRequests(orgId);
  }

  async leaveOrganization(orgId: string, userId: string): Promise<void> {
    const org = await this.repo.findById(orgId);
    if (!org) {
      throw AppError.notFound('Organization not found');
    }
    if (!org.allowSelfLeave) {
      throw AppError.forbidden('This organization does not permit self-service leaving');
    }

    const membership = await this.repo.findMembership(userId, orgId);
    if (!membership || membership.status !== MembershipStatus.ACTIVE) {
      throw AppError.notFound('Active membership not found');
    }

    if (membership.role === OrganizationRole.ADMIN) {
      const adminCount = await this.repo.countActiveAdmins(orgId);
      if (adminCount <= 1) {
        throw AppError.validation(
          'Assign another administrator before leaving the organization',
        );
      }
    }

    await this.repo.updateMembership(membership.id, { status: MembershipStatus.LEFT });
    await this.repo.recordAuditLog({
      actorId: userId,
      organizationId: orgId,
      action: 'MEMBER_LEFT',
      entityType: 'Membership',
      entityId: membership.id,
    });
  }
}
