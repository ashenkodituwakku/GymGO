import { describe, expect, it } from 'vitest';
import { inDialog } from './inDialog';

// Just enough of an element: what closest and querySelector would find.
const element = (inside: boolean, round: boolean) => ({ closest: () => (inside ? {} : null), querySelector: () => (round ? {} : null) }) as unknown as EventTarget;

describe('inDialog', () => {
  it('is a dialog’s key press inside it, or on the Modal’s frame round it', () => {
    expect(inDialog(element(true, false))).toBe(true);
    expect(inDialog(element(false, true))).toBe(true);
  });

  it('is the page’s anywhere else, or with nothing to go by', () => {
    expect(inDialog(element(false, false))).toBe(false);
    expect(inDialog(null)).toBe(false);
    // The window, say, which has no closest.
    expect(inDialog({} as EventTarget)).toBe(false);
  });
});
