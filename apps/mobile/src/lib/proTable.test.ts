import { PRO_FEATURES } from '@gymgo/domain';
import { describe, expect, it, vi } from 'vitest';

vi.mock('./fonts', () => ({ BUNDLED_FACES: {} }));
import { LOOK_IDS } from './looks';
import { ACCENT_IDS } from './theme';

describe('what Pro’s table says about Appearance', () => {
  it('counts the accents and styles there are (it said 10 styles with 20)', () => {
    expect(PRO_FEATURES.find((row) => row.title === 'Themes')!.pro).toBe(`${ACCENT_IDS.length} accents, ${LOOK_IDS.length} styles, map styles`);
  });

  it('keeps each cell to a few lines', () => {
    for (const row of PRO_FEATURES) expect(row.pro.length, row.title).toBeLessThanOrEqual(48);
  });
});
