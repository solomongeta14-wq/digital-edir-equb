import type { SupportedCurrency } from './common.js';
import type { OrganizationSummary } from './organization.js';

export type ContributionObligationStatus =
  | 'PENDING'
  | 'SUBMITTED'
  | 'CONFIRMED'
  | 'REJECTED'
  | 'LATE'
  | 'WAIVED';

export type PaymentMethod = 'BANK_TRANSFER' | 'TELEBIRR' | 'CBE_BIRR' | 'CASH' | 'OTHER';

export type NotificationCategory = 'DUE_DATE' | 'PAYMENT' | 'PAYOUT' | 'EVENT' | 'MEMBERSHIP';

export interface ContributionObligationView {
  id: string;
  organizationId: string;
  organizationName: string;
  cycleLabel: string;
  amount: number;
  currency: SupportedCurrency;
  dueDate: string;
  status: ContributionObligationStatus;
  notes: string | null;
}

export interface PaymentTransactionView {
  id: string;
  obligationId: string | null;
  organizationId: string;
  organizationName: string;
  category: string;
  amount: number;
  currency: SupportedCurrency;
  method: PaymentMethod;
  reference: string;
  evidenceUrl: string | null;
  status: ContributionObligationStatus;
  rejectionReason: string | null;
  paidAt: string;
  verifiedAt: string | null;
  receiptNumber: string | null;
}

export interface PaymentReceiptView {
  receiptNumber: string;
  paymentId: string;
  organizationName: string;
  memberName: string;
  category: string;
  amount: number;
  currency: SupportedCurrency;
  method: PaymentMethod;
  reference: string;
  paidAt: string;
  verifiedAt: string;
}

export interface EqubPayoutView {
  id: string;
  organizationId: string;
  cycleNumber: number;
  position: number;
  recipientUserId: string;
  recipientName: string;
  amount: number;
  currency: SupportedCurrency;
  scheduledDate: string;
  isPublished: boolean;
  isReceived: boolean;
  acknowledgedAt: string | null;
}

export interface EdirEventView {
  id: string;
  organizationId: string;
  organizationName: string;
  title: string;
  eventType: 'MEETING' | 'FUNERAL' | 'EMERGENCY' | 'ANNOUNCEMENT';
  description: string;
  eventDate: string;
  location: string | null;
  allowRsvp: boolean;
  myRsvpStatus: 'GOING' | 'VOLUNTEER' | 'NOT_GOING' | null;
}

export interface SupportRequestView {
  id: string;
  organizationId: string;
  category: 'FUNERAL' | 'EMERGENCY' | 'MEDICAL' | 'OTHER';
  description: string;
  status: 'SUBMITTED' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'CLOSED';
  createdAt: string;
  updatedAt: string;
}

export interface MemberNotificationView {
  id: string;
  category: NotificationCategory;
  title: string;
  message: string;
  organizationId: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface OutstandingTotalByOrg {
  organizationId: string;
  organizationName: string;
  currency: SupportedCurrency;
  pendingCount: number;
  totalAmount: number;
}

export interface MemberDashboardSummary {
  profileCompletionPercent: number;
  organizations: OrganizationSummary[];
  upcomingObligations: ContributionObligationView[];
  outstandingByOrg: OutstandingTotalByOrg[];
  nextEqubPayout: EqubPayoutView | null;
  upcomingEdirEvents: EdirEventView[];
  recentTransactions: PaymentTransactionView[];
  unreadNotificationsCount: number;
  recentNotifications: MemberNotificationView[];
}
