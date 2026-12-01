import type { SupportedCurrency } from './common.js';
import type { EqubPayoutView, PaymentMethod } from './member-dashboard.js';

export type EqubPayoutMethod = 'ROTATION' | 'FIXED_ORDER' | 'LOTTERY' | 'MANUAL';

export interface EqubCycleView {
  id: string;
  organizationId: string;
  cycleNumber: number;
  label: string;
  dueDate: string;
  expectedAmountPerMember: number;
  currency: SupportedCurrency;
  status: 'OPEN' | 'CLOSED';
  obligationCount: number;
  confirmedTotal: number;
  createdAt: string;
}

export interface EqubPaymentVerificationItem {
  id: string;
  organizationId: string;
  userId: string;
  memberName: string;
  obligationId: string | null;
  amount: number;
  currency: SupportedCurrency;
  method: PaymentMethod;
  reference: string;
  evidenceUrl: string | null;
  status: string;
  paidAt: string;
  hasDuplicateReference: boolean;
}

export interface EqubLotteryDrawView {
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
  drawnAt: string;
}

export interface EqubAdminOverview {
  organizationId: string;
  organizationName: string;
  payoutMethod: EqubPayoutMethod;
  activeMembersCount: number;
  pendingJoinRequestsCount: number;
  currentCycleNumber: number;
  expectedCollection: number;
  confirmedCollection: number;
  outstandingAmount: number;
  completionRatePercent: number;
  latePaymentsCount: number;
  pendingVerificationsCount: number;
  nextPublishedPayout: EqubPayoutView | null;
  remainingPayoutsCount: number;
}
