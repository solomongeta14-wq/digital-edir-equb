import {
  ERROR_CODES,
  MembershipStatus,
  OrganizationType,
  type ContributionObligationView,
  type CreateSupportRequestInput,
  type EdirEventView,
  type EqubPayoutView,
  type ListNotificationsQuery,
  type ListTransactionsQuery,
  type MemberDashboardSummary,
  type MemberNotificationView,
  type OrganizationDetail,
  type OutstandingTotalByOrg,
  type PaginationMeta,
  type PaymentReceiptView,
  type PaymentTransactionView,
  type SubmitPaymentEvidenceInput,
  type SupportRequestView,
} from '@equb-edir/shared';
import { type IAuthRepository, PrismaAuthRepository } from '../repositories/auth.repository.js';
import {
  type IMemberRepository,
  PrismaMemberRepository,
} from '../repositories/member.repository.js';
import {
  type IOrganizationRepository,
  PrismaOrganizationRepository,
  toOrganizationDetail,
  toOrganizationSummary,
} from '../repositories/organization.repository.js';
import { AppError } from '../utils/errors.js';

export class MemberService {
  constructor(
    private readonly memberRepo: IMemberRepository = new PrismaMemberRepository(),
    private readonly orgRepo: IOrganizationRepository = new PrismaOrganizationRepository(),
    private readonly authRepo: IAuthRepository = new PrismaAuthRepository(),
  ) {}

  private computeProfileCompletion(user: {
    fullName: string;
    email: string | null;
    phone: string | null;
    address: string | null;
    profileImageUrl: string | null;
  }): number {
    const checks = [
      Boolean(user.fullName),
      Boolean(user.email),
      Boolean(user.phone),
      Boolean(user.address),
      Boolean(user.profileImageUrl),
    ];
    const completed = checks.filter(Boolean).length;
    return Math.round((completed / checks.length) * 100);
  }

  async getDashboardSummary(userId: string): Promise<MemberDashboardSummary> {
    const user = await this.authRepo.findUserById(userId);
    if (!user) {
      throw AppError.notFound('User not found');
    }

    const { items: orgRows } = await this.orgRepo.listUserOrganizations(userId, {
      page: 1,
      limit: 50,
    });

    // Only active or pending memberships on Dashboard Home
    const visibleOrgs = orgRows.filter(
      ({ membership }) =>
        membership.status === MembershipStatus.ACTIVE ||
        membership.status === MembershipStatus.PENDING,
    );

    const organizations = visibleOrgs.map(({ org, membership, memberCount }) =>
      toOrganizationSummary(org, {
        memberCount,
        myRole: membership.role,
        myStatus: membership.status,
      }),
    );

    const allObligations = await this.memberRepo.listUserObligations(userId);
    const upcomingObligations = allObligations.filter(
      (o) => o.status === 'PENDING' || o.status === 'LATE' || o.status === 'REJECTED',
    );

    const outstandingMap = new Map<string, OutstandingTotalByOrg>();
    for (const ob of upcomingObligations) {
      const existing = outstandingMap.get(ob.organizationId);
      if (existing) {
        existing.pendingCount += 1;
        existing.totalAmount += ob.amount;
      } else {
        outstandingMap.set(ob.organizationId, {
          organizationId: ob.organizationId,
          organizationName: ob.organizationName,
          currency: ob.currency,
          pendingCount: 1,
          totalAmount: ob.amount,
        });
      }
    }

    const activeEqubIds = visibleOrgs
      .filter(
        ({ org, membership }) =>
          org.type === OrganizationType.EQUB && membership.status === MembershipStatus.ACTIVE,
      )
      .map(({ org }) => org.id);

    let nextEqubPayout: EqubPayoutView | null = null;
    for (const equbId of activeEqubIds) {
      const payouts = await this.memberRepo.listPublishedPayouts(equbId);
      const upcoming = payouts.find((p) => !p.isReceived);
      if (upcoming) {
        nextEqubPayout = upcoming;
        break;
      }
    }

    const activeEdirIds = visibleOrgs
      .filter(
        ({ org, membership }) =>
          org.type === OrganizationType.EDIR && membership.status === MembershipStatus.ACTIVE,
      )
      .map(({ org }) => org.id);

    const upcomingEdirEvents = await this.memberRepo.listEdirEventsForOrgs(activeEdirIds, userId);

    const { items: recentTransactions } = await this.memberRepo.listUserPayments(userId, {
      page: 1,
      limit: 5,
    });

    const { items: recentNotifications, unreadCount } =
      await this.memberRepo.listUserNotifications(userId, {
        page: 1,
        limit: 5,
      });

    return {
      profileCompletionPercent: this.computeProfileCompletion(user),
      organizations,
      upcomingObligations,
      outstandingByOrg: Array.from(outstandingMap.values()),
      nextEqubPayout,
      upcomingEdirEvents,
      recentTransactions,
      unreadNotificationsCount: unreadCount,
      recentNotifications,
    };
  }

  async listMyObligations(
    userId: string,
    organizationId?: string,
  ): Promise<ContributionObligationView[]> {
    return this.memberRepo.listUserObligations(userId, organizationId);
  }

  async submitPaymentEvidence(
    userId: string,
    input: SubmitPaymentEvidenceInput,
  ): Promise<PaymentTransactionView> {
    const membership = await this.orgRepo.findMembership(userId, input.organizationId);
    if (!membership || membership.status !== MembershipStatus.ACTIVE) {
      throw AppError.forbidden('Active organization membership is required to submit payments');
    }

    const org = await this.orgRepo.findById(input.organizationId);
    if (!org) {
      throw AppError.notFound('Organization not found');
    }

    if (input.obligationId) {
      const ob = await this.memberRepo.findObligationById(input.obligationId);
      if (!ob || ob.userId !== userId || ob.organizationId !== input.organizationId) {
        throw AppError.notFound('Contribution obligation not found');
      }
      if (ob.status === 'CONFIRMED' || ob.status === 'WAIVED') {
        throw AppError.validation('Verified or waived obligations cannot be modified');
      }
    }

    const existingRef = await this.memberRepo.findPaymentByReference(
      input.organizationId,
      input.reference,
    );
    if (existingRef && !input.allowDuplicateOverride) {
      throw new AppError(
        ERROR_CODES.CONFLICT,
        'A payment with this reference already exists for this organization',
      );
    }

    const created = await this.memberRepo.createPaymentSubmission({
      organizationId: org.id,
      organizationName: org.name,
      userId,
      obligationId: input.obligationId ?? null,
      category: input.category,
      amount: input.amount,
      currency: (org.currency === 'USD' ? 'USD' : 'ETB') as 'ETB' | 'USD',
      method: input.method,
      reference: input.reference,
      evidenceUrl: input.evidenceUrl ?? null,
      paidAt: input.paidAt ? new Date(input.paidAt) : new Date(),
    });

    if (input.obligationId) {
      await this.memberRepo.updateObligationStatus(input.obligationId, 'SUBMITTED');
    }

    await this.memberRepo.createNotification({
      userId,
      organizationId: org.id,
      category: 'PAYMENT',
      title: 'Payment Evidence Submitted',
      message: `Your payment of ${input.amount} ${org.currency} (Ref: ${input.reference}) is pending verification.`,
    });

    return {
      id: created.id,
      obligationId: created.obligationId,
      organizationId: created.organizationId,
      organizationName: created.organizationName,
      category: created.category,
      amount: created.amount,
      currency: created.currency,
      method: created.method,
      reference: created.reference,
      evidenceUrl: created.evidenceUrl,
      status: created.status,
      rejectionReason: created.rejectionReason,
      paidAt: created.paidAt.toISOString(),
      verifiedAt: null,
      receiptNumber: null,
    };
  }

  async listMyPayments(
    userId: string,
    query: ListTransactionsQuery,
  ): Promise<{ items: PaymentTransactionView[]; meta: PaginationMeta }> {
    const { items, total } = await this.memberRepo.listUserPayments(userId, query);
    return {
      items,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async getPaymentReceipt(userId: string, paymentId: string): Promise<PaymentReceiptView> {
    const payment = await this.memberRepo.findPaymentById(paymentId);
    if (!payment) {
      throw AppError.notFound('Payment record not found');
    }
    if (payment.userId !== userId) {
      throw AppError.forbidden('You cannot access another member’s payment receipt');
    }
    if (payment.status !== 'CONFIRMED' || !payment.verifiedAt) {
      throw AppError.validation('Receipts are only available for confirmed payments');
    }

    const user = await this.authRepo.findUserById(userId);
    return {
      receiptNumber: payment.receiptNumber ?? `RCP-${payment.id.slice(0, 8).toUpperCase()}`,
      paymentId: payment.id,
      organizationName: payment.organizationName,
      memberName: user?.fullName ?? 'Member',
      category: payment.category,
      amount: payment.amount,
      currency: payment.currency,
      method: payment.method,
      reference: payment.reference,
      paidAt: payment.paidAt.toISOString(),
      verifiedAt: payment.verifiedAt.toISOString(),
    };
  }

  async getEqubMemberArea(
    userId: string,
    orgId: string,
  ): Promise<{
    organization: OrganizationDetail;
    obligations: ContributionObligationView[];
    publishedPayouts: EqubPayoutView[];
  }> {
    const membership = await this.orgRepo.findMembership(userId, orgId);
    if (!membership || membership.status !== MembershipStatus.ACTIVE) {
      throw AppError.forbidden('Active membership is required');
    }

    const org = await this.orgRepo.findById(orgId);
    if (!org || org.type !== OrganizationType.EQUB) {
      throw AppError.notFound('Equb organization not found');
    }

    const [obligations, publishedPayouts, memberCount] = await Promise.all([
      this.memberRepo.listUserObligations(userId, orgId),
      this.memberRepo.listPublishedPayouts(orgId),
      this.orgRepo.countActiveMembers(orgId),
    ]);

    return {
      organization: toOrganizationDetail(org, {
        memberCount,
        myRole: membership.role,
        myStatus: membership.status,
      }),
      obligations,
      publishedPayouts,
    };
  }

  async acknowledgePayout(userId: string, payoutId: string): Promise<EqubPayoutView> {
    const payout = await this.memberRepo.findPayoutById(payoutId);
    if (!payout || !payout.isPublished) {
      throw AppError.notFound('Published payout not found');
    }
    if (payout.recipientUserId !== userId) {
      throw AppError.forbidden('Only the payout recipient can acknowledge receipt');
    }
    return this.memberRepo.acknowledgePayout(payoutId);
  }

  async getEdirMemberArea(
    userId: string,
    orgId: string,
  ): Promise<{
    organization: OrganizationDetail;
    obligations: ContributionObligationView[];
    events: EdirEventView[];
    mySupportRequests: SupportRequestView[];
  }> {
    const membership = await this.orgRepo.findMembership(userId, orgId);
    if (!membership || membership.status !== MembershipStatus.ACTIVE) {
      throw AppError.forbidden('Active membership is required');
    }

    const org = await this.orgRepo.findById(orgId);
    if (!org || org.type !== OrganizationType.EDIR) {
      throw AppError.notFound('Edir organization not found');
    }

    const [obligations, events, mySupportRequests, memberCount] = await Promise.all([
      this.memberRepo.listUserObligations(userId, orgId),
      this.memberRepo.listEdirEventsForOrgs([orgId], userId),
      this.memberRepo.listUserSupportRequests(userId, orgId),
      this.orgRepo.countActiveMembers(orgId),
    ]);

    return {
      organization: toOrganizationDetail(org, {
        memberCount,
        myRole: membership.role,
        myStatus: membership.status,
      }),
      obligations,
      events,
      mySupportRequests,
    };
  }

  async rsvpToEvent(
    userId: string,
    eventId: string,
    status: 'GOING' | 'VOLUNTEER' | 'NOT_GOING',
  ): Promise<void> {
    const event = await this.memberRepo.findEdirEventById(eventId);
    if (!event || !event.isMemberVisible) {
      throw AppError.notFound('Event not found');
    }
    if (!event.allowRsvp) {
      throw AppError.validation('RSVP is disabled for this event');
    }
    const membership = await this.orgRepo.findMembership(userId, event.organizationId);
    if (!membership || membership.status !== MembershipStatus.ACTIVE) {
      throw AppError.forbidden('Active membership is required to RSVP');
    }

    await this.memberRepo.upsertEventRsvp(eventId, userId, status);
  }

  async submitSupportRequest(
    userId: string,
    orgId: string,
    input: CreateSupportRequestInput,
  ): Promise<SupportRequestView> {
    const membership = await this.orgRepo.findMembership(userId, orgId);
    if (!membership || membership.status !== MembershipStatus.ACTIVE) {
      throw AppError.forbidden('Active membership is required');
    }
    const org = await this.orgRepo.findById(orgId);
    if (!org || org.type !== OrganizationType.EDIR) {
      throw AppError.notFound('Edir organization not found');
    }

    return this.memberRepo.createSupportRequest({
      organizationId: orgId,
      userId,
      category: input.category,
      description: input.description,
    });
  }

  async listNotifications(
    userId: string,
    query: ListNotificationsQuery,
  ): Promise<{ items: MemberNotificationView[]; unreadCount: number; meta: PaginationMeta }> {
    const { items, total, unreadCount } = await this.memberRepo.listUserNotifications(
      userId,
      query,
    );
    return {
      items,
      unreadCount,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async markNotificationRead(userId: string, notificationId: string): Promise<void> {
    const notification = await this.memberRepo.findNotificationById(notificationId);
    if (!notification) {
      throw AppError.notFound('Notification not found');
    }
    if (notification.userId !== userId) {
      throw AppError.forbidden('You cannot modify another member’s notification');
    }
    await this.memberRepo.markNotificationRead(notificationId);
  }

  async markAllNotificationsRead(userId: string): Promise<void> {
    await this.memberRepo.markAllNotificationsRead(userId);
  }
}
