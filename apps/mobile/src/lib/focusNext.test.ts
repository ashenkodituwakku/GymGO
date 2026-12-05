import { afterEach, describe, expect, it } from 'vitest';
import { focusBack, focusKeyWhenDrawn, focusNextWhenGone } from './focusNext';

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

function page(elements: ReturnType<typeof element>[], active?: unknown) {
  const body = element(null, true);
  (globalThis as { document?: unknown }).document = {
    body,
    activeElement: active ?? body,
    querySelectorAll: () => elements.filter((each) => each.isConnected && each.getAttribute('data-focus-key') !== null),
  };
  return body;
}

/** Frames run when asked, so a test can draw something between them. */
const frames: Array<() => void> = [];
const nextFrame = () => frames.shift()?.();

afterEach(() => {
  delete (globalThis as { document?: unknown }).document;
  delete (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame;
  frames.length = 0;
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

describe('focus on something once it is drawn again', () => {
  const useFrames = () => {
    (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame = (run: () => void) => frames.push(run);
  };

  it('waits for the card to come back, then focuses its menu', () => {
    useFrames();
    const elements: ReturnType<typeof element>[] = [];
    page(elements);
    focusKeyWhenDrawn('exercise-menu-0');
    nextFrame(); // the picker hasn't gone yet
    const menu = element('exercise-menu-0', true);
    elements.push(menu);
    nextFrame();
    expect(menu.focused).toBe(1);
    expect(frames).toHaveLength(0);
  });

  it('leaves focus that went somewhere else meanwhile', () => {
    useFrames();
    const menu = element('exercise-menu-0', true);
    page([menu], element(null, true));
    focusKeyWhenDrawn('exercise-menu-0');
    for (let i = 0; i < 25; i++) nextFrame();
    expect(menu.focused).toBe(0);
    expect(frames).toHaveLength(0); // and gives up, rather than waiting for ever
  });
});

describe('focus on to what follows, once something has gone', () => {
  /** A tab stop after the thing going, inside an inert box or not. */
  const stop = (label: string, inert: boolean) => ({
    label,
    focused: 0,
    getClientRects: () => [{}],
    closest: (selector: string) => (inert && selector.includes('[inert]') ? {} : null),
    focus() {
      this.focused++;
    },
  });

  it('skips what is inert (a widget being edited), to the next stop that takes focus', () => {
    (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame = (run: () => void) => frames.push(run);
    const inside = stop('Open Progress', true);
    const next = stop('Take This week off Home', false);
    const going = { isConnected: true, contains: () => false, compareDocumentPosition: () => 4 };
    const body = {};
    (globalThis as { document?: unknown }).document = { body, activeElement: body, querySelectorAll: () => [inside, next] };
    focusNextWhenGone(going);
    going.isConnected = false;
    nextFrame();
    expect(next.focused).toBe(1);
    expect(inside.focused).toBe(0);
  });
});
