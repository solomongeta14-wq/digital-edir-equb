import { describe, expect, it } from 'vitest';
import {
  completeEqubPayoutSchema,
  conductLotterySchema,
  createEqubCycleSchema,
  verifyPaymentSchema,
} from '../index.js';

describe('@equb-edir/shared Equb Admin validators', () => {
  it('requires rejectionReason when rejecting a payment', () => {
    expect(verifyPaymentSchema.safeParse({ decision: 'APPROVE' }).success).toBe(true);
    expect(verifyPaymentSchema.safeParse({ decision: 'REJECT' }).success).toBe(false);
    expect(
      verifyPaymentSchema.safeParse({
        decision: 'REJECT',
        rejectionReason: 'Invalid bank slip reference',
      }).success,
    ).toBe(true);
  });

  it('validates cycle creation, lottery draw, and payout completion schemas', () => {
    expect(
      createEqubCycleSchema.safeParse({
        cycleNumber: 1,
        label: 'Cycle 1',
        dueDate: new Date().toISOString(),
        expectedAmountPerMember: 1000,
      }).success,
    ).toBe(true);

    expect(
      conductLotterySchema.safeParse({
        cycleNumber: 1,
        scheduledDate: new Date().toISOString(),
        payoutAmount: 10000,
        witnesses: ['Witness A', 'Witness B'],
      }).success,
    ).toBe(true);

    expect(
      completeEqubPayoutSchema.safeParse({
        method: 'BANK_TRANSFER',
        transactionReference: 'CBE-PAYOUT-001',
      }).success,
    ).toBe(true);
  });
});
