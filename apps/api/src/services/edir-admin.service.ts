import {
  ERROR_CODES,
  MembershipStatus,
  OrganizationType,
  PERMISSIONS,
  SystemRole,
  hasOrganizationPermission,
  type CreateEdirEventInput,
  type CreateHouseholdInput,
  type DistributeAssistanceInput,
  type EdirAdminOverview,
  type EdirEventView,
  type EdirSupportRequestAdminView,
  type HouseholdView,
  type ReviewSupportRequestInput,
} from '@equb-edir/shared';
import {
  type IEdirAdminRepository,
  PrismaEdirAdminRepository,
} from '../repositories/edir-admin.repository.js';
import {
  type IMemberRepository,
  PrismaMemberRepository,
} from '../repositories/member.repository.js';
import {
  type IOrganizationRepository,
  PrismaOrganizationRepository,
} from '../repositories/organization.repository.js';
import { AppError } from '../utils/errors.js';

export class EdirAdminService {
  constructor(
    private readonly edirRepo: IEdirAdminRepository = new PrismaEdirAdminRepository(),
    private readonly memberRepo: IMemberRepository = new PrismaMemberRepository(),
    private readonly orgRepo: IOrganizationRepository = new PrismaOrganizationRepository(),
  ) {}

  private async requireEdirPermission(
    orgId: string,
    actorId: string,
    systemRole: SystemRole,
    permission: (typeof PERMISSIONS)[keyof typeof PERMISSIONS],
  ) {
    const org = await this.orgRepo.findById(orgId);
    if (!org || org.type !== OrganizationType.EDIR) {
      throw AppError.notFound('Edir organization not found');
    }

    if (systemRole !== SystemRole.SUPER_ADMIN) {
      const membership = await this.orgRepo.findMembership(actorId, orgId);
      if (!membership || membership.status !== MembershipStatus.ACTIVE) {
        throw AppError.forbidden('Active Edir membership is required');
      }
      if (!hasOrganizationPermission(membership.role, permission)) {
        throw AppError.forbidden('You do not have permission for this Edir administration action');
      }
    }

    return org;
  }

  async getOverview(
    orgId: string,
    actorId: string,
    systemRole: SystemRole,
  ): Promise<EdirAdminOverview> {
    const org = await this.requireEdirPermission(
      orgId,
      actorId,
      systemRole,
      PERMISSIONS.EDIR_MANAGE_EVENTS,
    );

    const [activeMembersCount, households, events, supportRequests] = await Promise.all([
      this.orgRepo.countActiveMembers(orgId),
      this.edirRepo.listHouseholds(orgId),
      this.memberRepo.listEdirEventsForOrgs([orgId], actorId),
      this.edirRepo.listSupportRequests(orgId),
    ]);

    return {
      organizationId: org.id,
      organizationName: org.name,
      activeMembersCount,
      householdsCount: households.length,
      upcomingEventsCount: events.length,
      pendingSupportRequestsCount: supportRequests.filter(
        (r) => r.status === 'SUBMITTED' || r.status === 'UNDER_REVIEW',
      ).length,
      totalSupportDistributed: supportRequests.reduce(
        (sum, r) => sum + (r.distributedAmount ?? 0),
        0,
      ),
      currency: (org.currency === 'USD' ? 'USD' : 'ETB') as 'ETB' | 'USD',
      recentEvents: events.slice(0, 5),
    };
  }

  async createHousehold(
    orgId: string,
    actorId: string,
    systemRole: SystemRole,
    input: CreateHouseholdInput,
  ): Promise<HouseholdView> {
    await this.requireEdirPermission(orgId, actorId, systemRole, PERMISSIONS.MEMBER_MANAGE);
    return this.edirRepo.createHousehold({
      organizationId: orgId,
      headUserId: input.headUserId,
      householdName: input.householdName,
      memberCount: input.memberCount,
      emergencyContactName: input.emergencyContactName ?? null,
      emergencyContactPhone: input.emergencyContactPhone ?? null,
    });
  }

  async listHouseholds(
    orgId: string,
    actorId: string,
    systemRole: SystemRole,
  ): Promise<HouseholdView[]> {
    await this.requireEdirPermission(orgId, actorId, systemRole, PERMISSIONS.EDIR_MANAGE_EVENTS);
    return this.edirRepo.listHouseholds(orgId);
  }

  async createEvent(
    orgId: string,
    actorId: string,
    systemRole: SystemRole,
    input: CreateEdirEventInput,
  ): Promise<EdirEventView> {
    const org = await this.requireEdirPermission(
      orgId,
      actorId,
      systemRole,
      PERMISSIONS.EDIR_MANAGE_EVENTS,
    );

    const created = await this.edirRepo.createEvent({
      organizationId: orgId,
      organizationName: org.name,
      title: input.title,
      eventType: input.eventType,
      description: input.description,
      eventDate: new Date(input.eventDate),
      location: input.location ?? null,
      allowRsvp: input.allowRsvp,
      isMemberVisible: input.isMemberVisible,
    });

    await this.orgRepo.recordAuditLog({
      actorId,
      organizationId: orgId,
      action: 'EDIR_EVENT_CREATED',
      entityType: 'EdirEvent',
      entityId: created.id,
    });

    return created;
  }

  async listSupportRequests(
    orgId: string,
    actorId: string,
    systemRole: SystemRole,
  ): Promise<EdirSupportRequestAdminView[]> {
    await this.requireEdirPermission(orgId, actorId, systemRole, PERMISSIONS.EDIR_MANAGE_EVENTS);
    return this.edirRepo.listSupportRequests(orgId);
  }

  async reviewSupportRequest(
    orgId: string,
    requestId: string,
    actorId: string,
    systemRole: SystemRole,
    input: ReviewSupportRequestInput,
  ): Promise<EdirSupportRequestAdminView> {
    await this.requireEdirPermission(orgId, actorId, systemRole, PERMISSIONS.EDIR_MANAGE_EVENTS);
    const existing = await this.edirRepo.findSupportRequestById(requestId);
    if (!existing || existing.organizationId !== orgId) {
      throw AppError.notFound('Support request not found');
    }

    const updated = await this.edirRepo.updateSupportRequestReview({
      id: requestId,
      status: input.status,
      reviewNote: input.reviewNote ?? null,
    });

    await this.memberRepo.createNotification({
      userId: existing.userId,
      organizationId: orgId,
      category: 'EVENT',
      title: 'Support Request Updated',
      message: `Your assistance request status is now ${input.status}.`,
    });

    return updated;
  }

  async distributeAssistance(
    orgId: string,
    requestId: string,
    actorId: string,
    systemRole: SystemRole,
    input: DistributeAssistanceInput,
  ): Promise<EdirSupportRequestAdminView> {
    await this.requireEdirPermission(
      orgId,
      actorId,
      systemRole,
      PERMISSIONS.FINANCE_VERIFY_PAYMENT,
    );

    const existing = await this.edirRepo.findSupportRequestById(requestId);
    if (!existing || existing.organizationId !== orgId) {
      throw AppError.notFound('Support request not found');
    }
    if (existing.distributedAt) {
      throw new AppError(
        ERROR_CODES.CONFLICT,
        'Assistance has already been distributed for this request',
      );
    }
    if (existing.status !== 'APPROVED') {
      throw AppError.validation('Support request must be APPROVED before distributing assistance');
    }

    const updated = await this.edirRepo.markAssistanceDistributed({
      id: requestId,
      amount: input.amount,
    });

    await this.orgRepo.recordAuditLog({
      actorId,
      organizationId: orgId,
      action: 'EDIR_ASSISTANCE_DISTRIBUTED',
      entityType: 'SupportRequest',
      entityId: requestId,
      metadata: { amount: input.amount, reference: input.reference },
    });

    return updated;
  }
}
