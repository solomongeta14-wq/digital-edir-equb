import { z } from 'zod';
import { paymentMethodSchema } from './member-dashboard.js';

export const equbPayoutMethodSchema = z.enum(['ROTATION', 'FIXED_ORDER', 'LOTTERY', 'MANUAL']);

export const createEqubCycleSchema = z.object({
  cycleNumber: z.coerce.number().int().min(1).max(500),
  label: z.string().trim().min(2).max(80),
  dueDate: z.string().datetime('Valid ISO due date is required'),
  expectedAmountPerMember: z.coerce.number().positive().max(10_000_000),
});

export const verifyPaymentSchema = z
  .object({
    decision: z.enum(['APPROVE', 'REJECT']),
    rejectionReason: z.string().trim().max(300).optional(),
  })
  .refine(
    (data) => data.decision !== 'REJECT' || (data.rejectionReason && data.rejectionReason.length >= 3),
    {
      message: 'Rejection reason (min 3 characters) is required when rejecting a payment',
      path: ['rejectionReason'],
    },
  );

export const conductLotterySchema = z.object({
  cycleNumber: z.coerce.number().int().min(1).max(500),
  scheduledDate: z.string().datetime('Valid ISO scheduled date is required'),
  payoutAmount: z.coerce.number().positive().max(100_000_000),
  witnesses: z.array(z.string().trim().min(2).max(100)).max(10).default([]),
  notes: z.string().trim().max(500).optional(),
});

export const completeEqubPayoutSchema = z.object({
  method: paymentMethodSchema,
  transactionReference: z.string().trim().min(3, 'Transaction reference is required').max(100),
  notes: z.string().trim().max(300).optional(),
});

export type CreateEqubCycleInput = z.infer<typeof createEqubCycleSchema>;
export type VerifyPaymentInput = z.infer<typeof verifyPaymentSchema>;
export type ConductLotteryInput = z.infer<typeof conductLotterySchema>;
export type CompleteEqubPayoutInput = z.infer<typeof completeEqubPayoutSchema>;
