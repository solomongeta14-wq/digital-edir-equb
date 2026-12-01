import type { SupportedCurrency } from './common.js';
import type { MembershipStatus, OrganizationRole, OrganizationType } from './roles.js';

export type ContributionFrequency = 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY' | 'CUSTOM';

export interface OrganizationSummary {
  id: string;
  name: string;
  slug: string;
  type: OrganizationType;
  description: string | null;
  location: string | null;
  currency: SupportedCurrency;
  isPublic: boolean;
  isActive: boolean;
  contributionAmount: number | null;
  contributionFrequency: ContributionFrequency | null;
  memberCount?: number;
  myRole?: OrganizationRole | null;
  myStatus?: MembershipStatus | null;
  createdAt: string;
}

export interface OrganizationDetail extends OrganizationSummary {
  contactEmail: string | null;
  contactPhone: string | null;
  rulesSummary: string | null;
  rulesVersion: number;
  allowSelfLeave: boolean;
  updatedAt: string;
}

export interface OrganizationMemberView {
  membershipId: string;
  userId: string;
  fullName: string;
  email?: string | null;
  phone?: string | null;
  role: OrganizationRole;
  status: MembershipStatus;
  joinedAt: string;
}

export interface OrganizationInvitationView {
  id: string;
  organizationId: string;
  code: string;
  role: OrganizationRole;
  maxUses: number;
  usedCount: number;
  expiresAt: string;
  revokedAt: string | null;
  createdAt: string;
}

export type JoinRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface JoinRequestView {
  id: string;
  organizationId: string;
  userId: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  message: string | null;
  status: JoinRequestStatus;
  reviewNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
}
