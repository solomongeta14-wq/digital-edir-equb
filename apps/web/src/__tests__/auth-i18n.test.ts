import { describe, expect, it } from 'vitest';
import { getMessages } from '../lib/i18n';

describe('@equb-edir/web Module 2 auth i18n', () => {
  it('provides English and Amharic labels for auth and user management pages', () => {
    const en = getMessages('en');
    const am = getMessages('am');

    expect(en.loginTitle).toBeTruthy();
    expect(en.registerTitle).toBeTruthy();
    expect(en.profileTitle).toBeTruthy();
    expect(en.adminUsersTitle).toBeTruthy();

    expect(am.loginTitle).toBeTruthy();
    expect(am.registerTitle).toBeTruthy();
    expect(am.profileTitle).toBeTruthy();
    expect(am.adminUsersTitle).toBeTruthy();
  });
});
