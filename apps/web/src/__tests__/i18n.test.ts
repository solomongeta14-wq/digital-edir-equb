import { describe, expect, it } from 'vitest';
import { getMessages } from '../lib/i18n';

describe('@equb-edir/web i18n foundation', () => {
  it('returns English messages for en locale', () => {
    const msg = getMessages('en');
    expect(msg.brandName).toBe('Digital Equb & Edir');
    expect(msg.moduleActive).toBe('Active');
  });

  it('returns Amharic messages for am locale', () => {
    const msg = getMessages('am');
    expect(msg.brandName).toBe('ዲጂታል እቁብ እና እድር');
    expect(msg.moduleActive).toBe('ንቁ');
  });
});
