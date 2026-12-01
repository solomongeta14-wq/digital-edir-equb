import { describe, expect, it } from 'vitest';
import { getMessages } from '../lib/i18n';

describe('@equb-edir/web Module 4 member dashboard i18n', () => {
  it('provides English and Amharic labels for Dashboard, Payments, and Notifications', () => {
    const en = getMessages('en');
    const am = getMessages('am');

    expect(en.navDashboard).toBe('Dashboard');
    expect(en.paymentsTitle).toBe('Payments & Receipts');
    expect(am.navDashboard).toBe('ዳሽቦርድ');
    expect(am.notificationsTitle).toBe('ማሳወቂያዎች');
  });
});
