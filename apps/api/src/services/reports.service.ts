import {
  MembershipStatus,
  OrganizationType,
  PERMISSIONS,
  SystemRole,
  hasOrganizationPermission,
  type OrganizationReportSummary,
} from '@equb-edir/shared';
import {
  type IEqubAdminRepository,
  PrismaEqubAdminRepository,
} from '../repositories/equb-admin.repository.js';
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

export class ReportsService {
  constructor(
    private readonly orgRepo: IOrganizationRepository = new PrismaOrganizationRepository(),
    private readonly equbRepo: IEqubAdminRepository = new PrismaEqubAdminRepository(),
    private readonly financeRepo: IFinanceRepository = new PrismaFinanceRepository(),
  ) {}

  private async requireReportPermission(
    orgId: string,
    actorId: string,
    systemRole: SystemRole,
  ) {
    const org = await this.orgRepo.findById(orgId);
    if (!org) throw AppError.notFound('Organization not found');

    if (systemRole !== SystemRole.SUPER_ADMIN) {
      const membership = await this.orgRepo.findMembership(actorId, orgId);
      if (!membership || membership.status !== MembershipStatus.ACTIVE) {
        throw AppError.forbidden('Active organization membership is required');
      }
      if (!hasOrganizationPermission(membership.role, PERMISSIONS.FINANCE_VIEW_LEDGER)) {
        throw AppError.forbidden('Insufficient permissions to view or export reports');
      }
    }
    return org;
  }

  async getOrganizationSummary(
    orgId: string,
    actorId: string,
    systemRole: SystemRole,
  ): Promise<OrganizationReportSummary> {
    const org = await this.requireReportPermission(orgId, actorId, systemRole);
    const currency = (org.currency === 'USD' ? 'USD' : 'ETB') as 'ETB' | 'USD';

    const [activeMembers, obStats, entries, confirmedPayments] = await Promise.all([
      this.orgRepo.countActiveMembers(orgId),
      this.equbRepo.getObligationStats(orgId),
      this.financeRepo.listEntries(orgId),
      this.financeRepo.getConfirmedPaymentsSummary(orgId),
    ]);

    const recon = computeReconciliation(orgId, currency, entries, confirmedPayments);
    const outstandingAmount = Math.max(0, obStats.expectedTotal - obStats.confirmedTotal);
    const collectionRatePercent =
      obStats.expectedTotal > 0
        ? Math.round((obStats.confirmedTotal / obStats.expectedTotal) * 100)
        : 0;

    return {
      organizationId: org.id,
      organizationName: org.name,
      organizationType: org.type as OrganizationType,
      currency,
      activeMembers,
      totalObligations: obStats.expectedTotal,
      confirmedCollections: obStats.confirmedTotal,
      outstandingAmount,
      collectionRatePercent,
      ledgerIncome: recon.totalIncome,
      ledgerExpenses: recon.totalExpenses,
      netBalance: recon.netBalance,
      generatedAt: new Date().toISOString(),
    };
  }

  async exportOrganizationLedgerCsv(
    orgId: string,
    actorId: string,
    systemRole: SystemRole,
  ): Promise<string> {
    await this.requireReportPermission(orgId, actorId, systemRole);
    const entries = await this.financeRepo.listEntries(orgId);

    await this.orgRepo.recordAuditLog({
      actorId,
      organizationId: orgId,
      action: 'REPORT_CSV_EXPORTED',
      entityType: 'Organization',
      entityId: orgId,
      metadata: { rowsExported: entries.length },
    });

    const header = 'id,effectiveDate,transactionType,category,amount,currency,reference,description';
    const lines = entries.map((e) => {
      const safeDesc = `"${e.description.replace(/"/g, '""')}"`;
      return [
        e.id,
        e.effectiveDate,
        e.transactionType,
        e.category,
        e.amount.toFixed(2),
        e.currency,
        e.reference,
        safeDesc,
      ].join(',');
    });
    return [header, ...lines].join('\n');
  }
}
