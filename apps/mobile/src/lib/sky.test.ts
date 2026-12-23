import { describe, expect, it } from 'vitest';
import { hexToOklch } from './looks';
import { skyAt, skyHour } from './sky';

describe('Daylight’s sky', () => {
  it('never jumps from one ten minutes to the next, midnight included', () => {
    for (const scheme of ['light', 'dark'] as const) {
      for (let step = 0; step < 144; step += 1) {
        const [now, next] = [skyAt(step / 6, scheme), skyAt((step + 1) / 6, scheme)];
        now.stops.forEach((stop, k) => {
          const [a, b] = [hexToOklch(stop)!, hexToOklch(next.stops[k]!)!];
          expect(Math.abs(a[0] - b[0])).toBeLessThan(0.03);
        });
      }
    }
  });
  it('has the sun high at midday, low at either end, and stars only by night', () => {
    expect(skyAt(12.5, 'dark').sun.y).toBeLessThan(0.1);
    expect(skyAt(6, 'dark').sun.y).toBeGreaterThan(0.35);
    expect(skyAt(6, 'dark').sun.x).toBeLessThan(skyAt(18, 'dark').sun.x);
    expect(skyAt(12, 'dark').stars).toBe(0);
    expect(skyAt(1, 'dark').stars).toBeGreaterThan(0.8);
    expect(skyAt(24, 'dark')).toEqual(skyAt(0, 'dark'));
  });
  it('moves on every ten minutes', () => {
    expect(skyHour(new Date(2026, 11, 23, 7, 4))).toBe(7);
    expect(skyHour(new Date(2026, 11, 23, 7, 19))).toBeCloseTo(7 + 1 / 6);
  });
});
