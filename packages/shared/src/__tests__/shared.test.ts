import { describe, expect, it } from 'vitest';
import {
  ERROR_CODES,
  ERROR_HTTP_STATUS,
  OrganizationRole,
  PERMISSIONS,
  SYSTEM_MODULES,
  ethiopianPhoneSchema,
  hasOrganizationPermission,
  paginationQuerySchema,
} from '../index.js';

describe('@equb-edir/shared', () => {
  it('enforces organization role permissions accurately', () => {
    expect(hasOrganizationPermission(OrganizationRole.ADMIN, PERMISSIONS.ORG_UPDATE)).toBe(true);
    expect(
      hasOrganizationPermission(OrganizationRole.TREASURER, PERMISSIONS.FINANCE_VERIFY_PAYMENT),
    ).toBe(true);
    expect(
      hasOrganizationPermission(OrganizationRole.MEMBER, PERMISSIONS.FINANCE_VERIFY_PAYMENT),
    ).toBe(false);
    expect(hasOrganizationPermission(OrganizationRole.MEMBER, PERMISSIONS.MEMBER_VIEW_SELF)).toBe(
      true,
    );
  });

  it('validates Ethiopian phone numbers in +251 and 09/07 formats', () => {
    expect(ethiopianPhoneSchema.safeParse('+251911223344').success).toBe(true);
    expect(ethiopianPhoneSchema.safeParse('0911223344').success).toBe(true);
    expect(ethiopianPhoneSchema.safeParse('0711223344').success).toBe(true);
    expect(ethiopianPhoneSchema.safeParse('12345').success).toBe(false);
  });

  it('applies default pagination values and enforces upper bounds', () => {
    const defaults = paginationQuerySchema.parse({});
    expect(defaults).toEqual({ page: 1, limit: 20 });
    expect(paginationQuerySchema.safeParse({ page: 1, limit: 500 }).success).toBe(false);
  });

  it('registers all 12 system modules with foundation active', () => {
    expect(SYSTEM_MODULES).toHaveLength(12);
    expect(SYSTEM_MODULES[0]?.key).toBe('foundation');
    expect(SYSTEM_MODULES[0]?.status).toBe('active');
  });

  it('maps every error code to an HTTP status', () => {
    for (const code of Object.values(ERROR_CODES)) {
      expect(ERROR_HTTP_STATUS[code]).toBeGreaterThanOrEqual(400);
    }
  });
});
