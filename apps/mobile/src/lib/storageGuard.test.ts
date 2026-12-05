import { afterEach, describe, expect, it } from 'vitest';
import { guardStorage } from './storageGuard.web';

const g = globalThis as { window?: unknown };

/** A stand-in for a browser's window, whose storage behaves as given. */
function browserWith(local: () => Storage, session: () => Storage = local) {
  const win = {};
  Object.defineProperty(win, 'localStorage', { get: local, configurable: true });
  Object.defineProperty(win, 'sessionStorage', { get: session, configurable: true });
  g.window = win;
  return win as { localStorage: Storage; sessionStorage: Storage };
}

function realStorage(full = false, items: Record<string, string> = {}): Storage {
  const map = new Map(Object.entries(items));
  return {
    get length() {
      return map.size;
    },
    key: (index: number) => [...map.keys()][index] ?? null,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (full) throw new Error('QuotaExceededError');
      map.set(key, value);
    },
    removeItem: (key: string) => void map.delete(key),
    clear: () => map.clear(),
  };
}

afterEach(() => {
  delete g.window;
});

describe('storage a browser refuses', () => {
  it('puts a stand-in in place when any use of it throws (Block All Cookies)', () => {
    const win = browserWith(() => {
      throw new Error('SecurityError');
    });
    expect(guardStorage()).toEqual(['localStorage', 'sessionStorage']);
    win.localStorage.setItem('gymgo.prefs.v1', '{"country":"AU"}');
    expect(win.localStorage.getItem('gymgo.prefs.v1')).toBe('{"country":"AU"}');
    expect(win.localStorage.length).toBe(1);
    expect(win.localStorage.key(0)).toBe('gymgo.prefs.v1');
    win.localStorage.removeItem('gymgo.prefs.v1');
    expect(win.localStorage.getItem('gymgo.prefs.v1')).toBeNull();
  });

  it('leaves working storage alone', () => {
    const store = realStorage();
    const win = browserWith(() => store);
    expect(guardStorage()).toEqual([]);
    expect(win.localStorage).toBe(store);
  });

  it('leaves full storage alone: what it keeps stays readable', () => {
    const store = realStorage(true, { 'gymgo.saved.v1': '["a"]' });
    const win = browserWith(() => store);
    expect(guardStorage()).toEqual([]);
    expect(win.localStorage.getItem('gymgo.saved.v1')).toBe('["a"]');
  });

  it('replaces storage that takes nothing while empty (an old private mode)', () => {
    browserWith(() => realStorage(true));
    expect(guardStorage()).toEqual(['localStorage', 'sessionStorage']);
  });

  it('does nothing outside a browser', () => {
    expect(guardStorage()).toEqual([]);
  });
});
