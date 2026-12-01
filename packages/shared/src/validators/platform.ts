import { z } from 'zod';

export const createAnnouncementSchema = z.object({
  title: z.string().trim().min(3).max(150),
  body: z.string().trim().min(5).max(3000),
  audience: z.enum(['ALL_MEMBERS', 'LEADERSHIP_ONLY']).default('ALL_MEMBERS'),
});

export const createMeetingSchema = z.object({
  title: z.string().trim().min(3).max(150),
  agenda: z.string().trim().min(5).max(2000),
  scheduledAt: z.string().datetime('Valid ISO scheduled date is required'),
  location: z.string().trim().max(150).optional(),
  minutes: z.string().trim().max(5000).optional(),
  attendeesCount: z.coerce.number().int().min(0).max(5000).default(0),
});

export const createPaymentIntentSchema = z.object({
  organizationId: z.string().uuid('Invalid organization ID'),
  obligationId: z.string().uuid().optional(),
  provider: z.enum(['TELEBIRR', 'CBE_BIRR', 'CHAPA']),
  amount: z.coerce.number().positive().max(10_000_000),
});

export const paymentWebhookSchema = z.object({
  providerReference: z.string().trim().min(4).max(120),
  status: z.enum(['CONFIRMED', 'FAILED']),
  amount: z.coerce.number().positive(),
  eventId: z.string().trim().min(4).max(120),
});

export const updateNotificationPreferencesSchema = z.object({
  inAppEnabled: z.boolean().optional(),
  smsEnabled: z.boolean().optional(),
  emailEnabled: z.boolean().optional(),
});

export const submitOrgVerificationSchema = z.object({
  evidenceRef: z.string().trim().min(3).max(300),
});

export const reviewOrgVerificationSchema = z.object({
  status: z.enum(['UNDER_REVIEW', 'APPROVED', 'REJECTED', 'SUSPENDED']),
  reviewReason: z.string().trim().min(3, 'Review reason is required').max(300),
});

export const createPlatformTicketSchema = z.object({
  organizationId: z.string().uuid().optional(),
  category: z.enum(['ACCESS', 'GOVERNANCE', 'PAYMENT_DISPUTE', 'ABUSE', 'OTHER']),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).default('MEDIUM'),
  subject: z.string().trim().min(3).max(150),
  description: z.string().trim().min(10).max(2000),
});

export const updatePlatformTicketSchema = z.object({
  status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']),
  resolutionNote: z.string().trim().max(500).optional(),
});

export type CreateAnnouncementInput = z.infer<typeof createAnnouncementSchema>;
export type CreateMeetingInput = z.infer<typeof createMeetingSchema>;
export type CreatePaymentIntentInput = z.infer<typeof createPaymentIntentSchema>;
export type PaymentWebhookInput = z.infer<typeof paymentWebhookSchema>;
export type UpdateNotificationPreferencesInput = z.infer<
  typeof updateNotificationPreferencesSchema
>;
export type SubmitOrgVerificationInput = z.infer<typeof submitOrgVerificationSchema>;
export type ReviewOrgVerificationInput = z.infer<typeof reviewOrgVerificationSchema>;
export type CreatePlatformTicketInput = z.infer<typeof createPlatformTicketSchema>;
export type UpdatePlatformTicketInput = z.infer<typeof updatePlatformTicketSchema>;
