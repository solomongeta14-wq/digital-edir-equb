import { randomUUID } from 'node:crypto';
import type {
  ContributionObligationStatus,
  ContributionObligationView,
  EdirEventView,
  EqubPayoutView,
  ListNotificationsQuery,
  ListTransactionsQuery,
  MemberNotificationView,
  NotificationCategory,
  PaymentMethod,
  PaymentTransactionView,
  SupportRequestView,
} from '@equb-edir/shared';
import { prisma } from '../db/prisma.js';
import type { IAuthRepository } from './auth.repository.js';
import type { IOrganizationRepository } from './organization.repository.js';

export interface StoredObligation {
  id: string;
  organizationId: string;
  organizationName: string;
  userId: string;
  cycleLabel: string;
  amount: number;
  currency: 'ETB' | 'USD';
  dueDate: Date;
  status: ContributionObligationStatus;
  notes: string | null;
}

export interface StoredPayment {
  id: string;
  organizationId: string;
  organizationName: string;
  userId: string;
  obligationId: string | null;
  category: string;
  amount: number;
  currency: 'ETB' | 'USD';
  method: PaymentMethod;
  reference: string;
  evidenceUrl: string | null;
  status: ContributionObligationStatus;
  rejectionReason: string | null;
  receiptNumber: string | null;
  paidAt: Date;
  verifiedAt: Date | null;
}

export interface StoredPayout {
  id: string;
  organizationId: string;
  recipientUserId: string;
  recipientName: string;
  cycleNumber: number;
  position: number;
  amount: number;
  currency: 'ETB' | 'USD';
  scheduledDate: Date;
  isPublished: boolean;
  isReceived: boolean;
  acknowledgedAt: Date | null;
}

export interface StoredEdirEvent {
  id: string;
  organizationId: string;
  organizationName: string;
  title: string;
  eventType: 'MEETING' | 'FUNERAL' | 'EMERGENCY' | 'ANNOUNCEMENT';
  description: string;
  eventDate: Date;
  location: string | null;
  allowRsvp: boolean;
  isMemberVisible: boolean;
}

export interface StoredSupportRequest {
  id: string;
  organizationId: string;
  userId: string;
  category: 'FUNERAL' | 'EMERGENCY' | 'MEDICAL' | 'OTHER';
  description: string;
  status: 'SUBMITTED' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'CLOSED';
  createdAt: Date;
  updatedAt: Date;
}

export interface StoredNotification {
  id: string;
  userId: string;
  organizationId: string | null;
  category: NotificationCategory;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: Date;
}

export interface IMemberRepository {
  listUserObligations(userId: string, organizationId?: string): Promise<ContributionObligationView[]>;
  findObligationById(id: string): Promise<StoredObligation | null>;
  updateObligationStatus(id: string, status: ContributionObligationStatus): Promise<void>;

  findPaymentById(id: string): Promise<StoredPayment | null>;
  findPaymentByReference(organizationId: string, reference: string): Promise<StoredPayment | null>;
  createPaymentSubmission(input: {
    organizationId: string;
    organizationName: string;
    userId: string;
    obligationId: string | null;
    category: string;
    amount: number;
    currency: 'ETB' | 'USD';
    method: PaymentMethod;
    reference: string;
    evidenceUrl: string | null;
    paidAt: Date;
  }): Promise<StoredPayment>;
  listUserPayments(
    userId: string,
    query: ListTransactionsQuery,
  ): Promise<{ items: PaymentTransactionView[]; total: number }>;

  listPublishedPayouts(organizationId: string): Promise<EqubPayoutView[]>;
  findPayoutById(id: string): Promise<StoredPayout | null>;
  acknowledgePayout(id: string): Promise<EqubPayoutView>;

  listEdirEventsForOrgs(
    organizationIds: string[],
    userId: string,
  ): Promise<EdirEventView[]>;
  findEdirEventById(eventId: string): Promise<StoredEdirEvent | null>;
  upsertEventRsvp(
    eventId: string,
    userId: string,
    status: 'GOING' | 'VOLUNTEER' | 'NOT_GOING',
  ): Promise<void>;

  createSupportRequest(input: {
    organizationId: string;
    userId: string;
    category: 'FUNERAL' | 'EMERGENCY' | 'MEDICAL' | 'OTHER';
    description: string;
  }): Promise<SupportRequestView>;
  listUserSupportRequests(userId: string, organizationId: string): Promise<SupportRequestView[]>;

  listUserNotifications(
    userId: string,
    query: ListNotificationsQuery,
  ): Promise<{ items: MemberNotificationView[]; total: number; unreadCount: number }>;
  findNotificationById(id: string): Promise<StoredNotification | null>;
  markNotificationRead(id: string): Promise<void>;
  markAllNotificationsRead(userId: string): Promise<void>;
  createNotification(input: {
    userId: string;
    organizationId?: string | null;
    category: NotificationCategory;
    title: string;
    message: string;
  }): Promise<MemberNotificationView>;
}

export class PrismaMemberRepository implements IMemberRepository {
  async listUserObligations(
    userId: string,
    organizationId?: string,
  ): Promise<ContributionObligationView[]> {
    const rows = await prisma.contributionObligation.findMany({
      where: { userId, ...(organizationId ? { organizationId } : {}) },
      include: { organization: { select: { name: true } } },
      orderBy: { dueDate: 'asc' },
    });
    return rows.map((r) => ({
      id: r.id,
      organizationId: r.organizationId,
      organizationName: r.organization.name,
      cycleLabel: r.cycleLabel,
      amount: r.amount,
      currency: (r.currency === 'USD' ? 'USD' : 'ETB') as 'ETB' | 'USD',
      dueDate: r.dueDate.toISOString(),
      status: r.status as ContributionObligationStatus,
      notes: r.notes,
    }));
  }

  async findObligationById(id: string): Promise<StoredObligation | null> {
    const r = await prisma.contributionObligation.findUnique({
      where: { id },
      include: { organization: { select: { name: true } } },
    });
    if (!r) return null;
    return {
      id: r.id,
      organizationId: r.organizationId,
      organizationName: r.organization.name,
      userId: r.userId,
      cycleLabel: r.cycleLabel,
      amount: r.amount,
      currency: (r.currency === 'USD' ? 'USD' : 'ETB') as 'ETB' | 'USD',
      dueDate: r.dueDate,
      status: r.status as ContributionObligationStatus,
      notes: r.notes,
    };
  }

  async updateObligationStatus(id: string, status: ContributionObligationStatus): Promise<void> {
    await prisma.contributionObligation.update({ where: { id }, data: { status } });
  }

  async findPaymentById(id: string): Promise<StoredPayment | null> {
    const p = await prisma.paymentSubmission.findUnique({
      where: { id },
      include: { organization: { select: { name: true } } },
    });
    if (!p) return null;
    return {
      id: p.id,
      organizationId: p.organizationId,
      organizationName: p.organization.name,
      userId: p.userId,
      obligationId: p.obligationId,
      category: p.category,
      amount: p.amount,
      currency: (p.currency === 'USD' ? 'USD' : 'ETB') as 'ETB' | 'USD',
      method: p.method as PaymentMethod,
      reference: p.reference,
      evidenceUrl: p.evidenceUrl,
      status: p.status as ContributionObligationStatus,
      rejectionReason: p.rejectionReason,
      receiptNumber: p.receiptNumber,
      paidAt: p.paidAt,
      verifiedAt: p.verifiedAt,
    };
  }

  async findPaymentByReference(
    organizationId: string,
    reference: string,
  ): Promise<StoredPayment | null> {
    const p = await prisma.paymentSubmission.findFirst({
      where: { organizationId, reference },
      include: { organization: { select: { name: true } } },
    });
    if (!p) return null;
    return {
      id: p.id,
      organizationId: p.organizationId,
      organizationName: p.organization.name,
      userId: p.userId,
      obligationId: p.obligationId,
      category: p.category,
      amount: p.amount,
      currency: (p.currency === 'USD' ? 'USD' : 'ETB') as 'ETB' | 'USD',
      method: p.method as PaymentMethod,
      reference: p.reference,
      evidenceUrl: p.evidenceUrl,
      status: p.status as ContributionObligationStatus,
      rejectionReason: p.rejectionReason,
      receiptNumber: p.receiptNumber,
      paidAt: p.paidAt,
      verifiedAt: p.verifiedAt,
    };
  }

  async createPaymentSubmission(input: {
    organizationId: string;
    organizationName: string;
    userId: string;
    obligationId: string | null;
    category: string;
    amount: number;
    currency: 'ETB' | 'USD';
    method: PaymentMethod;
    reference: string;
    evidenceUrl: string | null;
    paidAt: Date;
  }): Promise<StoredPayment> {
    const p = await prisma.paymentSubmission.create({
      data: {
        organizationId: input.organizationId,
        userId: input.userId,
        obligationId: input.obligationId,
        category: input.category,
        amount: input.amount,
        currency: input.currency,
        method: input.method,
        reference: input.reference,
        evidenceUrl: input.evidenceUrl,
        status: 'SUBMITTED',
        paidAt: input.paidAt,
      },
    });
    return {
      ...p,
      organizationName: input.organizationName,
      currency: input.currency,
      method: p.method as PaymentMethod,
      status: p.status as ContributionObligationStatus,
    };
  }

  async listUserPayments(
    userId: string,
    query: ListTransactionsQuery,
  ): Promise<{ items: PaymentTransactionView[]; total: number }> {
    const where = {
      userId,
      ...(query.organizationId ? { organizationId: query.organizationId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.category ? { category: query.category } : {}),
      ...(query.fromDate || query.toDate
        ? {
            paidAt: {
              ...(query.fromDate ? { gte: new Date(query.fromDate) } : {}),
              ...(query.toDate ? { lte: new Date(query.toDate) } : {}),
            },
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.paymentSubmission.findMany({
        where,
        include: { organization: { select: { name: true } } },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        orderBy: { paidAt: 'desc' },
      }),
      prisma.paymentSubmission.count({ where }),
    ]);

    return {
      items: rows.map((p) => ({
        id: p.id,
        obligationId: p.obligationId,
        organizationId: p.organizationId,
        organizationName: p.organization.name,
        category: p.category,
        amount: p.amount,
        currency: (p.currency === 'USD' ? 'USD' : 'ETB') as 'ETB' | 'USD',
        method: p.method as PaymentMethod,
        reference: p.reference,
        evidenceUrl: p.evidenceUrl,
        status: p.status as ContributionObligationStatus,
        rejectionReason: p.rejectionReason,
        paidAt: p.paidAt.toISOString(),
        verifiedAt: p.verifiedAt ? p.verifiedAt.toISOString() : null,
        receiptNumber: p.receiptNumber,
      })),
      total,
    };
  }

  async listPublishedPayouts(organizationId: string): Promise<EqubPayoutView[]> {
    const rows = await prisma.equbPayout.findMany({
      where: { organizationId, isPublished: true },
      include: { recipient: { select: { fullName: true } } },
      orderBy: { position: 'asc' },
    });
    return rows.map((r) => ({
      id: r.id,
      organizationId: r.organizationId,
      cycleNumber: r.cycleNumber,
      position: r.position,
      recipientUserId: r.recipientUserId,
      recipientName: r.recipient.fullName,
      amount: r.amount,
      currency: (r.currency === 'USD' ? 'USD' : 'ETB') as 'ETB' | 'USD',
      scheduledDate: r.scheduledDate.toISOString(),
      isPublished: r.isPublished,
      isReceived: r.isReceived,
      acknowledgedAt: r.acknowledgedAt ? r.acknowledgedAt.toISOString() : null,
    }));
  }

  async findPayoutById(id: string): Promise<StoredPayout | null> {
    const r = await prisma.equbPayout.findUnique({
      where: { id },
      include: { recipient: { select: { fullName: true } } },
    });
    if (!r) return null;
    return {
      id: r.id,
      organizationId: r.organizationId,
      recipientUserId: r.recipientUserId,
      recipientName: r.recipient.fullName,
      cycleNumber: r.cycleNumber,
      position: r.position,
      amount: r.amount,
      currency: (r.currency === 'USD' ? 'USD' : 'ETB') as 'ETB' | 'USD',
      scheduledDate: r.scheduledDate,
      isPublished: r.isPublished,
      isReceived: r.isReceived,
      acknowledgedAt: r.acknowledgedAt,
    };
  }

  async acknowledgePayout(id: string): Promise<EqubPayoutView> {
    const r = await prisma.equbPayout.update({
      where: { id },
      data: { isReceived: true, acknowledgedAt: new Date() },
      include: { recipient: { select: { fullName: true } } },
    });
    return {
      id: r.id,
      organizationId: r.organizationId,
      cycleNumber: r.cycleNumber,
      position: r.position,
      recipientUserId: r.recipientUserId,
      recipientName: r.recipient.fullName,
      amount: r.amount,
      currency: (r.currency === 'USD' ? 'USD' : 'ETB') as 'ETB' | 'USD',
      scheduledDate: r.scheduledDate.toISOString(),
      isPublished: r.isPublished,
      isReceived: r.isReceived,
      acknowledgedAt: r.acknowledgedAt ? r.acknowledgedAt.toISOString() : null,
    };
  }

  async listEdirEventsForOrgs(
    organizationIds: string[],
    userId: string,
  ): Promise<EdirEventView[]> {
    if (organizationIds.length === 0) return [];
    const rows = await prisma.edirEvent.findMany({
      where: { organizationId: { in: organizationIds }, isMemberVisible: true },
      include: {
        organization: { select: { name: true } },
        rsvps: { where: { userId }, select: { status: true } },
      },
      orderBy: { eventDate: 'asc' },
    });
    return rows.map((e) => ({
      id: e.id,
      organizationId: e.organizationId,
      organizationName: e.organization.name,
      title: e.title,
      eventType: e.eventType,
      description: e.description,
      eventDate: e.eventDate.toISOString(),
      location: e.location,
      allowRsvp: e.allowRsvp,
      myRsvpStatus: e.rsvps[0]?.status ?? null,
    }));
  }

  async findEdirEventById(eventId: string): Promise<StoredEdirEvent | null> {
    const e = await prisma.edirEvent.findUnique({
      where: { id: eventId },
      include: { organization: { select: { name: true } } },
    });
    if (!e) return null;
    return {
      id: e.id,
      organizationId: e.organizationId,
      organizationName: e.organization.name,
      title: e.title,
      eventType: e.eventType,
      description: e.description,
      eventDate: e.eventDate,
      location: e.location,
      allowRsvp: e.allowRsvp,
      isMemberVisible: e.isMemberVisible,
    };
  }

  async upsertEventRsvp(
    eventId: string,
    userId: string,
    status: 'GOING' | 'VOLUNTEER' | 'NOT_GOING',
  ): Promise<void> {
    await prisma.eventRsvp.upsert({
      where: { eventId_userId: { eventId, userId } },
      update: { status },
      create: { eventId, userId, status },
    });
  }

  async createSupportRequest(input: {
    organizationId: string;
    userId: string;
    category: 'FUNERAL' | 'EMERGENCY' | 'MEDICAL' | 'OTHER';
    description: string;
  }): Promise<SupportRequestView> {
    const r = await prisma.supportRequest.create({ data: input });
    return {
      id: r.id,
      organizationId: r.organizationId,
      category: r.category,
      description: r.description,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    };
  }

  async listUserSupportRequests(
    userId: string,
    organizationId: string,
  ): Promise<SupportRequestView[]> {
    const rows = await prisma.supportRequest.findMany({
      where: { userId, organizationId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r) => ({
      id: r.id,
      organizationId: r.organizationId,
      category: r.category,
      description: r.description,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    }));
  }

  async listUserNotifications(
    userId: string,
    query: ListNotificationsQuery,
  ): Promise<{ items: MemberNotificationView[]; total: number; unreadCount: number }> {
    const where = {
      userId,
      ...(query.category ? { category: query.category } : {}),
      ...(query.unreadOnly ? { isRead: false } : {}),
    };
    const [rows, total, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.notification.count({ where }),
      prisma.notification.count({ where: { userId, isRead: false } }),
    ]);

    return {
      items: rows.map((n) => ({
        id: n.id,
        category: n.category as NotificationCategory,
        title: n.title,
        message: n.message,
        organizationId: n.organizationId,
        isRead: n.isRead,
        createdAt: n.createdAt.toISOString(),
      })),
      total,
      unreadCount,
    };
  }

  async findNotificationById(id: string): Promise<StoredNotification | null> {
    return prisma.notification.findUnique({ where: { id } });
  }

  async markNotificationRead(id: string): Promise<void> {
    await prisma.notification.update({ where: { id }, data: { isRead: true } });
  }

  async markAllNotificationsRead(userId: string): Promise<void> {
    await prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
  }

  async createNotification(input: {
    userId: string;
    organizationId?: string | null;
    category: NotificationCategory;
    title: string;
    message: string;
  }): Promise<MemberNotificationView> {
    const n = await prisma.notification.create({
      data: {
        userId: input.userId,
        organizationId: input.organizationId ?? null,
        category: input.category,
        title: input.title,
        message: input.message,
      },
    });
    return {
      id: n.id,
      category: n.category as NotificationCategory,
      title: n.title,
      message: n.message,
      organizationId: n.organizationId,
      isRead: n.isRead,
      createdAt: n.createdAt.toISOString(),
    };
  }
}

export class InMemoryMemberRepository implements IMemberRepository {
  public obligations = new Map<string, StoredObligation>();
  public payments = new Map<string, StoredPayment>();
  public payouts = new Map<string, StoredPayout>();
  public events = new Map<string, StoredEdirEvent>();
  public rsvps = new Map<string, 'GOING' | 'VOLUNTEER' | 'NOT_GOING'>();
  public supportRequests = new Map<string, StoredSupportRequest>();
  public notifications = new Map<string, StoredNotification>();

  constructor(
    public readonly orgRepo?: IOrganizationRepository,
    public readonly authRepo?: IAuthRepository,
  ) {}

  async listUserObligations(
    userId: string,
    organizationId?: string,
  ): Promise<ContributionObligationView[]> {
    return Array.from(this.obligations.values())
      .filter((o) => o.userId === userId && (!organizationId || o.organizationId === organizationId))
      .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())
      .map((o) => ({
        id: o.id,
        organizationId: o.organizationId,
        organizationName: o.organizationName,
        cycleLabel: o.cycleLabel,
        amount: o.amount,
        currency: o.currency,
        dueDate: o.dueDate.toISOString(),
        status: o.status,
        notes: o.notes,
      }));
  }

  async findObligationById(id: string): Promise<StoredObligation | null> {
    return this.obligations.get(id) ?? null;
  }

  async updateObligationStatus(id: string, status: ContributionObligationStatus): Promise<void> {
    const existing = this.obligations.get(id);
    if (existing) {
      this.obligations.set(id, { ...existing, status });
    }
  }

  async findPaymentById(id: string): Promise<StoredPayment | null> {
    return this.payments.get(id) ?? null;
  }

  async findPaymentByReference(
    organizationId: string,
    reference: string,
  ): Promise<StoredPayment | null> {
    for (const p of this.payments.values()) {
      if (p.organizationId === organizationId && p.reference === reference) {
        return p;
      }
    }
    return null;
  }

  async createPaymentSubmission(input: {
    organizationId: string;
    organizationName: string;
    userId: string;
    obligationId: string | null;
    category: string;
    amount: number;
    currency: 'ETB' | 'USD';
    method: PaymentMethod;
    reference: string;
    evidenceUrl: string | null;
    paidAt: Date;
  }): Promise<StoredPayment> {
    const payment: StoredPayment = {
      id: randomUUID(),
      ...input,
      status: 'SUBMITTED',
      rejectionReason: null,
      receiptNumber: null,
      verifiedAt: null,
    };
    this.payments.set(payment.id, payment);
    return payment;
  }

  async listUserPayments(
    userId: string,
    query: ListTransactionsQuery,
  ): Promise<{ items: PaymentTransactionView[]; total: number }> {
    let list = Array.from(this.payments.values()).filter((p) => p.userId === userId);
    if (query.organizationId) list = list.filter((p) => p.organizationId === query.organizationId);
    if (query.status) list = list.filter((p) => p.status === query.status);
    if (query.category) list = list.filter((p) => p.category === query.category);
    if (query.fromDate) {
      const from = new Date(query.fromDate);
      list = list.filter((p) => p.paidAt >= from);
    }
    if (query.toDate) {
      const to = new Date(query.toDate);
      list = list.filter((p) => p.paidAt <= to);
    }
    list.sort((a, b) => b.paidAt.getTime() - a.paidAt.getTime());
    const start = (query.page - 1) * query.limit;
    const sliced = list.slice(start, start + query.limit);

    return {
      items: sliced.map((p) => ({
        id: p.id,
        obligationId: p.obligationId,
        organizationId: p.organizationId,
        organizationName: p.organizationName,
        category: p.category,
        amount: p.amount,
        currency: p.currency,
        method: p.method,
        reference: p.reference,
        evidenceUrl: p.evidenceUrl,
        status: p.status,
        rejectionReason: p.rejectionReason,
        paidAt: p.paidAt.toISOString(),
        verifiedAt: p.verifiedAt ? p.verifiedAt.toISOString() : null,
        receiptNumber: p.receiptNumber,
      })),
      total: list.length,
    };
  }

  async listPublishedPayouts(organizationId: string): Promise<EqubPayoutView[]> {
    return Array.from(this.payouts.values())
      .filter((p) => p.organizationId === organizationId && p.isPublished)
      .sort((a, b) => a.position - b.position)
      .map((r) => ({
        id: r.id,
        organizationId: r.organizationId,
        cycleNumber: r.cycleNumber,
        position: r.position,
        recipientUserId: r.recipientUserId,
        recipientName: r.recipientName,
        amount: r.amount,
        currency: r.currency,
        scheduledDate: r.scheduledDate.toISOString(),
        isPublished: r.isPublished,
        isReceived: r.isReceived,
        acknowledgedAt: r.acknowledgedAt ? r.acknowledgedAt.toISOString() : null,
      }));
  }

  async findPayoutById(id: string): Promise<StoredPayout | null> {
    return this.payouts.get(id) ?? null;
  }

  async acknowledgePayout(id: string): Promise<EqubPayoutView> {
    const r = this.payouts.get(id);
    if (!r) throw new Error('Payout not found');
    const updated: StoredPayout = { ...r, isReceived: true, acknowledgedAt: new Date() };
    this.payouts.set(id, updated);
    return {
      id: updated.id,
      organizationId: updated.organizationId,
      cycleNumber: updated.cycleNumber,
      position: updated.position,
      recipientUserId: updated.recipientUserId,
      recipientName: updated.recipientName,
      amount: updated.amount,
      currency: updated.currency,
      scheduledDate: updated.scheduledDate.toISOString(),
      isPublished: updated.isPublished,
      isReceived: updated.isReceived,
      acknowledgedAt: updated.acknowledgedAt ? updated.acknowledgedAt.toISOString() : null,
    };
  }

  async listEdirEventsForOrgs(
    organizationIds: string[],
    userId: string,
  ): Promise<EdirEventView[]> {
    return Array.from(this.events.values())
      .filter((e) => organizationIds.includes(e.organizationId) && e.isMemberVisible)
      .sort((a, b) => a.eventDate.getTime() - b.eventDate.getTime())
      .map((e) => ({
        id: e.id,
        organizationId: e.organizationId,
        organizationName: e.organizationName,
        title: e.title,
        eventType: e.eventType,
        description: e.description,
        eventDate: e.eventDate.toISOString(),
        location: e.location,
        allowRsvp: e.allowRsvp,
        myRsvpStatus: this.rsvps.get(`${e.id}:${userId}`) ?? null,
      }));
  }

  async findEdirEventById(eventId: string): Promise<StoredEdirEvent | null> {
    return this.events.get(eventId) ?? null;
  }

  async upsertEventRsvp(
    eventId: string,
    userId: string,
    status: 'GOING' | 'VOLUNTEER' | 'NOT_GOING',
  ): Promise<void> {
    this.rsvps.set(`${eventId}:${userId}`, status);
  }

  async createSupportRequest(input: {
    organizationId: string;
    userId: string;
    category: 'FUNERAL' | 'EMERGENCY' | 'MEDICAL' | 'OTHER';
    description: string;
  }): Promise<SupportRequestView> {
    const now = new Date();
    const req: StoredSupportRequest = {
      id: randomUUID(),
      ...input,
      status: 'SUBMITTED',
      createdAt: now,
      updatedAt: now,
    };
    this.supportRequests.set(req.id, req);
    return {
      id: req.id,
      organizationId: req.organizationId,
      category: req.category,
      description: req.description,
      status: req.status,
      createdAt: req.createdAt.toISOString(),
      updatedAt: req.updatedAt.toISOString(),
    };
  }

  async listUserSupportRequests(
    userId: string,
    organizationId: string,
  ): Promise<SupportRequestView[]> {
    return Array.from(this.supportRequests.values())
      .filter((r) => r.userId === userId && r.organizationId === organizationId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((r) => ({
        id: r.id,
        organizationId: r.organizationId,
        category: r.category,
        description: r.description,
        status: r.status,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      }));
  }

  async listUserNotifications(
    userId: string,
    query: ListNotificationsQuery,
  ): Promise<{ items: MemberNotificationView[]; total: number; unreadCount: number }> {
    const all = Array.from(this.notifications.values()).filter((n) => n.userId === userId);
    const unreadCount = all.filter((n) => !n.isRead).length;
    let filtered = all;
    if (query.category) filtered = filtered.filter((n) => n.category === query.category);
    if (query.unreadOnly) filtered = filtered.filter((n) => !n.isRead);
    filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const start = (query.page - 1) * query.limit;
    const sliced = filtered.slice(start, start + query.limit);

    return {
      items: sliced.map((n) => ({
        id: n.id,
        category: n.category,
        title: n.title,
        message: n.message,
        organizationId: n.organizationId,
        isRead: n.isRead,
        createdAt: n.createdAt.toISOString(),
      })),
      total: filtered.length,
      unreadCount,
    };
  }

  async findNotificationById(id: string): Promise<StoredNotification | null> {
    return this.notifications.get(id) ?? null;
  }

  async markNotificationRead(id: string): Promise<void> {
    const n = this.notifications.get(id);
    if (n) this.notifications.set(id, { ...n, isRead: true });
  }

  async markAllNotificationsRead(userId: string): Promise<void> {
    for (const [id, n] of this.notifications.entries()) {
      if (n.userId === userId && !n.isRead) {
        this.notifications.set(id, { ...n, isRead: true });
      }
    }
  }

  async createNotification(input: {
    userId: string;
    organizationId?: string | null;
    category: NotificationCategory;
    title: string;
    message: string;
  }): Promise<MemberNotificationView> {
    const n: StoredNotification = {
      id: randomUUID(),
      userId: input.userId,
      organizationId: input.organizationId ?? null,
      category: input.category,
      title: input.title,
      message: input.message,
      isRead: false,
      createdAt: new Date(),
    };
    this.notifications.set(n.id, n);
    return {
      id: n.id,
      category: n.category,
      title: n.title,
      message: n.message,
      organizationId: n.organizationId,
      isRead: n.isRead,
      createdAt: n.createdAt.toISOString(),
    };
  }
}
