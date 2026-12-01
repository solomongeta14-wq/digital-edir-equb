import type { SupportedCurrency } from './common.js';

export type LedgerTransactionType = 'INCOME' | 'EXPENSE' | 'TRANSFER' | 'REVERSAL' | 'ADJUSTMENT';

export interface LedgerEntryView {
  id: string;
  organizationId: string;
  transactionType: LedgerTransactionType;
  category: string;
  amount: number;
  currency: SupportedCurrency;
  reference: string;
  idempotencyKey: string;
  description: string;
  createdById: string;
  createdByName: string;
  reversedEntryId: string | null;
  effectiveDate: string;
  createdAt: string;
}

export interface FinanceReconciliationSummary {
  organizationId: string;
  currency: SupportedCurrency;
  totalIncome: number;
  totalExpenses: number;
  totalAdjustments: number;
  netBalance: number;
  confirmedPaymentsCount: number;
  confirmedPaymentsTotal: number;
  unmatchedPaymentsCount: number;
  ledgerEntriesCount: number;
}
