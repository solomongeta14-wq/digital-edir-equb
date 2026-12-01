import { describe, expect, it } from 'vitest';
import {
  createSupportRequestSchema,
  rsvpEventSchema,
  submitPaymentEvidenceSchema,
} from '../index.js';

describe('@equb-edir/shared member dashboard validators', () => {
  it('validates payment evidence submission payloads', () => {
    expect(
      submitPaymentEvidenceSchema.safeParse({
        organizationId: '11111111-1111-4111-8111-111111111111',
        amount: 1000,
        method: 'TELEBIRR',
        reference: 'TXN-12345',
      }).success,
    ).toBe(true);

    expect(
      submitPaymentEvidenceSchema.safeParse({
        organizationId: 'not-a-uuid',
        amount: -50,
        method: 'TELEBIRR',
        reference: 'A',
      }).success,
    ).toBe(false);
  });

  it('validates Edir RSVP and support request schemas', () => {
    expect(rsvpEventSchema.safeParse({ status: 'VOLUNTEER' }).success).toBe(true);
    expect(
      createSupportRequestSchema.safeParse({
        category: 'EMERGENCY',
        description: 'Family medical emergency assistance requested.',
      }).success,
    ).toBe(true);
    expect(
      createSupportRequestSchema.safeParse({
        category: 'EMERGENCY',
        description: 'Short',
      }).success,
    ).toBe(false);
  });
});
