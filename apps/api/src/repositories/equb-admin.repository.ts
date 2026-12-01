import { randomUUID } from 'node:crypto';
import type {
  ContributionObligationStatus,
  EqubCycleView,
  EqubLotteryDrawView,
  EqubPaymentVerificationItem,
  EqubPayoutView,
  PaymentMethod,
} from '@equb-edir/shared';
import { prisma } from '../db/prisma.js';
import type { InMemoryMemberRepository } from './member.repository.js';
import type { IOrganizationRepository } from './organization.repository.js';

export interface StoredEqubCycle {
  id: string;
  organizationId: string;
  cycleNumber: number;
  label: string;
  dueDate: Date;
  expectedAmountPerMember: number;
  currency: 'ETB' | 'USD';
  status: 'OPEN' | 'CLOSED';
  createdAt: Date;
}

export interface StoredLotteryDraw {
  id: string;
  organizationId: string;
  cycleNumber: number;
  algorithmVersion: string;
  eligibleUserIds: string[];
  winnerUserId: string;
  winnerName: string;
  operatorUserId: string;
  witnesses: string[];
  notes: string | null;
  drawnAt: Date;
}

export interface IEqubAdminRepository {
  findCycleByNumber(organizationId: string, cycleNumber: number): Promise<StoredEqubCycle | null>;
  createCycleWithObligations(input: {
    organizationId: string;
    cycleNumber: number;
    label: string;
    dueDate: Date;
    expectedAmountPerMember: number;
    currency: 'ETB' | 'USD';
    memberUserIds: string[];
    organizationName: string;
  }): Promise<EqubCycleView>;
  listCycles(organizationId: string): Promise<EqubCycleView[]>;
  getObligationStats(organizationId: string): Promise<{
    expectedTotal: number;
    confirmedTotal: number;
    lateCount: number;
  }>;

  listVerificationQueue(organizationId: string): Promise<EqubPaymentVerificationItem[]>;
  verifyPayment(input: {
    paymentId: string;
    decision: 'APPROVE' | 'REJECT';
    rejectionReason?: string;
    receiptNumber?: string;
  }): Promise<{ userId: string; amount: number; currency: string; reference: string }>;

  findLotteryDrawByCycle(
    organizationId: string,
    cycleNumber: number,
  ): Promise<StoredLotteryDraw | null>;
  listPublishedWinnerIds(organizationId: string): Promise<string[]>;
  createLotteryDrawAndPayout(input: {
    organizationId: string;
    cycleNumber: number;
    eligibleUserIds: string[];
    winnerUserId: string;
    winnerName: string;
    operatorUserId: string;
    witnesses: string[];
    notes: string | null;
    scheduledDate: Date;
    payoutAmount: number;
    currency: 'ETB' | 'USD';
  }): Promise<{ draw: EqubLotteryDrawView; payout: EqubPayoutView }>;
  listLotteryDraws(organizationId: string): Promise<EqubLotteryDrawView[]>;
  listAllPayouts(organizationId: string): Promise<EqubPayoutView[]>;
  completePayout(payoutId: string): Promise<EqubPayoutView>;
}

export class PrismaEqubAdminRepository implements IEqubAdminRepository {
  async findCycleByNumber(
    organizationId: string,
    cycleNumber: number,
  ): Promise<StoredEqubCycle | null> {
    const c = await prisma.equbCycle.findUnique({
      where: { organizationId_cycleNumber: { organizationId, cycleNumber } },
    });
    if (!c) return null;
    return {
      ...c,
      currency: (c.currency === 'USD' ? 'USD' : 'ETB') as 'ETB' | 'USD',
      status: c.status === 'CLOSED' ? 'CLOSED' : 'OPEN',
    };
  }

  async createCycleWithObligations(input: {
    organizationId: string;
    cycleNumber: number;
    label: string;
    dueDate: Date;
    expectedAmountPerMember: number;
    currency: 'ETB' | 'USD';
    memberUserIds: string[];
    organizationName: string;
  }): Promise<EqubCycleView> {
    const cycle = await prisma.$transaction(async (tx) => {
      const created = await tx.equbCycle.create({
        data: {
          organizationId: input.organizationId,
          cycleNumber: input.cycleNumber,
          label: input.label,
          dueDate: input.dueDate,
          expectedAmountPerMember: input.expectedAmountPerMember,
          currency: input.currency,
        },
      });

      if (input.memberUserIds.length > 0) {
        await tx.contributionObligation.createMany({
          data: input.memberUserIds.map((userId) => ({
            organizationId: input.organizationId,
            userId,
            cycleId: created.id,
            cycleLabel: input.label,
            amount: input.expectedAmountPerMember,
            currency: input.currency,
            dueDate: input.dueDate,
            status: 'PENDING',
          })),
          skipDuplicates: true,
        });
      }
      return created;
    });

    return {
      id: cycle.id,
      organizationId: cycle.organizationId,
      cycleNumber: cycle.cycleNumber,
      label: cycle.label,
      dueDate: cycle.dueDate.toISOString(),
      expectedAmountPerMember: cycle.expectedAmountPerMember,
      currency: input.currency,
      status: 'OPEN',
      obligationCount: input.memberUserIds.length,
      confirmedTotal: 0,
      createdAt: cycle.createdAt.toISOString(),
    };
  }

  async listCycles(organizationId: string): Promise<EqubCycleView[]> {
    const rows = await prisma.equbCycle.findMany({
      where: { organizationId },
      include: { obligations: { select: { amount: true, status: true } } },
      orderBy: { cycleNumber: 'desc' },
    });
    return rows.map((c) => ({
      id: c.id,
      organizationId: c.organizationId,
      cycleNumber: c.cycleNumber,
      label: c.label,
      dueDate: c.dueDate.toISOString(),
      expectedAmountPerMember: c.expectedAmountPerMember,
      currency: (c.currency === 'USD' ? 'USD' : 'ETB') as 'ETB' | 'USD',
      status: c.status === 'CLOSED' ? 'CLOSED' : 'OPEN',
      obligationCount: c.obligations.length,
      confirmedTotal: c.obligations
        .filter((o) => o.status === 'CONFIRMED')
        .reduce((sum, o) => sum + o.amount, 0),
      createdAt: c.createdAt.toISOString(),
    }));
  }

  async getObligationStats(organizationId: string): Promise<{
    expectedTotal: number;
    confirmedTotal: number;
    lateCount: number;
  }> {
    const rows = await prisma.contributionObligation.findMany({
      where: { organizationId },
      select: { amount: true, status: true },
    });
    return {
      expectedTotal: rows.reduce((s, r) => s + r.amount, 0),
      confirmedTotal: rows.filter((r) => r.status === 'CONFIRMED').reduce((s, r) => s + r.amount, 0),
      lateCount: rows.filter((r) => r.status === 'LATE').length,
    };
  }

  async listVerificationQueue(organizationId: string): Promise<EqubPaymentVerificationItem[]> {
    const rows = await prisma.paymentSubmission.findMany({
      where: { organizationId },
      include: { user: { select: { fullName: true } } },
      orderBy: { paidAt: 'desc' },
    });

    const refCounts = new Map<string, number>();
    for (const r of rows) {
      refCounts.set(r.reference, (refCounts.get(r.reference) ?? 0) + 1);
    }

    return rows.map((r) => ({
      id: r.id,
      organizationId: r.organizationId,
      userId: r.userId,
      memberName: r.user.fullName,
      obligationId: r.obligationId,
      amount: r.amount,
      currency: (r.currency === 'USD' ? 'USD' : 'ETB') as 'ETB' | 'USD',
      method: r.method as PaymentMethod,
      reference: r.reference,
      evidenceUrl: r.evidenceUrl,
      status: r.status,
      paidAt: r.paidAt.toISOString(),
      hasDuplicateReference: (refCounts.get(r.reference) ?? 0) > 1,
    }));
  }

  async verifyPayment(input: {
    paymentId: string;
    decision: 'APPROVE' | 'REJECT';
    rejectionReason?: string;
    receiptNumber?: string;
  }): Promise<{ userId: string; amount: number; currency: string; reference: string }> {
    return prisma.$transaction(async (tx) => {
      const nextStatus: ContributionObligationStatus =
        input.decision === 'APPROVE' ? 'CONFIRMED' : 'REJECTED';

      const updated = await tx.paymentSubmission.update({
        where: { id: input.paymentId },
        data: {
          status: nextStatus,
          ...(input.decision === 'APPROVE'
            ? { verifiedAt: new Date(), receiptNumber: input.receiptNumber, rejectionReason: null }
            : { rejectionReason: input.rejectionReason ?? 'Rejected by verifier' }),
        },
      });

      if (updated.obligationId) {
        await tx.contributionObligation.update({
          where: { id: updated.obligationId },
          data: { status: nextStatus },
        });
      }

      return {
        userId: updated.userId,
        amount: updated.amount,
        currency: updated.currency,
        reference: updated.reference,
      };
    });
  }

  async findLotteryDrawByCycle(
    organizationId: string,
    cycleNumber: number,
  ): Promise<StoredLotteryDraw | null> {
    const draw = await prisma.equbLotteryDraw.findUnique({
      where: { organizationId_cycleNumber: { organizationId, cycleNumber } },
    });
    if (!draw) return null;
    const winner = await prisma.user.findUnique({
      where: { id: draw.winnerUserId },
      select: { fullName: true },
    });
    return {
      id: draw.id,
      organizationId: draw.organizationId,
      cycleNumber: draw.cycleNumber,
      algorithmVersion: draw.algorithmVersion,
      eligibleUserIds: draw.eligibleUserIds as string[],
      winnerUserId: draw.winnerUserId,
      winnerName: winner?.fullName ?? 'Winner',
      operatorUserId: draw.operatorUserId,
      witnesses: draw.witnesses as string[],
      notes: draw.notes,
      drawnAt: draw.drawnAt,
    };
  }

  async listPublishedWinnerIds(organizationId: string): Promise<string[]> {
    const rows = await prisma.equbPayout.findMany({
      where: { organizationId, isPublished: true },
      select: { recipientUserId: true },
    });
    return rows.map((r) => r.recipientUserId);
  }

  async createLotteryDrawAndPayout(input: {
    organizationId: string;
    cycleNumber: number;
    eligibleUserIds: string[];
    winnerUserId: string;
    winnerName: string;
    operatorUserId: string;
    witnesses: string[];
    notes: string | null;
    scheduledDate: Date;
    payoutAmount: number;
    currency: 'ETB' | 'USD';
  }): Promise<{ draw: EqubLotteryDrawView; payout: EqubPayoutView }> {
    const { draw, payout } = await prisma.$transaction(async (tx) => {
      const createdDraw = await tx.equbLotteryDraw.create({
        data: {
          organizationId: input.organizationId,
          cycleNumber: input.cycleNumber,
          eligibleUserIds: input.eligibleUserIds,
          winnerUserId: input.winnerUserId,
          operatorUserId: input.operatorUserId,
          witnesses: input.witnesses,
          notes: input.notes,
        },
      });

      const createdPayout = await tx.equbPayout.create({
        data: {
          organizationId: input.organizationId,
          recipientUserId: input.winnerUserId,
          cycleNumber: input.cycleNumber,
          position: input.cycleNumber,
          amount: input.payoutAmount,
          currency: input.currency,
          scheduledDate: input.scheduledDate,
          isPublished: true,
        },
      });

      return { draw: createdDraw, payout: createdPayout };
    });

    return {
      draw: {
        id: draw.id,
        organizationId: draw.organizationId,
        cycleNumber: draw.cycleNumber,
        algorithmVersion: draw.algorithmVersion,
        eligibleUserIds: input.eligibleUserIds,
        winnerUserId: input.winnerUserId,
        winnerName: input.winnerName,
        operatorUserId: input.operatorUserId,
        witnesses: input.witnesses,
        notes: input.notes,
        drawnAt: draw.drawnAt.toISOString(),
      },
      payout: {
        id: payout.id,
        organizationId: payout.organizationId,
        cycleNumber: payout.cycleNumber,
        position: payout.position,
        recipientUserId: payout.recipientUserId,
        recipientName: input.winnerName,
        amount: payout.amount,
        currency: input.currency,
        scheduledDate: payout.scheduledDate.toISOString(),
        isPublished: payout.isPublished,
        isReceived: payout.isReceived,
        acknowledgedAt: null,
      },
    };
  }

  async listLotteryDraws(organizationId: string): Promise<EqubLotteryDrawView[]> {
    const rows = await prisma.equbLotteryDraw.findMany({
      where: { organizationId },
      orderBy: { cycleNumber: 'desc' },
    });
    const users = await prisma.user.findMany({
      where: { id: { in: rows.map((r) => r.winnerUserId) } },
      select: { id: true, fullName: true },
    });
    const nameMap = new Map(users.map((u) => [u.id, u.fullName]));

    return rows.map((d) => ({
      id: d.id,
      organizationId: d.organizationId,
      cycleNumber: d.cycleNumber,
      algorithmVersion: d.algorithmVersion,
      eligibleUserIds: d.eligibleUserIds as string[],
      winnerUserId: d.winnerUserId,
      winnerName: nameMap.get(d.winnerUserId) ?? 'Winner',
      operatorUserId: d.operatorUserId,
      witnesses: d.witnesses as string[],
      notes: d.notes,
      drawnAt: d.drawnAt.toISOString(),
    }));
  }

  async listAllPayouts(organizationId: string): Promise<EqubPayoutView[]> {
    const rows = await prisma.equbPayout.findMany({
      where: { organizationId },
      include: { recipient: { select: { fullName: true } } },
      orderBy: { cycleNumber: 'asc' },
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

  async completePayout(payoutId: string): Promise<EqubPayoutView> {
    const r = await prisma.equbPayout.update({
      where: { id: payoutId },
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
}

export class InMemoryEqubAdminRepository implements IEqubAdminRepository {
  public cycles = new Map<string, StoredEqubCycle>();
  public draws = new Map<string, StoredLotteryDraw>();

  constructor(
    private readonly memberRepo: InMemoryMemberRepository,
    private readonly orgRepo: IOrganizationRepository,
  ) {}

  async findCycleByNumber(
    organizationId: string,
    cycleNumber: number,
  ): Promise<StoredEqubCycle | null> {
    for (const c of this.cycles.values()) {
      if (c.organizationId === organizationId && c.cycleNumber === cycleNumber) return c;
    }
    return null;
  }

  async createCycleWithObligations(input: {
    organizationId: string;
    cycleNumber: number;
    label: string;
    dueDate: Date;
    expectedAmountPerMember: number;
    currency: 'ETB' | 'USD';
    memberUserIds: string[];
    organizationName: string;
  }): Promise<EqubCycleView> {
    const cycle: StoredEqubCycle = {
      id: randomUUID(),
      organizationId: input.organizationId,
      cycleNumber: input.cycleNumber,
      label: input.label,
      dueDate: input.dueDate,
      expectedAmountPerMember: input.expectedAmountPerMember,
      currency: input.currency,
      status: 'OPEN',
      createdAt: new Date(),
    };
    this.cycles.set(cycle.id, cycle);

    for (const userId of input.memberUserIds) {
      const obId = randomUUID();
      this.memberRepo.obligations.set(obId, {
        id: obId,
        organizationId: input.organizationId,
        organizationName: input.organizationName,
        userId,
        cycleLabel: input.label,
        amount: input.expectedAmountPerMember,
        currency: input.currency,
        dueDate: input.dueDate,
        status: 'PENDING',
        notes: null,
      });
    }

    return {
      id: cycle.id,
      organizationId: cycle.organizationId,
      cycleNumber: cycle.cycleNumber,
      label: cycle.label,
      dueDate: cycle.dueDate.toISOString(),
      expectedAmountPerMember: cycle.expectedAmountPerMember,
      currency: cycle.currency,
      status: cycle.status,
      obligationCount: input.memberUserIds.length,
      confirmedTotal: 0,
      createdAt: cycle.createdAt.toISOString(),
    };
  }

  async listCycles(organizationId: string): Promise<EqubCycleView[]> {
    const obs = Array.from(this.memberRepo.obligations.values()).filter(
      (o) => o.organizationId === organizationId,
    );
    return Array.from(this.cycles.values())
      .filter((c) => c.organizationId === organizationId)
      .sort((a, b) => b.cycleNumber - a.cycleNumber)
      .map((c) => {
        const cycleObs = obs.filter((o) => o.cycleLabel === c.label);
        return {
          id: c.id,
          organizationId: c.organizationId,
          cycleNumber: c.cycleNumber,
          label: c.label,
          dueDate: c.dueDate.toISOString(),
          expectedAmountPerMember: c.expectedAmountPerMember,
          currency: c.currency,
          status: c.status,
          obligationCount: cycleObs.length,
          confirmedTotal: cycleObs
            .filter((o) => o.status === 'CONFIRMED')
            .reduce((s, o) => s + o.amount, 0),
          createdAt: c.createdAt.toISOString(),
        };
      });
  }

  async getObligationStats(organizationId: string): Promise<{
    expectedTotal: number;
    confirmedTotal: number;
    lateCount: number;
  }> {
    const obs = Array.from(this.memberRepo.obligations.values()).filter(
      (o) => o.organizationId === organizationId,
    );
    return {
      expectedTotal: obs.reduce((s, o) => s + o.amount, 0),
      confirmedTotal: obs.filter((o) => o.status === 'CONFIRMED').reduce((s, o) => s + o.amount, 0),
      lateCount: obs.filter((o) => o.status === 'LATE').length,
    };
  }

  async listVerificationQueue(organizationId: string): Promise<EqubPaymentVerificationItem[]> {
    const members = await this.orgRepo.listMembers(organizationId);
    const nameMap = new Map(members.map((m) => [m.userId, m.fullName]));
    const rows = Array.from(this.memberRepo.payments.values())
      .filter((p) => p.organizationId === organizationId)
      .sort((a, b) => b.paidAt.getTime() - a.paidAt.getTime());

    const refCounts = new Map<string, number>();
    for (const r of rows) {
      refCounts.set(r.reference, (refCounts.get(r.reference) ?? 0) + 1);
    }

    return rows.map((r) => ({
      id: r.id,
      organizationId: r.organizationId,
      userId: r.userId,
      memberName: nameMap.get(r.userId) ?? 'Member',
      obligationId: r.obligationId,
      amount: r.amount,
      currency: r.currency,
      method: r.method,
      reference: r.reference,
      evidenceUrl: r.evidenceUrl,
      status: r.status,
      paidAt: r.paidAt.toISOString(),
      hasDuplicateReference: (refCounts.get(r.reference) ?? 0) > 1,
    }));
  }

  async verifyPayment(input: {
    paymentId: string;
    decision: 'APPROVE' | 'REJECT';
    rejectionReason?: string;
    receiptNumber?: string;
  }): Promise<{ userId: string; amount: number; currency: string; reference: string }> {
    const p = this.memberRepo.payments.get(input.paymentId);
    if (!p) throw new Error('Payment not found');
    const nextStatus: ContributionObligationStatus =
      input.decision === 'APPROVE' ? 'CONFIRMED' : 'REJECTED';

    this.memberRepo.payments.set(p.id, {
      ...p,
      status: nextStatus,
      ...(input.decision === 'APPROVE'
        ? { verifiedAt: new Date(), receiptNumber: input.receiptNumber ?? null, rejectionReason: null }
        : { rejectionReason: input.rejectionReason ?? 'Rejected by verifier' }),
    });

    if (p.obligationId) {
      await this.memberRepo.updateObligationStatus(p.obligationId, nextStatus);
    }

    return {
      userId: p.userId,
      amount: p.amount,
      currency: p.currency,
      reference: p.reference,
    };
  }

  async findLotteryDrawByCycle(
    organizationId: string,
    cycleNumber: number,
  ): Promise<StoredLotteryDraw | null> {
    for (const d of this.draws.values()) {
      if (d.organizationId === organizationId && d.cycleNumber === cycleNumber) return d;
    }
    return null;
  }

  async listPublishedWinnerIds(organizationId: string): Promise<string[]> {
    return Array.from(this.memberRepo.payouts.values())
      .filter((p) => p.organizationId === organizationId && p.isPublished)
      .map((p) => p.recipientUserId);
  }

  async createLotteryDrawAndPayout(input: {
    organizationId: string;
    cycleNumber: number;
    eligibleUserIds: string[];
    winnerUserId: string;
    winnerName: string;
    operatorUserId: string;
    witnesses: string[];
    notes: string | null;
    scheduledDate: Date;
    payoutAmount: number;
    currency: 'ETB' | 'USD';
  }): Promise<{ draw: EqubLotteryDrawView; payout: EqubPayoutView }> {
    const draw: StoredLotteryDraw = {
      id: randomUUID(),
      organizationId: input.organizationId,
      cycleNumber: input.cycleNumber,
      algorithmVersion: 'crypto-uniform-v1',
      eligibleUserIds: input.eligibleUserIds,
      winnerUserId: input.winnerUserId,
      winnerName: input.winnerName,
      operatorUserId: input.operatorUserId,
      witnesses: input.witnesses,
      notes: input.notes,
      drawnAt: new Date(),
    };
    this.draws.set(draw.id, draw);

    const payoutId = randomUUID();
    this.memberRepo.payouts.set(payoutId, {
      id: payoutId,
      organizationId: input.organizationId,
      recipientUserId: input.winnerUserId,
      recipientName: input.winnerName,
      cycleNumber: input.cycleNumber,
      position: input.cycleNumber,
      amount: input.payoutAmount,
      currency: input.currency,
      scheduledDate: input.scheduledDate,
      isPublished: true,
      isReceived: false,
      acknowledgedAt: null,
    });

    return {
      draw: {
        ...draw,
        drawnAt: draw.drawnAt.toISOString(),
      },
      payout: {
        id: payoutId,
        organizationId: input.organizationId,
        cycleNumber: input.cycleNumber,
        position: input.cycleNumber,
        recipientUserId: input.winnerUserId,
        recipientName: input.winnerName,
        amount: input.payoutAmount,
        currency: input.currency,
        scheduledDate: input.scheduledDate.toISOString(),
        isPublished: true,
        isReceived: false,
        acknowledgedAt: null,
      },
    };
  }

  async listLotteryDraws(organizationId: string): Promise<EqubLotteryDrawView[]> {
    return Array.from(this.draws.values())
      .filter((d) => d.organizationId === organizationId)
      .sort((a, b) => b.cycleNumber - a.cycleNumber)
      .map((d) => ({ ...d, drawnAt: d.drawnAt.toISOString() }));
  }

  async listAllPayouts(organizationId: string): Promise<EqubPayoutView[]> {
    return Array.from(this.memberRepo.payouts.values())
      .filter((p) => p.organizationId === organizationId)
      .sort((a, b) => a.cycleNumber - b.cycleNumber)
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

  async completePayout(payoutId: string): Promise<EqubPayoutView> {
    return this.memberRepo.acknowledgePayout(payoutId);
  }
}
