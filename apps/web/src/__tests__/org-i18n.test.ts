import { describe, expect, it } from 'vitest';
import { getMessages } from '../lib/i18n';

describe('@equb-edir/web Module 3 organization i18n', () => {
  it('provides English and Amharic labels for Organizations navigation and title', () => {
    const en = getMessages('en');
    const am = getMessages('am');
    expect(en.navOrganizations).toBe('Organizations');
    expect(am.navOrganizations).toBe('ማህበራት');
  });
});
