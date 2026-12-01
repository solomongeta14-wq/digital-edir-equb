import type { SupportedCurrency } from './common.js';
import type { OrganizationType } from './roles.js';

export interface AnnouncementView {
  id: string;
  organizationId: string;
  title: string;
  body: string;
  audience: 'ALL_MEMBERS' | 'LEADERSHIP_ONLY';
  authorId: string;
  authorName: string;
  createdAt: string;
}

export interface MeetingRecordView {
  id: string;
  organizationId: string;
  title: string;
  agenda: string;
  scheduledAt: string;
  location: string | null;
  minutes: string | null;
  attendeesCount: number;
  createdAt: string;
}

export type PaymentIntentProvider = 'TELEBIRR' | 'CBE_BIRR' | 'CHAPA';
export type PaymentIntentStatus = 'INITIATED' | 'CONFIRMED' | 'FAILED' | 'CANCELLED';

export interface PaymentIntentView {
  id: string;
  organizationId: string;
  userId: string;
  provider: PaymentIntentProvider;
  amount: number;
  currency: SupportedCurrency;
  providerReference: string;
  status: PaymentIntentStatus;
  checkoutUrl: string;
  createdAt: string;
  confirmedAt: string | null;
}

export interface NotificationPreferencesView {
  inAppEnabled: boolean;
  smsEnabled: boolean;
  emailEnabled: boolean;
}

export interface OrganizationReportSummary {
  organizationId: string;
  organizationName: string;
  organizationType: OrganizationType;
  currency: SupportedCurrency;
  activeMembers: number;
  totalObligations: number;
  confirmedCollections: number;
  outstandingAmount: number;
  collectionRatePercent: number;
  ledgerIncome: number;
  ledgerExpenses: number;
  netBalance: number;
  generatedAt: string;
}

export type VerificationStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'SUSPENDED';

export interface SuperAdminOverview {
  totalUsers: number;
  activeUsers: number;
  equbOrganizations: number;
  edirOrganizations: number;
  pendingVerifications: number;
  openSupportTickets: number;
  auditEventsCount: number;
}

export interface OrganizationVerificationView {
  id: string;
  organizationId: string;
  organizationName: string;
  organizationType: OrganizationType;
  status: VerificationStatus;
  evidenceRef: string | null;
  reviewReason: string | null;
  reviewedById: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface PlatformSupportTicketView {
  id: string;
  requesterUserId: string;
  requesterName: string;
  organizationId: string | null;
  category: 'ACCESS' | 'GOVERNANCE' | 'PAYMENT_DISPUTE' | 'ABUSE' | 'OTHER';
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  subject: string;
  description: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
  assignedToId: string | null;
  resolutionNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogView {
  id: string;
  actorId: string | null;
  organizationId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  createdAt: string;
}
