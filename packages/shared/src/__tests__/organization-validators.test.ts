import { describe, expect, it } from 'vitest';
import {
  OrganizationRole,
  OrganizationType,
  createInvitationSchema,
  createOrganizationSchema,
  joinByCodeSchema,
} from '../index.js';

describe('@equb-edir/shared organization validators', () => {
  it('validates Equb and Edir creation payloads', () => {
    expect(
      createOrganizationSchema.safeParse({
        name: 'Addis Unity Equb',
        type: OrganizationType.EQUB,
        currency: 'ETB',
        contributionAmount: 1000,
        contributionFrequency: 'MONTHLY',
      }).success,
    ).toBe(true);

    expect(
      createOrganizationSchema.safeParse({
        name: 'AB',
        type: OrganizationType.EDIR,
      }).success,
    ).toBe(false);
  });

  it('validates invitation creation and join code payloads', () => {
    const inv = createInvitationSchema.parse({});
    expect(inv.role).toBe(OrganizationRole.MEMBER);
    expect(inv.maxUses).toBe(10);

    expect(joinByCodeSchema.safeParse({ code: 'ABC123' }).success).toBe(true);
    expect(joinByCodeSchema.safeParse({ code: '12' }).success).toBe(false);
  });
});
