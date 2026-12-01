import { randomInt } from 'node:crypto';
import {
  ERROR_CODES,
  MembershipStatus,
  OrganizationType,
  PERMISSIONS,
  SystemRole,
  hasOrganizationPermission,
  type CompleteEqubPayoutInput,
  type ConductLotteryInput,
  type CreateEqubCycleInput,
  type EqubAdminOverview,
  type EqubCycleView,
  type EqubLotteryDrawView,
  type EqubPaymentVerificationItem,
  type EqubPayoutMethod,
  type EqubPayoutView,
  type VerifyPaymentInput,
} from '@equb-edir/shared';
import {
  type IEqubAdminRepository,
  PrismaEqubAdminRepository,
} from '../repositories/equb-admin.repository.js';
import {
  type IMemberRepository,
  PrismaMemberRepository,
} from '../repositories/member.repository.js';
import {
  type IOrganizationRepository,
  PrismaOrganizationRepository,
} from '../repositories/organization.repository.js';
import { AppError } from '../utils/errors.js';

export class EqubAdminService {
  constructor(
    private readonly equbRepo: IEqubAdminRepository = new PrismaEqubAdminRepository(),
    private readonly memberRepo: IMemberRepository = new PrismaMemberRepository(),
    private readonly orgRepo: IOrganizationRepository = new PrismaOrganizationRepository(),
  ) {}

  private async requireEqubPermission(
    orgId: string,
    actorId: string,
    systemRole: SystemRole,
    permission: (typeof PERMISSIONS)[keyof typeof PERMISSIONS],
  ) {
    const org = await this.orgRepo.findById(orgId);
    if (!org || org.type !== OrganizationType.EQUB) {
      throw AppError.notFound('Equb organization not found');
    }

    if (systemRole !== SystemRole.SUPER_ADMIN) {
      const membership = await this.orgRepo.findMembership(actorId, orgId);
      if (!membership || membership.status !== MembershipStatus.ACTIVE) {
        throw AppError.forbidden('Active Equb membership is required');
      }
      if (!hasOrganizationPermission(membership.role, permission)) {
        throw AppError.forbidden('You do not have permission for this Equb administration action');
      }
    }

    return org;
  }

  async getOverview(
    orgId: string,
    actorId: string,
    systemRole: SystemRole,
  ): Promise<EqubAdminOverview> {
    const org = await this.requireEqubPermission(
      orgId,
      actorId,
      systemRole,
      PERMISSIONS.FINANCE_VIEW_LEDGER,
    );

    const [activeMembersCount, joinRequests, cycles, obStats, queue, payouts] = await Promise.all([
      this.orgRepo.countActiveMembers(orgId),
      this.orgRepo.listJoinRequests(orgId),
      this.equbRepo.listCycles(orgId),
      this.equbRepo.getObligationStats(orgId),
      this.equbRepo.listVerificationQueue(orgId),
      this.equbRepo.listAllPayouts(orgId),
    ]);

    const pendingJoinRequestsCount = joinRequests.filter((r) => r.status === 'PENDING').length;
    const outstandingAmount = Math.max(0, obStats.expectedTotal - obStats.confirmedTotal);
    const completionRatePercent =
      obStats.expectedTotal > 0
        ? Math.round((obStats.confirmedTotal / obStats.expectedTotal) * 100)
        : 0;
    const pendingVerificationsCount = queue.filter((p) => p.status === 'SUBMITTED').length;
    const remainingPayouts = payouts.filter((p) => !p.isReceived);

    return {
      organizationId: org.id,
      organizationName: org.name,
      payoutMethod: 'LOTTERY' as EqubPayoutMethod,
      activeMembersCount,
      pendingJoinRequestsCount,
      currentCycleNumber: cycles[0]?.cycleNumber ?? 0,
      expectedCollection: obStats.expectedTotal,
      confirmedCollection: obStats.confirmedTotal,
      outstandingAmount,
      completionRatePercent,
      latePaymentsCount: obStats.lateCount,
      pendingVerificationsCount,
      nextPublishedPayout: remainingPayouts.find((p) => p.isPublished) ?? null,
      remainingPayoutsCount: remainingPayouts.length,
    };
  }

  async createCycle(
    orgId: string,
    actorId: string,
    systemRole: SystemRole,
    input: CreateEqubCycleInput,
  ): Promise<EqubCycleView> {
    const org = await this.requireEqubPermission(
      orgId,
      actorId,
      systemRole,
      PERMISSIONS.ORG_UPDATE,
    );

    const existing = await this.equbRepo.findCycleByNumber(orgId, input.cycleNumber);
    if (existing) {
      throw new AppError(
        ERROR_CODES.CONFLICT,
        `Cycle ${input.cycleNumber} already exists for this Equb`,
      );
    }

    const members = await this.orgRepo.listMembers(orgId);
    const activeMemberIds = members
      .filter((m) => m.status === MembershipStatus.ACTIVE)
      .map((m) => m.userId);

    const cycle = await this.equbRepo.createCycleWithObligations({
      organizationId: orgId,
      cycleNumber: input.cycleNumber,
      label: input.label,
      dueDate: new Date(input.dueDate),
      expectedAmountPerMember: input.expectedAmountPerMember,
      currency: (org.currency === 'USD' ? 'USD' : 'ETB') as 'ETB' | 'USD',
      memberUserIds: activeMemberIds,
      organizationName: org.name,
    });

    await this.orgRepo.recordAuditLog({
      actorId,
      organizationId: orgId,
      action: 'EQUB_CYCLE_CREATED',
      entityType: 'EqubCycle',
      entityId: cycle.id,
      metadata: { cycleNumber: input.cycleNumber, obligationsGenerated: activeMemberIds.length },
    });

    return cycle;
  }

  async listCycles(
    orgId: string,
    actorId: string,
    systemRole: SystemRole,
  ): Promise<EqubCycleView[]> {
    await this.requireEqubPermission(orgId, actorId, systemRole, PERMISSIONS.FINANCE_VIEW_LEDGER);
    return this.equbRepo.listCycles(orgId);
  }

  async listVerificationQueue(
    orgId: string,
    actorId: string,
    systemRole: SystemRole,
  ): Promise<EqubPaymentVerificationItem[]> {
    await this.requireEqubPermission(
      orgId,
      actorId,
      systemRole,
      PERMISSIONS.FINANCE_VERIFY_PAYMENT,
    );
    return this.equbRepo.listVerificationQueue(orgId);
  }

  async verifyPayment(
    orgId: string,
    paymentId: string,
    actorId: string,
    systemRole: SystemRole,
    input: VerifyPaymentInput,
  ): Promise<void> {
    await this.requireEqubPermission(
      orgId,
      actorId,
      systemRole,
      PERMISSIONS.FINANCE_VERIFY_PAYMENT,
    );

    const payment = await this.memberRepo.findPaymentById(paymentId);
    if (!payment || payment.organizationId !== orgId) {
      throw AppError.notFound('Payment submission not found');
    }
    if (payment.status === 'CONFIRMED') {
      throw AppError.validation('Payment has already been confirmed and cannot be altered');
    }

    const receiptNumber =
      input.decision === 'APPROVE'
        ? `RCP-${Date.now().toString(36).toUpperCase()}-${payment.id.slice(0, 4).toUpperCase()}`
        : undefined;

    const result = await this.equbRepo.verifyPayment({
      paymentId,
      decision: input.decision,
      rejectionReason: input.rejectionReason,
      receiptNumber,
    });

    await this.memberRepo.createNotification({
      userId: result.userId,
      organizationId: orgId,
      category: 'PAYMENT',
      title: input.decision === 'APPROVE' ? 'Payment Confirmed' : 'Payment Rejected',
      message:
        input.decision === 'APPROVE'
          ? `Your payment of ${result.amount} ${result.currency} (Ref: ${result.reference}) is confirmed. Receipt: ${receiptNumber}`
          : `Your payment (Ref: ${result.reference}) was rejected: ${input.rejectionReason}`,
    });

    await this.orgRepo.recordAuditLog({
      actorId,
      organizationId: orgId,
      action: input.decision === 'APPROVE' ? 'PAYMENT_CONFIRMED' : 'PAYMENT_REJECTED',
      entityType: 'PaymentSubmission',
      entityId: paymentId,
      metadata: { receiptNumber, rejectionReason: input.rejectionReason },
    });
  }

  async conductLotteryDraw(
    orgId: string,
    actorId: string,
    systemRole: SystemRole,
    input: ConductLotteryInput,
  ): Promise<{ draw: EqubLotteryDrawView; payout: EqubPayoutView }> {
    const org = await this.requireEqubPermission(
      orgId,
      actorId,
      systemRole,
      PERMISSIONS.EQUB_MANAGE_LOTTERY,
    );

    const existingDraw = await this.equbRepo.findLotteryDrawByCycle(orgId, input.cycleNumber);
    if (existingDraw) {
      throw new AppError(
        ERROR_CODES.CONFLICT,
        `Lottery draw for cycle ${input.cycleNumber} has already been conducted`,
      );
    }

    const [members, previousWinners] = await Promise.all([
      this.orgRepo.listMembers(orgId),
      this.equbRepo.listPublishedWinnerIds(orgId),
    ]);

    const winnerSet = new Set(previousWinners);
    const eligible = members.filter(
      (m) => m.status === MembershipStatus.ACTIVE && !winnerSet.has(m.userId),
    );

    if (eligible.length === 0) {
      throw AppError.validation('No eligible active members remain for lottery draw');
    }

    const winnerIndex = randomInt(0, eligible.length);
    const winner = eligible[winnerIndex]!;

    const result = await this.equbRepo.createLotteryDrawAndPayout({
      organizationId: orgId,
      cycleNumber: input.cycleNumber,
      eligibleUserIds: eligible.map((m) => m.userId),
      winnerUserId: winner.userId,
      winnerName: winner.fullName,
      operatorUserId: actorId,
      witnesses: input.witnesses,
      notes: input.notes ?? null,
      scheduledDate: new Date(input.scheduledDate),
      payoutAmount: input.payoutAmount,
      currency: (org.currency === 'USD' ? 'USD' : 'ETB') as 'ETB' | 'USD',
    });

    await this.memberRepo.createNotification({
      userId: winner.userId,
      organizationId: orgId,
      category: 'PAYOUT',
      title: 'Equb Lottery Winner',
      message: `Congratulations! You were selected for Cycle ${input.cycleNumber} payout (${input.payoutAmount} ${org.currency}).`,
    });

    await this.orgRepo.recordAuditLog({
      actorId,
      organizationId: orgId,
      action: 'EQUB_LOTTERY_DRAWN',
      entityType: 'EqubLotteryDraw',
      entityId: result.draw.id,
      metadata: { cycleNumber: input.cycleNumber, winnerUserId: winner.userId },
    });

    return result;
  }

  async listLotteryDraws(
    orgId: string,
    actorId: string,
    systemRole: SystemRole,
  ): Promise<EqubLotteryDrawView[]> {
    await this.requireEqubPermission(orgId, actorId, systemRole, PERMISSIONS.FINANCE_VIEW_LEDGER);
    return this.equbRepo.listLotteryDraws(orgId);
  }

  async listPayouts(
    orgId: string,
    actorId: string,
    systemRole: SystemRole,
  ): Promise<EqubPayoutView[]> {
    await this.requireEqubPermission(orgId, actorId, systemRole, PERMISSIONS.FINANCE_VIEW_LEDGER);
    return this.equbRepo.listAllPayouts(orgId);
  }

  async completePayout(
    orgId: string,
    payoutId: string,
    actorId: string,
    systemRole: SystemRole,
    input: CompleteEqubPayoutInput,
  ): Promise<EqubPayoutView> {
    await this.requireEqubPermission(
      orgId,
      actorId,
      systemRole,
      PERMISSIONS.FINANCE_VERIFY_PAYMENT,
    );

    const payout = await this.memberRepo.findPayoutById(payoutId);
    if (!payout || payout.organizationId !== orgId) {
      throw AppError.notFound('Equb payout record not found');
    }
    if (payout.isReceived) {
      throw new AppError(ERROR_CODES.CONFLICT, 'Payout has already been marked complete');
    }

    const updated = await this.equbRepo.completePayout(payoutId);

    await this.orgRepo.recordAuditLog({
      actorId,
      organizationId: orgId,
      action: 'EQUB_PAYOUT_COMPLETED',
      entityType: 'EqubPayout',
      entityId: payoutId,
      metadata: {
        method: input.method,
        transactionReference: input.transactionReference,
      },
    });

    return updated;
  }
}
