import { z } from 'zod';

export const ledgerTransactionTypeSchema = z.enum([
  'INCOME',
  'EXPENSE',
  'TRANSFER',
  'REVERSAL',
  'ADJUSTMENT',
]);

export const createLedgerEntrySchema = z.object({
  transactionType: z.enum(['INCOME', 'EXPENSE', 'TRANSFER', 'ADJUSTMENT']),
  category: z.string().trim().min(2).max(60),
  amount: z.coerce.number().positive('Amount must be positive').max(100_000_000),
  reference: z.string().trim().min(3).max(100),
  idempotencyKey: z.string().trim().min(6).max(120),
  description: z.string().trim().min(3).max(500),
  effectiveDate: z.string().datetime().optional(),
});

export const reverseLedgerEntrySchema = z.object({
  reason: z.string().trim().min(5, 'Reversal reason is required').max(300),
  idempotencyKey: z.string().trim().min(6).max(120),
});

export type CreateLedgerEntryInput = z.infer<typeof createLedgerEntrySchema>;
export type ReverseLedgerEntryInput = z.infer<typeof reverseLedgerEntrySchema>;
