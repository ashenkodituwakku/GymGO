import { afterEach, describe, expect, it } from 'vitest';
import { focusBack } from './focusNext';

/** Just enough of an element for focusBack: where it is, its key, and whether it was focused. */
function element(key: string | null, connected: boolean) {
  return {
    isConnected: connected,
    focused: 0,
    getAttribute: (name: string) => (name === 'data-focus-key' ? key : null),
    focus() {
      this.focused++;
    },
  };
}

function page(elements: ReturnType<typeof element>[]) {
  const body = element(null, true);
  (globalThis as { document?: unknown }).document = {
    body,
    querySelectorAll: () => elements.filter((each) => each.isConnected && each.getAttribute('data-focus-key') !== null),
  };
  return body;
}

afterEach(() => {
  delete (globalThis as { document?: unknown }).document;
});

describe('focus back on what opened a panel', () => {
  it('goes back to the opener when it is still there', () => {
    const row = element(null, true);
    page([row]);
    expect(focusBack(row)).toBe(true);
    expect(row.focused).toBe(1);
  });

  it('finds the new drawing of a map pin that was drawn again', () => {
    const before = element('pin:gym-1', false);
    const other = element('pin:gym-2', true);
    const after = element('pin:gym-1', true);
    page([other, after]);
    expect(focusBack(before)).toBe(true);
    expect(after.focused).toBe(1);
    expect(other.focused).toBe(0);
  });

  it('does nothing when the opener has gone and left nothing to find', () => {
    const gone = element(null, false);
    page([]);
    expect(focusBack(gone)).toBe(false);
    expect(gone.focused).toBe(0);
  });

  it('leaves the page itself alone, and nothing at all', () => {
    const body = page([]);
    expect(focusBack(body)).toBe(false);
    expect(focusBack(null)).toBe(false);
    expect(body.focused).toBe(0);
  });
});
