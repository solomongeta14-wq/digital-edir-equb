import { z } from 'zod';
import { ethiopianPhoneSchema } from './common.js';

export const createHouseholdSchema = z.object({
  headUserId: z.string().uuid('Invalid head user ID'),
  householdName: z.string().trim().min(2).max(120),
  memberCount: z.coerce.number().int().min(1).max(30).default(1),
  emergencyContactName: z.string().trim().min(2).max(100).optional(),
  emergencyContactPhone: ethiopianPhoneSchema.optional(),
});

export const createEdirEventSchema = z.object({
  title: z.string().trim().min(3).max(120),
  eventType: z.enum(['MEETING', 'FUNERAL', 'EMERGENCY', 'ANNOUNCEMENT']),
  description: z.string().trim().min(5).max(1000),
  eventDate: z.string().datetime('Valid ISO event date is required'),
  location: z.string().trim().max(150).optional(),
  allowRsvp: z.boolean().default(true),
  isMemberVisible: z.boolean().default(true),
});

export const reviewSupportRequestSchema = z.object({
  status: z.enum(['UNDER_REVIEW', 'APPROVED', 'REJECTED', 'CLOSED']),
  reviewNote: z.string().trim().max(300).optional(),
});

export const distributeAssistanceSchema = z.object({
  amount: z.coerce.number().positive().max(10_000_000),
  reference: z.string().trim().min(3).max(100),
  notes: z.string().trim().max(300).optional(),
});

export type CreateHouseholdInput = z.infer<typeof createHouseholdSchema>;
export type CreateEdirEventInput = z.infer<typeof createEdirEventSchema>;
export type ReviewSupportRequestInput = z.infer<typeof reviewSupportRequestSchema>;
export type DistributeAssistanceInput = z.infer<typeof distributeAssistanceSchema>;
