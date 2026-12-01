import {
  ERROR_CODES,
  MembershipStatus,
  PERMISSIONS,
  SystemRole,
  hasOrganizationPermission,
  type CreateLedgerEntryInput,
  type FinanceReconciliationSummary,
  type LedgerEntryView,
  type ReverseLedgerEntryInput,
} from '@equb-edir/shared';
import { type IAuthRepository, PrismaAuthRepository } from '../repositories/auth.repository.js';
import {
  type IFinanceRepository,
  PrismaFinanceRepository,
  computeReconciliation,
} from '../repositories/finance.repository.js';
import {
  type IOrganizationRepository,
  PrismaOrganizationRepository,
} from '../repositories/organization.repository.js';
import { AppError } from '../utils/errors.js';

export class FinanceService {
  constructor(
    private readonly financeRepo: IFinanceRepository = new PrismaFinanceRepository(),
    private readonly orgRepo: IOrganizationRepository = new PrismaOrganizationRepository(),
    private readonly authRepo: IAuthRepository = new PrismaAuthRepository(),
  ) {}

  private async requireFinancePermission(
    orgId: string,
    actorId: string,
    systemRole: SystemRole,
    permission: (typeof PERMISSIONS)[keyof typeof PERMISSIONS],
  ) {
    const org = await this.orgRepo.findById(orgId);
    if (!org) {
      throw AppError.notFound('Organization not found');
    }

    if (systemRole !== SystemRole.SUPER_ADMIN) {
      const membership = await this.orgRepo.findMembership(actorId, orgId);
      if (!membership || membership.status !== MembershipStatus.ACTIVE) {
        throw AppError.forbidden('Active organization membership is required');
      }
      if (!hasOrganizationPermission(membership.role, permission)) {
        throw AppError.forbidden('You do not have permission to access financial ledger');
      }
    }

    return org;
  }

  async createLedgerEntry(
    orgId: string,
    actorId: string,
    systemRole: SystemRole,
    input: CreateLedgerEntryInput,
  ): Promise<LedgerEntryView> {
    const org = await this.requireFinancePermission(
      orgId,
      actorId,
      systemRole,
      PERMISSIONS.FINANCE_VERIFY_PAYMENT,
    );

    const existing = await this.financeRepo.findByIdempotencyKey(input.idempotencyKey);
    if (existing) {
      throw new AppError(
        ERROR_CODES.CONFLICT,
        'Duplicate idempotencyKey: this ledger entry was already posted',
      );
    }

    const actor = await this.authRepo.findUserById(actorId);
    const created = await this.financeRepo.createEntry({
      organizationId: orgId,
      transactionType: input.transactionType,
      category: input.category,
      amount: input.amount,
      currency: (org.currency === 'USD' ? 'USD' : 'ETB') as 'ETB' | 'USD',
      reference: input.reference,
      idempotencyKey: input.idempotencyKey,
      description: input.description,
      createdById: actorId,
      createdByName: actor?.fullName ?? 'Treasurer',
      effectiveDate: input.effectiveDate ? new Date(input.effectiveDate) : new Date(),
    });

    await this.orgRepo.recordAuditLog({
      actorId,
      organizationId: orgId,
      action: 'LEDGER_ENTRY_POSTED',
      entityType: 'LedgerTransaction',
      entityId: created.id,
      metadata: { transactionType: input.transactionType, amount: input.amount },
    });

    return created;
  }

  async reverseLedgerEntry(
    orgId: string,
    entryId: string,
    actorId: string,
    systemRole: SystemRole,
    input: ReverseLedgerEntryInput,
  ): Promise<LedgerEntryView> {
    await this.requireFinancePermission(
      orgId,
      actorId,
      systemRole,
      PERMISSIONS.FINANCE_VERIFY_PAYMENT,
    );

    const target = await this.financeRepo.findById(entryId);
    if (!target || target.organizationId !== orgId) {
      throw AppError.notFound('Ledger entry not found');
    }
    if (target.transactionType === 'REVERSAL') {
      throw AppError.validation('Cannot reverse a reversal entry');
    }

    const alreadyReversed = await this.financeRepo.findReversalForEntry(entryId);
    if (alreadyReversed) {
      throw new AppError(ERROR_CODES.CONFLICT, 'This ledger entry has already been reversed');
    }

    const dupKey = await this.financeRepo.findByIdempotencyKey(input.idempotencyKey);
    if (dupKey) {
      throw new AppError(ERROR_CODES.CONFLICT, 'Duplicate idempotencyKey for reversal');
    }

    const actor = await this.authRepo.findUserById(actorId);
    const reversal = await this.financeRepo.createEntry({
      organizationId: orgId,
      transactionType: 'REVERSAL',
      category: target.category,
      amount: target.amount,
      currency: target.currency,
      reference: `REV-${target.reference}`,
      idempotencyKey: input.idempotencyKey,
      description: `Reversal of ${target.reference}: ${input.reason}`,
      createdById: actorId,
      createdByName: actor?.fullName ?? 'Treasurer',
      reversedEntryId: target.id,
      effectiveDate: new Date(),
    });

    await this.orgRepo.recordAuditLog({
      actorId,
      organizationId: orgId,
      action: 'LEDGER_ENTRY_REVERSED',
      entityType: 'LedgerTransaction',
      entityId: reversal.id,
      metadata: { reversedEntryId: target.id, reason: input.reason },
    });

    return reversal;
  }

  async listLedger(
    orgId: string,
    actorId: string,
    systemRole: SystemRole,
  ): Promise<LedgerEntryView[]> {
    await this.requireFinancePermission(
      orgId,
      actorId,
      systemRole,
      PERMISSIONS.FINANCE_VIEW_LEDGER,
    );
    return this.financeRepo.listEntries(orgId);
  }

  async getReconciliation(
    orgId: string,
    actorId: string,
    systemRole: SystemRole,
  ): Promise<FinanceReconciliationSummary> {
    const org = await this.requireFinancePermission(
      orgId,
      actorId,
      systemRole,
      PERMISSIONS.FINANCE_VIEW_LEDGER,
    );
    const [entries, confirmedPayments] = await Promise.all([
      this.financeRepo.listEntries(orgId),
      this.financeRepo.getConfirmedPaymentsSummary(orgId),
    ]);
    return computeReconciliation(
      orgId,
      (org.currency === 'USD' ? 'USD' : 'ETB') as 'ETB' | 'USD',
      entries,
      confirmedPayments,
    );
  }
}
