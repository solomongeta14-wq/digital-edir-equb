import { randomUUID } from 'node:crypto';
import type {
  AnnouncementView,
  AuditLogView,
  MeetingRecordView,
  NotificationPreferencesView,
  OrganizationType,
  OrganizationVerificationView,
  PaymentIntentProvider,
  PaymentIntentStatus,
  PaymentIntentView,
  PlatformSupportTicketView,
  VerificationStatus,
} from '@equb-edir/shared';
import { prisma } from '../db/prisma.js';
import type { IAuthRepository } from './auth.repository.js';

export interface IPlatformRepository {
  createAnnouncement(input: {
    organizationId: string;
    title: string;
    body: string;
    audience: 'ALL_MEMBERS' | 'LEADERSHIP_ONLY';
    authorId: string;
    authorName: string;
  }): Promise<AnnouncementView>;
  listAnnouncements(organizationId: string, includeLeadership: boolean): Promise<AnnouncementView[]>;

  createMeeting(input: {
    organizationId: string;
    title: string;
    agenda: string;
    scheduledAt: Date;
    location: string | null;
    minutes: string | null;
    attendeesCount: number;
  }): Promise<MeetingRecordView>;
  listMeetings(organizationId: string): Promise<MeetingRecordView[]>;

  createPaymentIntent(input: {
    organizationId: string;
    userId: string;
    provider: PaymentIntentProvider;
    amount: number;
    currency: 'ETB' | 'USD';
    providerReference: string;
    checkoutUrl: string;
  }): Promise<PaymentIntentView>;
  findPaymentIntentByReference(
    providerReference: string,
  ): Promise<(PaymentIntentView & { lastEventId: string | null }) | null>;
  updatePaymentIntentStatus(input: {
    id: string;
    status: PaymentIntentStatus;
    eventId: string;
  }): Promise<PaymentIntentView>;
  listUserPaymentIntents(userId: string): Promise<PaymentIntentView[]>;

  getNotificationPreferences(userId: string): Promise<NotificationPreferencesView>;
  upsertNotificationPreferences(
    userId: string,
    prefs: Partial<NotificationPreferencesView>,
  ): Promise<NotificationPreferencesView>;

  submitOrgVerification(input: {
    organizationId: string;
    organizationName: string;
    organizationType: OrganizationType;
    evidenceRef: string;
  }): Promise<OrganizationVerificationView>;
  listOrgVerifications(): Promise<OrganizationVerificationView[]>;
  reviewOrgVerification(input: {
    id: string;
    status: VerificationStatus;
    reviewReason: string;
    reviewedById: string;
  }): Promise<OrganizationVerificationView>;

  createPlatformTicket(input: {
    requesterUserId: string;
    requesterName: string;
    organizationId: string | null;
    category: 'ACCESS' | 'GOVERNANCE' | 'PAYMENT_DISPUTE' | 'ABUSE' | 'OTHER';
    priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
    subject: string;
    description: string;
  }): Promise<PlatformSupportTicketView>;
  listPlatformTickets(requesterUserId?: string): Promise<PlatformSupportTicketView[]>;
  updatePlatformTicket(input: {
    id: string;
    status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
    assignedToId?: string;
    resolutionNote?: string | null;
  }): Promise<PlatformSupportTicketView>;

  getSuperAdminCounts(): Promise<{
    totalUsers: number;
    activeUsers: number;
    equbOrganizations: number;
    edirOrganizations: number;
    pendingVerifications: number;
    openSupportTickets: number;
    auditEventsCount: number;
  }>;
  listAuditLogs(limit?: number): Promise<AuditLogView[]>;
}

export class PrismaPlatformRepository implements IPlatformRepository {
  async createAnnouncement(input: {
    organizationId: string;
    title: string;
    body: string;
    audience: 'ALL_MEMBERS' | 'LEADERSHIP_ONLY';
    authorId: string;
    authorName: string;
  }): Promise<AnnouncementView> {
    const a = await prisma.announcement.create({
      data: {
        organizationId: input.organizationId,
        title: input.title,
        body: input.body,
        audience: input.audience,
        authorId: input.authorId,
      },
    });
    return {
      id: a.id,
      organizationId: a.organizationId,
      title: a.title,
      body: a.body,
      audience: a.audience as 'ALL_MEMBERS' | 'LEADERSHIP_ONLY',
      authorId: a.authorId,
      authorName: input.authorName,
      createdAt: a.createdAt.toISOString(),
    };
  }

  async listAnnouncements(
    organizationId: string,
    includeLeadership: boolean,
  ): Promise<AnnouncementView[]> {
    const rows = await prisma.announcement.findMany({
      where: {
        organizationId,
        ...(includeLeadership ? {} : { audience: 'ALL_MEMBERS' }),
      },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((a) => ({
      id: a.id,
      organizationId: a.organizationId,
      title: a.title,
      body: a.body,
      audience: a.audience as 'ALL_MEMBERS' | 'LEADERSHIP_ONLY',
      authorId: a.authorId,
      authorName: 'Secretary',
      createdAt: a.createdAt.toISOString(),
    }));
  }

  async createMeeting(input: {
    organizationId: string;
    title: string;
    agenda: string;
    scheduledAt: Date;
    location: string | null;
    minutes: string | null;
    attendeesCount: number;
  }): Promise<MeetingRecordView> {
    const m = await prisma.meetingRecord.create({ data: input });
    return {
      id: m.id,
      organizationId: m.organizationId,
      title: m.title,
      agenda: m.agenda,
      scheduledAt: m.scheduledAt.toISOString(),
      location: m.location,
      minutes: m.minutes,
      attendeesCount: m.attendeesCount,
      createdAt: m.createdAt.toISOString(),
    };
  }

  async listMeetings(organizationId: string): Promise<MeetingRecordView[]> {
    const rows = await prisma.meetingRecord.findMany({
      where: { organizationId },
      orderBy: { scheduledAt: 'desc' },
    });
    return rows.map((m) => ({
      id: m.id,
      organizationId: m.organizationId,
      title: m.title,
      agenda: m.agenda,
      scheduledAt: m.scheduledAt.toISOString(),
      location: m.location,
      minutes: m.minutes,
      attendeesCount: m.attendeesCount,
      createdAt: m.createdAt.toISOString(),
    }));
  }

  async createPaymentIntent(input: {
    organizationId: string;
    userId: string;
    provider: PaymentIntentProvider;
    amount: number;
    currency: 'ETB' | 'USD';
    providerReference: string;
    checkoutUrl: string;
  }): Promise<PaymentIntentView> {
    const pi = await prisma.paymentIntent.create({ data: input });
    return {
      id: pi.id,
      organizationId: pi.organizationId,
      userId: pi.userId,
      provider: pi.provider as PaymentIntentProvider,
      amount: pi.amount.toNumber(),
      currency: input.currency,
      providerReference: pi.providerReference,
      status: pi.status as PaymentIntentStatus,
      checkoutUrl: pi.checkoutUrl,
      createdAt: pi.createdAt.toISOString(),
      confirmedAt: pi.confirmedAt ? pi.confirmedAt.toISOString() : null,
    };
  }

  async findPaymentIntentByReference(providerReference: string) {
    const pi = await prisma.paymentIntent.findUnique({ where: { providerReference } });
    if (!pi) return null;
    return {
      id: pi.id,
      organizationId: pi.organizationId,
      userId: pi.userId,
      provider: pi.provider as PaymentIntentProvider,
      amount: pi.amount.toNumber(),
      currency: (pi.currency === 'USD' ? 'USD' : 'ETB') as 'ETB' | 'USD',
      providerReference: pi.providerReference,
      status: pi.status as PaymentIntentStatus,
      checkoutUrl: pi.checkoutUrl,
      lastEventId: pi.lastEventId,
      createdAt: pi.createdAt.toISOString(),
      confirmedAt: pi.confirmedAt ? pi.confirmedAt.toISOString() : null,
    };
  }

  async updatePaymentIntentStatus(input: {
    id: string;
    status: PaymentIntentStatus;
    eventId: string;
  }): Promise<PaymentIntentView> {
    const pi = await prisma.paymentIntent.update({
      where: { id: input.id },
      data: {
        status: input.status,
        lastEventId: input.eventId,
        ...(input.status === 'CONFIRMED' ? { confirmedAt: new Date() } : {}),
      },
    });
    return {
      id: pi.id,
      organizationId: pi.organizationId,
      userId: pi.userId,
      provider: pi.provider as PaymentIntentProvider,
      amount: pi.amount.toNumber(),
      currency: (pi.currency === 'USD' ? 'USD' : 'ETB') as 'ETB' | 'USD',
      providerReference: pi.providerReference,
      status: pi.status as PaymentIntentStatus,
      checkoutUrl: pi.checkoutUrl,
      createdAt: pi.createdAt.toISOString(),
      confirmedAt: pi.confirmedAt ? pi.confirmedAt.toISOString() : null,
    };
  }

  async listUserPaymentIntents(userId: string): Promise<PaymentIntentView[]> {
    const rows = await prisma.paymentIntent.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((pi) => ({
      id: pi.id,
      organizationId: pi.organizationId,
      userId: pi.userId,
      provider: pi.provider as PaymentIntentProvider,
      amount: pi.amount.toNumber(),
      currency: (pi.currency === 'USD' ? 'USD' : 'ETB') as 'ETB' | 'USD',
      providerReference: pi.providerReference,
      status: pi.status as PaymentIntentStatus,
      checkoutUrl: pi.checkoutUrl,
      createdAt: pi.createdAt.toISOString(),
      confirmedAt: pi.confirmedAt ? pi.confirmedAt.toISOString() : null,
    }));
  }

  async getNotificationPreferences(userId: string): Promise<NotificationPreferencesView> {
    const p = await prisma.notificationPreference.findUnique({ where: { userId } });
    return p
      ? { inAppEnabled: p.inAppEnabled, smsEnabled: p.smsEnabled, emailEnabled: p.emailEnabled }
      : { inAppEnabled: true, smsEnabled: false, emailEnabled: true };
  }

  async upsertNotificationPreferences(
    userId: string,
    prefs: Partial<NotificationPreferencesView>,
  ): Promise<NotificationPreferencesView> {
    const p = await prisma.notificationPreference.upsert({
      where: { userId },
      update: prefs,
      create: {
        userId,
        inAppEnabled: prefs.inAppEnabled ?? true,
        smsEnabled: prefs.smsEnabled ?? false,
        emailEnabled: prefs.emailEnabled ?? true,
      },
    });
    return { inAppEnabled: p.inAppEnabled, smsEnabled: p.smsEnabled, emailEnabled: p.emailEnabled };
  }

  async submitOrgVerification(input: {
    organizationId: string;
    organizationName: string;
    organizationType: OrganizationType;
    evidenceRef: string;
  }): Promise<OrganizationVerificationView> {
    const v = await prisma.organizationVerification.create({
      data: { organizationId: input.organizationId, evidenceRef: input.evidenceRef },
    });
    return {
      id: v.id,
      organizationId: v.organizationId,
      organizationName: input.organizationName,
      organizationType: input.organizationType,
      status: v.status as VerificationStatus,
      evidenceRef: v.evidenceRef,
      reviewReason: v.reviewReason,
      reviewedById: v.reviewedById,
      reviewedAt: null,
      createdAt: v.createdAt.toISOString(),
    };
  }

  async listOrgVerifications(): Promise<OrganizationVerificationView[]> {
    const rows = await prisma.organizationVerification.findMany({
      include: { organization: { select: { name: true, type: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((v) => ({
      id: v.id,
      organizationId: v.organizationId,
      organizationName: v.organization.name,
      organizationType: v.organization.type as OrganizationType,
      status: v.status as VerificationStatus,
      evidenceRef: v.evidenceRef,
      reviewReason: v.reviewReason,
      reviewedById: v.reviewedById,
      reviewedAt: v.reviewedAt ? v.reviewedAt.toISOString() : null,
      createdAt: v.createdAt.toISOString(),
    }));
  }

  async reviewOrgVerification(input: {
    id: string;
    status: VerificationStatus;
    reviewReason: string;
    reviewedById: string;
  }): Promise<OrganizationVerificationView> {
    const v = await prisma.organizationVerification.update({
      where: { id: input.id },
      data: {
        status: input.status,
        reviewReason: input.reviewReason,
        reviewedById: input.reviewedById,
        reviewedAt: new Date(),
      },
      include: { organization: { select: { name: true, type: true } } },
    });
    return {
      id: v.id,
      organizationId: v.organizationId,
      organizationName: v.organization.name,
      organizationType: v.organization.type as OrganizationType,
      status: v.status as VerificationStatus,
      evidenceRef: v.evidenceRef,
      reviewReason: v.reviewReason,
      reviewedById: v.reviewedById,
      reviewedAt: v.reviewedAt ? v.reviewedAt.toISOString() : null,
      createdAt: v.createdAt.toISOString(),
    };
  }

  async createPlatformTicket(input: {
    requesterUserId: string;
    requesterName: string;
    organizationId: string | null;
    category: 'ACCESS' | 'GOVERNANCE' | 'PAYMENT_DISPUTE' | 'ABUSE' | 'OTHER';
    priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
    subject: string;
    description: string;
  }): Promise<PlatformSupportTicketView> {
    const t = await prisma.platformSupportTicket.create({
      data: {
        requesterUserId: input.requesterUserId,
        organizationId: input.organizationId,
        category: input.category,
        priority: input.priority,
        subject: input.subject,
        description: input.description,
      },
    });
    return {
      id: t.id,
      requesterUserId: t.requesterUserId,
      requesterName: input.requesterName,
      organizationId: t.organizationId,
      category: t.category as PlatformSupportTicketView['category'],
      priority: t.priority as PlatformSupportTicketView['priority'],
      subject: t.subject,
      description: t.description,
      status: t.status as PlatformSupportTicketView['status'],
      assignedToId: t.assignedToId,
      resolutionNote: t.resolutionNote,
      createdAt: t.createdAt.toISOString(),
      updatedAt: t.updatedAt.toISOString(),
    };
  }

  async listPlatformTickets(requesterUserId?: string): Promise<PlatformSupportTicketView[]> {
    const rows = await prisma.platformSupportTicket.findMany({
      where: requesterUserId ? { requesterUserId } : {},
      include: { requester: { select: { fullName: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((t) => ({
      id: t.id,
      requesterUserId: t.requesterUserId,
      requesterName: t.requester.fullName,
      organizationId: t.organizationId,
      category: t.category as PlatformSupportTicketView['category'],
      priority: t.priority as PlatformSupportTicketView['priority'],
      subject: t.subject,
      description: t.description,
      status: t.status as PlatformSupportTicketView['status'],
      assignedToId: t.assignedToId,
      resolutionNote: t.resolutionNote,
      createdAt: t.createdAt.toISOString(),
      updatedAt: t.updatedAt.toISOString(),
    }));
  }

  async updatePlatformTicket(input: {
    id: string;
    status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
    assignedToId?: string;
    resolutionNote?: string | null;
  }): Promise<PlatformSupportTicketView> {
    const t = await prisma.platformSupportTicket.update({
      where: { id: input.id },
      data: {
        status: input.status,
        ...(input.assignedToId ? { assignedToId: input.assignedToId } : {}),
        ...(input.resolutionNote !== undefined ? { resolutionNote: input.resolutionNote } : {}),
      },
      include: { requester: { select: { fullName: true } } },
    });
    return {
      id: t.id,
      requesterUserId: t.requesterUserId,
      requesterName: t.requester.fullName,
      organizationId: t.organizationId,
      category: t.category as PlatformSupportTicketView['category'],
      priority: t.priority as PlatformSupportTicketView['priority'],
      subject: t.subject,
      description: t.description,
      status: t.status as PlatformSupportTicketView['status'],
      assignedToId: t.assignedToId,
      resolutionNote: t.resolutionNote,
      createdAt: t.createdAt.toISOString(),
      updatedAt: t.updatedAt.toISOString(),
    };
  }

  async getSuperAdminCounts() {
    const [
      totalUsers,
      activeUsers,
      equbOrganizations,
      edirOrganizations,
      pendingVerifications,
      openSupportTickets,
      auditEventsCount,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { isActive: true } }),
      prisma.organization.count({ where: { type: 'EQUB' } }),
      prisma.organization.count({ where: { type: 'EDIR' } }),
      prisma.organizationVerification.count({ where: { status: { in: ['SUBMITTED', 'UNDER_REVIEW'] } } }),
      prisma.platformSupportTicket.count({ where: { status: { in: ['OPEN', 'IN_PROGRESS'] } } }),
      prisma.auditLog.count(),
    ]);
    return {
      totalUsers,
      activeUsers,
      equbOrganizations,
      edirOrganizations,
      pendingVerifications,
      openSupportTickets,
      auditEventsCount,
    };
  }

  async listAuditLogs(limit = 50): Promise<AuditLogView[]> {
    const rows = await prisma.auditLog.findMany({
      take: limit,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((l) => ({
      id: l.id,
      actorId: l.actorId,
      organizationId: l.organizationId,
      action: l.action,
      entityType: l.entityType,
      entityId: l.entityId,
      createdAt: l.createdAt.toISOString(),
    }));
  }
}

export class InMemoryPlatformRepository implements IPlatformRepository {
  public announcements = new Map<string, AnnouncementView>();
  public meetings = new Map<string, MeetingRecordView>();
  public paymentIntents = new Map<string, PaymentIntentView & { lastEventId: string | null }>();
  public notificationPrefs = new Map<string, NotificationPreferencesView>();
  public verifications = new Map<string, OrganizationVerificationView>();
  public tickets = new Map<string, PlatformSupportTicketView>();

  constructor(private readonly authRepo?: IAuthRepository) {}

  async createAnnouncement(input: {
    organizationId: string;
    title: string;
    body: string;
    audience: 'ALL_MEMBERS' | 'LEADERSHIP_ONLY';
    authorId: string;
    authorName: string;
  }): Promise<AnnouncementView> {
    const a: AnnouncementView = {
      id: randomUUID(),
      ...input,
      createdAt: new Date().toISOString(),
    };
    this.announcements.set(a.id, a);
    return a;
  }

  async listAnnouncements(
    organizationId: string,
    includeLeadership: boolean,
  ): Promise<AnnouncementView[]> {
    return Array.from(this.announcements.values()).filter(
      (a) =>
        a.organizationId === organizationId &&
        (includeLeadership || a.audience === 'ALL_MEMBERS'),
    );
  }

  async createMeeting(input: {
    organizationId: string;
    title: string;
    agenda: string;
    scheduledAt: Date;
    location: string | null;
    minutes: string | null;
    attendeesCount: number;
  }): Promise<MeetingRecordView> {
    const m: MeetingRecordView = {
      id: randomUUID(),
      organizationId: input.organizationId,
      title: input.title,
      agenda: input.agenda,
      scheduledAt: input.scheduledAt.toISOString(),
      location: input.location,
      minutes: input.minutes,
      attendeesCount: input.attendeesCount,
      createdAt: new Date().toISOString(),
    };
    this.meetings.set(m.id, m);
    return m;
  }

  async listMeetings(organizationId: string): Promise<MeetingRecordView[]> {
    return Array.from(this.meetings.values()).filter((m) => m.organizationId === organizationId);
  }

  async createPaymentIntent(input: {
    organizationId: string;
    userId: string;
    provider: PaymentIntentProvider;
    amount: number;
    currency: 'ETB' | 'USD';
    providerReference: string;
    checkoutUrl: string;
  }): Promise<PaymentIntentView> {
    const pi = {
      id: randomUUID(),
      ...input,
      status: 'INITIATED' as PaymentIntentStatus,
      lastEventId: null,
      createdAt: new Date().toISOString(),
      confirmedAt: null,
    };
    this.paymentIntents.set(pi.id, pi);
    const { lastEventId: _ignored, ...view } = pi;
    return view;
  }

  async findPaymentIntentByReference(providerReference: string) {
    for (const pi of this.paymentIntents.values()) {
      if (pi.providerReference === providerReference) return pi;
    }
    return null;
  }

  async updatePaymentIntentStatus(input: {
    id: string;
    status: PaymentIntentStatus;
    eventId: string;
  }): Promise<PaymentIntentView> {
    const pi = this.paymentIntents.get(input.id);
    if (!pi) throw new Error('Payment intent not found');
    const updated = {
      ...pi,
      status: input.status,
      lastEventId: input.eventId,
      confirmedAt: input.status === 'CONFIRMED' ? new Date().toISOString() : pi.confirmedAt,
    };
    this.paymentIntents.set(input.id, updated);
    const { lastEventId: _ignored, ...view } = updated;
    return view;
  }

  async listUserPaymentIntents(userId: string): Promise<PaymentIntentView[]> {
    return Array.from(this.paymentIntents.values())
      .filter((pi) => pi.userId === userId)
      .map(({ lastEventId: _ignored, ...view }) => view);
  }

  async getNotificationPreferences(userId: string): Promise<NotificationPreferencesView> {
    return (
      this.notificationPrefs.get(userId) ?? {
        inAppEnabled: true,
        smsEnabled: false,
        emailEnabled: true,
      }
    );
  }

  async upsertNotificationPreferences(
    userId: string,
    prefs: Partial<NotificationPreferencesView>,
  ): Promise<NotificationPreferencesView> {
    const current = await this.getNotificationPreferences(userId);
    const next = { ...current, ...prefs };
    this.notificationPrefs.set(userId, next);
    return next;
  }

  async submitOrgVerification(input: {
    organizationId: string;
    organizationName: string;
    organizationType: OrganizationType;
    evidenceRef: string;
  }): Promise<OrganizationVerificationView> {
    const v: OrganizationVerificationView = {
      id: randomUUID(),
      organizationId: input.organizationId,
      organizationName: input.organizationName,
      organizationType: input.organizationType,
      status: 'SUBMITTED',
      evidenceRef: input.evidenceRef,
      reviewReason: null,
      reviewedById: null,
      reviewedAt: null,
      createdAt: new Date().toISOString(),
    };
    this.verifications.set(v.id, v);
    return v;
  }

  async listOrgVerifications(): Promise<OrganizationVerificationView[]> {
    return Array.from(this.verifications.values());
  }

  async reviewOrgVerification(input: {
    id: string;
    status: VerificationStatus;
    reviewReason: string;
    reviewedById: string;
  }): Promise<OrganizationVerificationView> {
    const v = this.verifications.get(input.id);
    if (!v) throw new Error('Verification not found');
    const updated: OrganizationVerificationView = {
      ...v,
      status: input.status,
      reviewReason: input.reviewReason,
      reviewedById: input.reviewedById,
      reviewedAt: new Date().toISOString(),
    };
    this.verifications.set(input.id, updated);
    return updated;
  }

  async createPlatformTicket(input: {
    requesterUserId: string;
    requesterName: string;
    organizationId: string | null;
    category: 'ACCESS' | 'GOVERNANCE' | 'PAYMENT_DISPUTE' | 'ABUSE' | 'OTHER';
    priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
    subject: string;
    description: string;
  }): Promise<PlatformSupportTicketView> {
    const now = new Date().toISOString();
    const t: PlatformSupportTicketView = {
      id: randomUUID(),
      ...input,
      status: 'OPEN',
      assignedToId: null,
      resolutionNote: null,
      createdAt: now,
      updatedAt: now,
    };
    this.tickets.set(t.id, t);
    return t;
  }

  async listPlatformTickets(requesterUserId?: string): Promise<PlatformSupportTicketView[]> {
    const all = Array.from(this.tickets.values());
    return requesterUserId ? all.filter((t) => t.requesterUserId === requesterUserId) : all;
  }

  async updatePlatformTicket(input: {
    id: string;
    status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
    assignedToId?: string;
    resolutionNote?: string | null;
  }): Promise<PlatformSupportTicketView> {
    const t = this.tickets.get(input.id);
    if (!t) throw new Error('Ticket not found');
    const updated: PlatformSupportTicketView = {
      ...t,
      status: input.status,
      assignedToId: input.assignedToId ?? t.assignedToId,
      resolutionNote: input.resolutionNote !== undefined ? input.resolutionNote : t.resolutionNote,
      updatedAt: new Date().toISOString(),
    };
    this.tickets.set(input.id, updated);
    return updated;
  }

  async getSuperAdminCounts() {
    const users = this.authRepo ? (await this.authRepo.listUsers({ page: 1, limit: 1000 })).items : [];
    return {
      totalUsers: users.length,
      activeUsers: users.filter((u) => u.isActive).length,
      equbOrganizations: 0,
      edirOrganizations: 0,
      pendingVerifications: Array.from(this.verifications.values()).filter(
        (v) => v.status === 'SUBMITTED' || v.status === 'UNDER_REVIEW',
      ).length,
      openSupportTickets: Array.from(this.tickets.values()).filter(
        (t) => t.status === 'OPEN' || t.status === 'IN_PROGRESS',
      ).length,
      auditEventsCount: 0,
    };
  }

  async listAuditLogs(): Promise<AuditLogView[]> {
    return [];
  }
}
