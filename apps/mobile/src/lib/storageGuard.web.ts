/**
 * Storage a browser won't give. Safari with Block All Cookies (and some
 * private modes and in-app browsers) throws on any use of localStorage,
 * even looking whether it's there, and the website stuck on "Still
 * loading". GymGO keeps its settings, saved gyms, trips and the rest there
 * (AsyncStorage on the web is localStorage), so where it's refused, a
 * stand-in in memory takes its place: everything works, and is kept until
 * the tab closes, which is what the browser was asked for.
 *
 * Run first, before anything reads storage (index.ts imports it first).
 * Storage that works but is full is left alone: swapping it would hide
 * what's kept there.
 */

const PROBE = '__gymgo_storage_probe__';

/** Whether the browser refuses this storage outright (or, empty, takes nothing: Safari's old private mode). */
function refused(name: 'localStorage' | 'sessionStorage'): boolean {
  let store: Storage | null | undefined;
  try {
    store = window[name];
    if (!store) return true;
    store.getItem(PROBE);
  } catch {
    return true;
  }
  try {
    store.setItem(PROBE, '1');
    store.removeItem(PROBE);
    return false;
  } catch {
    return store.length === 0;
  }
}

/** Storage that lasts as long as the page. */
class MemoryStorage implements Storage {
  private items = new Map<string, string>();
  get length(): number {
    return this.items.size;
  }
  key(index: number): string | null {
    return [...this.items.keys()][index] ?? null;
  }
  getItem(key: string): string | null {
    return this.items.get(String(key)) ?? null;
  }
  setItem(key: string, value: string): void {
    this.items.set(String(key), String(value));
  }
  removeItem(key: string): void {
    this.items.delete(String(key));
  }
  clear(): void {
    this.items.clear();
  }
}

/** Puts a stand-in in place of each storage the browser refuses. Returns the ones it replaced. */
export function guardStorage(): string[] {
  if (typeof window === 'undefined') return [];
  const replaced: string[] = [];
  for (const name of ['localStorage', 'sessionStorage'] as const) {
    if (!refused(name)) continue;
    try {
      Object.defineProperty(window, name, { value: new MemoryStorage(), configurable: true, enumerable: true, writable: false });
      replaced.push(name);
    } catch {
      // Left as it is: the parts that use it meet the refusal as before.
    }
  }
  return replaced;
}

guardStorage();
