import { randomUUID } from 'node:crypto';
import type {
  FinanceReconciliationSummary,
  LedgerEntryView,
  LedgerTransactionType,
} from '@equb-edir/shared';
import { prisma } from '../db/prisma.js';
import type { IAuthRepository } from './auth.repository.js';
import type { InMemoryMemberRepository } from './member.repository.js';

export interface IFinanceRepository {
  findByIdempotencyKey(idempotencyKey: string): Promise<LedgerEntryView | null>;
  findById(id: string): Promise<LedgerEntryView | null>;
  findReversalForEntry(entryId: string): Promise<LedgerEntryView | null>;
  createEntry(input: {
    organizationId: string;
    transactionType: LedgerTransactionType;
    category: string;
    amount: number;
    currency: 'ETB' | 'USD';
    reference: string;
    idempotencyKey: string;
    description: string;
    createdById: string;
    createdByName: string;
    reversedEntryId?: string | null;
    effectiveDate: Date;
  }): Promise<LedgerEntryView>;
  listEntries(organizationId: string): Promise<LedgerEntryView[]>;
  getConfirmedPaymentsSummary(
    organizationId: string,
  ): Promise<{ count: number; total: number }>;
}

export class PrismaFinanceRepository implements IFinanceRepository {
  private mapRow(
    r: {
      id: string;
      organizationId: string;
      transactionType: string;
      category: string;
      amount: { toNumber: () => number } | number;
      currency: string;
      reference: string;
      idempotencyKey: string;
      description: string;
      createdById: string;
      reversedEntryId: string | null;
      effectiveDate: Date;
      createdAt: Date;
    },
    createdByName = 'Treasurer',
  ): LedgerEntryView {
    return {
      id: r.id,
      organizationId: r.organizationId,
      transactionType: r.transactionType as LedgerTransactionType,
      category: r.category,
      amount: typeof r.amount === 'number' ? r.amount : r.amount.toNumber(),
      currency: (r.currency === 'USD' ? 'USD' : 'ETB') as 'ETB' | 'USD',
      reference: r.reference,
      idempotencyKey: r.idempotencyKey,
      description: r.description,
      createdById: r.createdById,
      createdByName,
      reversedEntryId: r.reversedEntryId,
      effectiveDate: r.effectiveDate.toISOString(),
      createdAt: r.createdAt.toISOString(),
    };
  }

  async findByIdempotencyKey(idempotencyKey: string): Promise<LedgerEntryView | null> {
    const r = await prisma.ledgerTransaction.findUnique({ where: { idempotencyKey } });
    return r ? this.mapRow(r) : null;
  }

  async findById(id: string): Promise<LedgerEntryView | null> {
    const r = await prisma.ledgerTransaction.findUnique({ where: { id } });
    return r ? this.mapRow(r) : null;
  }

  async findReversalForEntry(entryId: string): Promise<LedgerEntryView | null> {
    const r = await prisma.ledgerTransaction.findFirst({ where: { reversedEntryId: entryId } });
    return r ? this.mapRow(r) : null;
  }

  async createEntry(input: {
    organizationId: string;
    transactionType: LedgerTransactionType;
    category: string;
    amount: number;
    currency: 'ETB' | 'USD';
    reference: string;
    idempotencyKey: string;
    description: string;
    createdById: string;
    createdByName: string;
    reversedEntryId?: string | null;
    effectiveDate: Date;
  }): Promise<LedgerEntryView> {
    const r = await prisma.ledgerTransaction.create({
      data: {
        organizationId: input.organizationId,
        transactionType: input.transactionType,
        category: input.category,
        amount: input.amount,
        currency: input.currency,
        reference: input.reference,
        idempotencyKey: input.idempotencyKey,
        description: input.description,
        createdById: input.createdById,
        reversedEntryId: input.reversedEntryId ?? null,
        effectiveDate: input.effectiveDate,
      },
    });
    return this.mapRow(r, input.createdByName);
  }

  async listEntries(organizationId: string): Promise<LedgerEntryView[]> {
    const rows = await prisma.ledgerTransaction.findMany({
      where: { organizationId },
      orderBy: { effectiveDate: 'desc' },
    });
    return rows.map((r) => this.mapRow(r));
  }

  async getConfirmedPaymentsSummary(
    organizationId: string,
  ): Promise<{ count: number; total: number }> {
    const rows = await prisma.paymentSubmission.findMany({
      where: { organizationId, status: 'CONFIRMED' },
      select: { amount: true },
    });
    return {
      count: rows.length,
      total: rows.reduce((s, r) => s + r.amount, 0),
    };
  }
}

export class InMemoryFinanceRepository implements IFinanceRepository {
  public entries = new Map<string, LedgerEntryView>();

  constructor(
    private readonly memberRepo?: InMemoryMemberRepository,
    private readonly authRepo?: IAuthRepository,
  ) {}

  async findByIdempotencyKey(idempotencyKey: string): Promise<LedgerEntryView | null> {
    for (const e of this.entries.values()) {
      if (e.idempotencyKey === idempotencyKey) return e;
    }
    return null;
  }

  async findById(id: string): Promise<LedgerEntryView | null> {
    return this.entries.get(id) ?? null;
  }

  async findReversalForEntry(entryId: string): Promise<LedgerEntryView | null> {
    for (const e of this.entries.values()) {
      if (e.reversedEntryId === entryId) return e;
    }
    return null;
  }

  async createEntry(input: {
    organizationId: string;
    transactionType: LedgerTransactionType;
    category: string;
    amount: number;
    currency: 'ETB' | 'USD';
    reference: string;
    idempotencyKey: string;
    description: string;
    createdById: string;
    createdByName: string;
    reversedEntryId?: string | null;
    effectiveDate: Date;
  }): Promise<LedgerEntryView> {
    const user = this.authRepo ? await this.authRepo.findUserById(input.createdById) : null;
    const entry: LedgerEntryView = {
      id: randomUUID(),
      organizationId: input.organizationId,
      transactionType: input.transactionType,
      category: input.category,
      amount: Number(input.amount.toFixed(2)),
      currency: input.currency,
      reference: input.reference,
      idempotencyKey: input.idempotencyKey,
      description: input.description,
      createdById: input.createdById,
      createdByName: user?.fullName ?? input.createdByName,
      reversedEntryId: input.reversedEntryId ?? null,
      effectiveDate: input.effectiveDate.toISOString(),
      createdAt: new Date().toISOString(),
    };
    this.entries.set(entry.id, entry);
    return entry;
  }

  async listEntries(organizationId: string): Promise<LedgerEntryView[]> {
    return Array.from(this.entries.values())
      .filter((e) => e.organizationId === organizationId)
      .sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate));
  }

  async getConfirmedPaymentsSummary(
    organizationId: string,
  ): Promise<{ count: number; total: number }> {
    if (!this.memberRepo) return { count: 0, total: 0 };
    const rows = Array.from(this.memberRepo.payments.values()).filter(
      (p) => p.organizationId === organizationId && p.status === 'CONFIRMED',
    );
    return {
      count: rows.length,
      total: rows.reduce((s, r) => s + r.amount, 0),
    };
  }
}

export function computeReconciliation(
  organizationId: string,
  currency: 'ETB' | 'USD',
  entries: LedgerEntryView[],
  confirmedPayments: { count: number; total: number },
): FinanceReconciliationSummary {
  let totalIncome = 0;
  let totalExpenses = 0;
  let totalAdjustments = 0;

  const entryById = new Map(entries.map((e) => [e.id, e]));

  for (const e of entries) {
    if (e.transactionType === 'INCOME') {
      totalIncome += e.amount;
    } else if (e.transactionType === 'EXPENSE') {
      totalExpenses += e.amount;
    } else if (e.transactionType === 'ADJUSTMENT') {
      totalAdjustments += e.amount;
    } else if (e.transactionType === 'REVERSAL' && e.reversedEntryId) {
      const target = entryById.get(e.reversedEntryId);
      if (target?.transactionType === 'INCOME') {
        totalIncome -= e.amount;
      } else if (target?.transactionType === 'EXPENSE') {
        totalExpenses -= e.amount;
      }
    }
  }

  return {
    organizationId,
    currency,
    totalIncome: Number(totalIncome.toFixed(2)),
    totalExpenses: Number(totalExpenses.toFixed(2)),
    totalAdjustments: Number(totalAdjustments.toFixed(2)),
    netBalance: Number((totalIncome - totalExpenses + totalAdjustments).toFixed(2)),
    confirmedPaymentsCount: confirmedPayments.count,
    confirmedPaymentsTotal: Number(confirmedPayments.total.toFixed(2)),
    unmatchedPaymentsCount: Math.max(0, confirmedPayments.count - entries.filter((e) => e.transactionType === 'INCOME').length),
    ledgerEntriesCount: entries.length,
  };
}
