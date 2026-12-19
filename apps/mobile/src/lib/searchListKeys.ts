/**
 * In a browser, as most search boxes do: the down arrow goes from a search
 * box into the list under it, up and down move through it, and up from the
 * top or Escape goes back to the box. Tab still goes through it one by one.
 *
 * Mark each list under the box with `searchList(name)` and call
 * `useSearchListKeys(name, box)`; the box's own down arrow calls
 * `firstInList(name)`. The name keeps two searches apart (Explore's, kept
 * mounted on its tab, and the exercise picker's).
 */

import { useEffect, type RefObject } from 'react';
import { Platform } from 'react-native';

export const searchList = (name: string) => ({ dataSet: { searchList: name } }) as object;

const itemsOf = (name: string): HTMLElement[] =>
  typeof document === 'undefined'
    ? []
    : Array.from(document.querySelectorAll<HTMLElement>(`[data-search-list="${name}"] [role="button"]`)).filter((each) => each.getClientRects().length > 0);

/** Focus the list's first item (for the box's down arrow); says whether there was one. */
export function firstInList(name: string): boolean {
  const first = itemsOf(name)[0];
  first?.focus();
  return first !== undefined;
}

export function useSearchListKeys(name: string, box?: RefObject<unknown>) {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || !['ArrowDown', 'ArrowUp', 'Escape'].includes(event.key)) return;
      const target = event.target as HTMLElement | null;
      if (!target?.closest?.(`[data-search-list="${name}"]`)) return;
      const items = itemsOf(name);
      const at = items.indexOf(target.closest('[role="button"]') as HTMLElement);
      if (at < 0) return;
      event.preventDefault();
      // Escape stops here: it means "back to the box", not "close what holds it".
      if (event.key === 'Escape') event.stopPropagation();
      const field = box?.current as { focus?: () => void } | null | undefined;
      if (event.key === 'Escape' || (event.key === 'ArrowUp' && at === 0)) return field?.focus?.();
      items[event.key === 'ArrowDown' ? Math.min(items.length - 1, at + 1) : at - 1]?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [name, box]);
}
