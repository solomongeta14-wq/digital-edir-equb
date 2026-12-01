import { z } from 'zod';
import { paginationQuerySchema } from './common.js';

export const paymentMethodSchema = z.enum([
  'BANK_TRANSFER',
  'TELEBIRR',
  'CBE_BIRR',
  'CASH',
  'OTHER',
]);

export const submitPaymentEvidenceSchema = z.object({
  organizationId: z.string().uuid('Invalid organization ID'),
  obligationId: z.string().uuid('Invalid obligation ID').optional(),
  category: z.string().trim().min(2).max(60).default('CONTRIBUTION'),
  amount: z.coerce.number().positive('Amount must be positive').max(10_000_000),
  method: paymentMethodSchema,
  reference: z.string().trim().min(3, 'Payment reference is required').max(100),
  evidenceUrl: z.string().trim().url('Must be a valid URL').max(500).optional(),
  paidAt: z.string().datetime({ message: 'Valid ISO date is required' }).optional(),
  allowDuplicateOverride: z.boolean().default(false),
});

export const listTransactionsQuerySchema = paginationQuerySchema.extend({
  organizationId: z.string().uuid().optional(),
  status: z
    .enum(['PENDING', 'SUBMITTED', 'CONFIRMED', 'REJECTED', 'LATE', 'WAIVED'])
    .optional(),
  category: z.string().trim().max(60).optional(),
  fromDate: z.string().datetime().optional(),
  toDate: z.string().datetime().optional(),
});

export const rsvpEventSchema = z.object({
  status: z.enum(['GOING', 'VOLUNTEER', 'NOT_GOING']),
});

export const createSupportRequestSchema = z.object({
  category: z.enum(['FUNERAL', 'EMERGENCY', 'MEDICAL', 'OTHER']),
  description: z.string().trim().min(10, 'Please provide at least 10 characters').max(1000),
});

export const listNotificationsQuerySchema = paginationQuerySchema.extend({
  category: z.enum(['DUE_DATE', 'PAYMENT', 'PAYOUT', 'EVENT', 'MEMBERSHIP']).optional(),
  unreadOnly: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export type SubmitPaymentEvidenceInput = z.infer<typeof submitPaymentEvidenceSchema>;
export type ListTransactionsQuery = z.infer<typeof listTransactionsQuerySchema>;
export type RsvpEventInput = z.infer<typeof rsvpEventSchema>;
export type CreateSupportRequestInput = z.infer<typeof createSupportRequestSchema>;
export type ListNotificationsQuery = z.infer<typeof listNotificationsQuerySchema>;
