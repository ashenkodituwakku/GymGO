import { describe, expect, it } from 'vitest';
import { glassK, sheetBlur } from '../components/liquidGlass.web';

describe('the browser glass at your level', () => {
  it('blurs a sheet more the clearer its wash, so its words stay readable', () => {
    expect(sheetBlur(0)).toBe(8);
    expect(sheetBlur(50)).toBe(11);
    expect(sheetBlur(100)).toBe(14);
    for (let level = 5; level <= 100; level += 5) expect(sheetBlur(level)).toBeGreaterThanOrEqual(sheetBlur(level - 5));
    // Out of range is held to the ends.
    expect(sheetBlur(-20)).toBe(8);
    expect(sheetBlur(150)).toBe(14);
  });

  it('keeps the frost as set at the balance, more below it and less above', () => {
    expect(glassK(50)).toBe(1);
    expect(glassK(0)).toBeCloseTo(1.5, 6);
    expect(glassK(100)).toBeCloseTo(0.4, 6);
  });
});
