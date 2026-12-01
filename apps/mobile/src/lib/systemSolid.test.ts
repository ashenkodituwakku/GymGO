import { describe, expect, it, vi } from 'vitest';

// The font files are for the app's bundler, not for Node.
vi.mock('./fonts', () => ({ BUNDLED_FACES: {} }));
import { watchSystemSolid } from './systemSolid';
import { setSolidAsked, solidIsAsked } from './theme';

describe('glass drawn solid when the system asks', () => {
  it("follows Windows' High Contrast (forced colours), as it does Reduce Transparency and Increase Contrast", () => {
    setSolidAsked(false);
    const asked = new Set(['(forced-colors: active)']);
    const listeners: Array<() => void> = [];
    vi.stubGlobal('window', {
      matchMedia: (query: string) => ({
        get matches() {
          return asked.has(query);
        },
        addEventListener: (_event: string, listener: () => void) => listeners.push(listener),
      }),
    });
    try {
      watchSystemSolid();
      expect(solidIsAsked()).toBe(true);
      // Turned off: the glass comes back.
      asked.clear();
      for (const listener of listeners) listener();
      expect(solidIsAsked()).toBe(false);
      // And Reduce Transparency, live.
      asked.add('(prefers-reduced-transparency: reduce)');
      for (const listener of listeners) listener();
      expect(solidIsAsked()).toBe(true);
    } finally {
      vi.unstubAllGlobals();
      setSolidAsked(false);
    }
  });
});
