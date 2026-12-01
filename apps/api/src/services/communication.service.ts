import {
  MembershipStatus,
  OrganizationRole,
  PERMISSIONS,
  SystemRole,
  hasOrganizationPermission,
  type AnnouncementView,
  type CreateAnnouncementInput,
  type CreateMeetingInput,
  type MeetingRecordView,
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

export class CommunicationService {
  constructor(
    private readonly platformRepo: IPlatformRepository = new PrismaPlatformRepository(),
    private readonly orgRepo: IOrganizationRepository = new PrismaOrganizationRepository(),
    private readonly authRepo: IAuthRepository = new PrismaAuthRepository(),
  ) {}

  private async requireMembership(
    orgId: string,
    actorId: string,
    systemRole: SystemRole,
    requiredPermission?: (typeof PERMISSIONS)[keyof typeof PERMISSIONS],
  ) {
    const org = await this.orgRepo.findById(orgId);
    if (!org) throw AppError.notFound('Organization not found');

    if (systemRole === SystemRole.SUPER_ADMIN) {
      return { isLeadership: true };
    }

    const membership = await this.orgRepo.findMembership(actorId, orgId);
    if (!membership || membership.status !== MembershipStatus.ACTIVE) {
      throw AppError.forbidden('Active organization membership is required');
    }
    if (requiredPermission && !hasOrganizationPermission(membership.role, requiredPermission)) {
      throw AppError.forbidden('Insufficient permissions for this communication action');
    }

    const isLeadership = membership.role !== OrganizationRole.MEMBER;
    return { isLeadership };
  }

  async publishAnnouncement(
    orgId: string,
    actorId: string,
    systemRole: SystemRole,
    input: CreateAnnouncementInput,
  ): Promise<AnnouncementView> {
    await this.requireMembership(orgId, actorId, systemRole, PERMISSIONS.COMM_PUBLISH_NOTICE);
    const author = await this.authRepo.findUserById(actorId);
    return this.platformRepo.createAnnouncement({
      organizationId: orgId,
      title: input.title,
      body: input.body,
      audience: input.audience,
      authorId: actorId,
      authorName: author?.fullName ?? 'Secretary',
    });
  }

  async listAnnouncements(
    orgId: string,
    actorId: string,
    systemRole: SystemRole,
  ): Promise<AnnouncementView[]> {
    const { isLeadership } = await this.requireMembership(orgId, actorId, systemRole);
    return this.platformRepo.listAnnouncements(orgId, isLeadership);
  }

  async createMeeting(
    orgId: string,
    actorId: string,
    systemRole: SystemRole,
    input: CreateMeetingInput,
  ): Promise<MeetingRecordView> {
    await this.requireMembership(orgId, actorId, systemRole, PERMISSIONS.COMM_PUBLISH_NOTICE);
    return this.platformRepo.createMeeting({
      organizationId: orgId,
      title: input.title,
      agenda: input.agenda,
      scheduledAt: new Date(input.scheduledAt),
      location: input.location ?? null,
      minutes: input.minutes ?? null,
      attendeesCount: input.attendeesCount,
    });
  }

  async listMeetings(
    orgId: string,
    actorId: string,
    systemRole: SystemRole,
  ): Promise<MeetingRecordView[]> {
    await this.requireMembership(orgId, actorId, systemRole);
    return this.platformRepo.listMeetings(orgId);
  }
}
