import { describe, expect, it } from 'vitest';
import { weekAwayFor } from './weekAway';

const iPhone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const iPhoneChrome = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1';
const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
const macChrome = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const windows = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

describe('weekAwayFor', () => {
  it('warns any browser on an iPhone, Safari or not, unless GymGO is open from the Home Screen', () => {
    expect(weekAwayFor({ agent: iPhone, platform: 'iPhone', touchPoints: 5, ownWindow: false })).toMatch(/^On an iPhone or iPad.*starts empty\.$/);
    expect(weekAwayFor({ agent: iPhoneChrome, platform: 'iPhone', touchPoints: 5, ownWindow: false })).toMatch(/^On an iPhone or iPad/);
    expect(weekAwayFor({ agent: iPhone, platform: 'iPhone', touchPoints: 5, ownWindow: true })).toBeNull();
  });

  it('knows an iPad by its touch screen, though it says it is a Mac', () => {
    expect(weekAwayFor({ agent: mac, platform: 'MacIntel', touchPoints: 5, ownWindow: false })).toMatch(/^On an iPhone or iPad/);
  });

  it('warns Safari on a Mac, without the Home Screen advice, and no other Mac or PC browser', () => {
    expect(weekAwayFor({ agent: mac, platform: 'MacIntel', touchPoints: 0, ownWindow: false })).toBe('Safari can clear what GymGO keeps here after a week without a visit.');
    expect(weekAwayFor({ agent: mac, platform: 'MacIntel', touchPoints: 0, ownWindow: true })).toBeNull();
    expect(weekAwayFor({ agent: macChrome, platform: 'MacIntel', touchPoints: 0, ownWindow: false })).toBeNull();
    expect(weekAwayFor({ agent: windows, platform: 'Win32', touchPoints: 0, ownWindow: false })).toBeNull();
  });
});
