import type { SupportedCurrency } from './common.js';
import type { EdirEventView, SupportRequestView } from './member-dashboard.js';

export interface HouseholdView {
  id: string;
  organizationId: string;
  headUserId: string;
  headName: string;
  householdName: string;
  memberCount: number;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  createdAt: string;
}

export interface EdirSupportRequestAdminView extends SupportRequestView {
  requesterName: string;
  reviewNote: string | null;
  distributedAmount: number | null;
  distributedAt: string | null;
}

export interface EdirAdminOverview {
  organizationId: string;
  organizationName: string;
  activeMembersCount: number;
  householdsCount: number;
  upcomingEventsCount: number;
  pendingSupportRequestsCount: number;
  totalSupportDistributed: number;
  currency: SupportedCurrency;
  recentEvents: EdirEventView[];
}
