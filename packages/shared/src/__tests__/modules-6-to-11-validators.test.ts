import { describe, expect, it } from 'vitest';
import {
  createAnnouncementSchema,
  createHouseholdSchema,
  createLedgerEntrySchema,
  createPaymentIntentSchema,
  reviewOrgVerificationSchema,
  reverseLedgerEntrySchema,
} from '../index.js';

describe('@equb-edir/shared Modules 6-11 validators', () => {
  it('validates Edir household and Finance ledger/reversal schemas', () => {
    expect(
      createHouseholdSchema.safeParse({
        headUserId: '11111111-1111-4111-8111-111111111111',
        householdName: 'Abebe Household',
        memberCount: 4,
      }).success,
    ).toBe(true);

    expect(
      createLedgerEntrySchema.safeParse({
        transactionType: 'INCOME',
        category: 'CONTRIBUTION',
        amount: 2500,
        reference: 'REF-100',
        idempotencyKey: 'idem-key-100',
        description: 'Monthly collection',
      }).success,
    ).toBe(true);

    expect(reverseLedgerEntrySchema.safeParse({ reason: 'No', idempotencyKey: 'abc' }).success).toBe(
      false,
    );
  });

  it('validates Communication, Payment Intent, and Super Admin verification schemas', () => {
    expect(
      createAnnouncementSchema.safeParse({
        title: 'General Meeting',
        body: 'Sunday at 10 AM in the community hall.',
        audience: 'ALL_MEMBERS',
      }).success,
    ).toBe(true);

    expect(
      createPaymentIntentSchema.safeParse({
        organizationId: '11111111-1111-4111-8111-111111111111',
        provider: 'TELEBIRR',
        amount: 1000,
      }).success,
    ).toBe(true);

    expect(
      reviewOrgVerificationSchema.safeParse({
        status: 'APPROVED',
        reviewReason: 'Documents verified',
      }).success,
    ).toBe(true);
  });
});
