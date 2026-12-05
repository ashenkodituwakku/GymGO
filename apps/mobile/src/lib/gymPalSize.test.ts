import { describe, expect, it } from 'vitest';
import { GYMPAL_BUTTON, GYMPAL_EDGE, GYMPAL_PILL, GYMPAL_REACH, GYMPAL_TAB } from './gymPalSize';

describe("room for GymPal's button", () => {
  it('reaches above every kind of button', () => {
    // The corner button and the pill sit EDGE up; the tab is centred on their line.
    for (const tall of [GYMPAL_BUTTON, GYMPAL_PILL.tall]) {
      expect(GYMPAL_REACH).toBeGreaterThanOrEqual(GYMPAL_EDGE + tall);
      expect(GYMPAL_REACH).toBeGreaterThanOrEqual(GYMPAL_EDGE + tall / 2 + GYMPAL_TAB.tall / 2);
    }
    expect(GYMPAL_REACH).toBe(78);
  });
});
