import {
  MembershipStatus,
  OrganizationRole,
  SystemRole,
  type AuditLogView,
  type CreatePlatformTicketInput,
  type OrganizationVerificationView,
  type PlatformSupportTicketView,
  type ReviewOrgVerificationInput,
  type SuperAdminOverview,
  type UpdatePlatformTicketInput,
} from '@equb-edir/shared';
import { type IAuthRepository, PrismaAuthRepository } from '../repositories/auth.repository.js';
import {
  type IOrganizationRepository,
  PrismaOrganizationRepository,
} from '../repositories/organization.repository.js';
import {
  type IPlatformRepository,
  PrismaPlatformRepository,
} from '../repositories/platform.repository.js';
import { AppError } from '../utils/errors.js';

export class SuperAdminService {
  constructor(
    private readonly platformRepo: IPlatformRepository = new PrismaPlatformRepository(),
    private readonly orgRepo: IOrganizationRepository = new PrismaOrganizationRepository(),
    private readonly authRepo: IAuthRepository = new PrismaAuthRepository(),
  ) {}

  async getOverview(): Promise<SuperAdminOverview> {
    return this.platformRepo.getSuperAdminCounts();
  }

  async submitOrganizationVerification(
    orgId: string,
    actorId: string,
    evidenceRef: string,
  ): Promise<OrganizationVerificationView> {
    const org = await this.orgRepo.findById(orgId);
    if (!org) throw AppError.notFound('Organization not found');

    const membership = await this.orgRepo.findMembership(actorId, orgId);
    if (
      !membership ||
      membership.status !== MembershipStatus.ACTIVE ||
      membership.role !== OrganizationRole.ADMIN
    ) {
      throw AppError.forbidden('Only organization administrators can submit verification');
    }

    return this.platformRepo.submitOrgVerification({
      organizationId: org.id,
      organizationName: org.name,
      organizationType: org.type,
      evidenceRef,
    });
  }

  async listVerifications(): Promise<OrganizationVerificationView[]> {
    return this.platformRepo.listOrgVerifications();
  }

  async reviewVerification(
    verificationId: string,
    reviewerId: string,
    input: ReviewOrgVerificationInput,
  ): Promise<OrganizationVerificationView> {
    const updated = await this.platformRepo.reviewOrgVerification({
      id: verificationId,
      status: input.status,
      reviewReason: input.reviewReason,
      reviewedById: reviewerId,
    });

    await this.orgRepo.recordAuditLog({
      actorId: reviewerId,
      organizationId: updated.organizationId,
      action: `ORG_VERIFICATION_${input.status}`,
      entityType: 'OrganizationVerification',
      entityId: verificationId,
      metadata: { reason: input.reviewReason },
    });

    return updated;
  }

  async createTicket(
    requesterId: string,
    input: CreatePlatformTicketInput,
  ): Promise<PlatformSupportTicketView> {
    const user = await this.authRepo.findUserById(requesterId);
    return this.platformRepo.createPlatformTicket({
      requesterUserId: requesterId,
      requesterName: user?.fullName ?? 'User',
      organizationId: input.organizationId ?? null,
      category: input.category,
      priority: input.priority,
      subject: input.subject,
      description: input.description,
    });
  }

  async listTickets(
    actorId: string,
    systemRole: SystemRole,
  ): Promise<PlatformSupportTicketView[]> {
    return this.platformRepo.listPlatformTickets(
      systemRole === SystemRole.SUPER_ADMIN ? undefined : actorId,
    );
  }

  async updateTicket(
    ticketId: string,
    adminId: string,
    input: UpdatePlatformTicketInput,
  ): Promise<PlatformSupportTicketView> {
    const updated = await this.platformRepo.updatePlatformTicket({
      id: ticketId,
      status: input.status,
      assignedToId: adminId,
      resolutionNote: input.resolutionNote,
    });

    await this.orgRepo.recordAuditLog({
      actorId: adminId,
      organizationId: updated.organizationId,
      action: 'PLATFORM_TICKET_UPDATED',
      entityType: 'PlatformSupportTicket',
      entityId: ticketId,
      metadata: { status: input.status },
    });

    return updated;
  }

  async listAuditLogs(limit = 50): Promise<AuditLogView[]> {
    return this.platformRepo.listAuditLogs(limit);
  }
}
