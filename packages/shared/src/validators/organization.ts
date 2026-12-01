import { z } from 'zod';
import { MembershipStatus, OrganizationRole, OrganizationType } from '../types/roles.js';
import { currencySchema, ethiopianPhoneSchema, paginationQuerySchema } from './common.js';

export const contributionFrequencySchema = z.enum(['WEEKLY', 'BIWEEKLY', 'MONTHLY', 'CUSTOM']);

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(3, 'Organization name must be at least 3 characters').max(120),
  type: z.nativeEnum(OrganizationType),
  description: z.string().trim().max(500).optional(),
  location: z.string().trim().max(120).optional(),
  contactEmail: z.string().trim().email().toLowerCase().optional(),
  contactPhone: ethiopianPhoneSchema.optional(),
  currency: currencySchema.default('ETB'),
  isPublic: z.boolean().default(true),
  contributionAmount: z.coerce.number().positive().max(10_000_000).optional(),
  contributionFrequency: contributionFrequencySchema.optional(),
  rulesSummary: z.string().trim().max(2000).optional(),
  allowSelfLeave: z.boolean().default(true),
});

export const updateOrganizationSchema = z.object({
  name: z.string().trim().min(3).max(120).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  location: z.string().trim().max(120).nullable().optional(),
  contactEmail: z.string().trim().email().toLowerCase().nullable().optional(),
  contactPhone: ethiopianPhoneSchema.nullable().optional(),
  currency: currencySchema.optional(),
  isPublic: z.boolean().optional(),
  contributionAmount: z.coerce.number().positive().max(10_000_000).nullable().optional(),
  contributionFrequency: contributionFrequencySchema.nullable().optional(),
  rulesSummary: z.string().trim().max(2000).nullable().optional(),
  allowSelfLeave: z.boolean().optional(),
});

export const listOrganizationsQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(100).optional(),
  type: z.nativeEnum(OrganizationType).optional(),
  status: z.nativeEnum(MembershipStatus).optional(),
});

export const createInvitationSchema = z.object({
  role: z.nativeEnum(OrganizationRole).default(OrganizationRole.MEMBER),
  expiresInHours: z.coerce.number().int().min(1).max(720).default(72),
  maxUses: z.coerce.number().int().min(1).max(100).default(10),
});

export const joinByCodeSchema = z.object({
  code: z.string().trim().min(6, 'Invitation code is required').max(32),
});

export const requestToJoinSchema = z.object({
  message: z.string().trim().max(300).optional(),
});

export const reviewJoinRequestSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT']),
  reviewNote: z.string().trim().max(300).optional(),
});

export const updateMembershipRoleSchema = z.object({
  role: z.nativeEnum(OrganizationRole).optional(),
  status: z.nativeEnum(MembershipStatus).optional(),
});

export const orgMemberParamsSchema = z.object({
  id: z.string().uuid('Invalid organization ID'),
  membershipId: z.string().uuid('Invalid membership ID'),
});

export const orgRequestParamsSchema = z.object({
  id: z.string().uuid('Invalid organization ID'),
  requestId: z.string().uuid('Invalid request ID'),
});

export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;
export type UpdateOrganizationInput = z.infer<typeof updateOrganizationSchema>;
export type ListOrganizationsQuery = z.infer<typeof listOrganizationsQuerySchema>;
export type CreateInvitationInput = z.infer<typeof createInvitationSchema>;
export type JoinByCodeInput = z.infer<typeof joinByCodeSchema>;
export type RequestToJoinInput = z.infer<typeof requestToJoinSchema>;
export type ReviewJoinRequestInput = z.infer<typeof reviewJoinRequestSchema>;
export type UpdateMembershipRoleInput = z.infer<typeof updateMembershipRoleSchema>;
