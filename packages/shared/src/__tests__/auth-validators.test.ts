import { describe, expect, it } from 'vitest';
import {
  SystemRole,
  adminUpdateUserStatusSchema,
  changePasswordSchema,
  registerSchema,
  updateProfileSchema,
} from '../index.js';

describe('@equb-edir/shared auth validators', () => {
  it('accepts valid registration with email or Ethiopian phone', () => {
    expect(
      registerSchema.safeParse({
        fullName: 'Abebe Bikila',
        email: 'abebe@example.com',
        password: 'Password123',
        preferredLocale: 'en',
      }).success,
    ).toBe(true);

    expect(
      registerSchema.safeParse({
        fullName: 'Abebe Bikila',
        phone: '+251911223344',
        password: 'Password123',
        preferredLocale: 'am',
      }).success,
    ).toBe(true);
  });

  it('rejects registration missing both email and phone or with weak password', () => {
    expect(
      registerSchema.safeParse({
        fullName: 'Abebe Bikila',
        password: 'Password123',
      }).success,
    ).toBe(false);

    expect(
      registerSchema.safeParse({
        fullName: 'Abebe Bikila',
        email: 'abebe@example.com',
        password: 'weak',
      }).success,
    ).toBe(false);
  });

  it('validates profile update, password change, and admin status schemas', () => {
    expect(updateProfileSchema.safeParse({ fullName: 'Updated Name', preferredLocale: 'am' }).success).toBe(true);
    expect(
      changePasswordSchema.safeParse({
        currentPassword: 'OldPassword1',
        newPassword: 'NewPassword2',
      }).success,
    ).toBe(true);
    expect(
      adminUpdateUserStatusSchema.safeParse({
        isActive: false,
        systemRole: SystemRole.USER,
      }).success,
    ).toBe(true);
  });
});
