/**
 * Opening the command palette from anywhere (the sidebar's Search row, ⌘K),
 * for components/CommandPalette.tsx, which is always there while signed in.
 */

import { useSyncExternalStore } from 'react';

let open = false;
/** Typed in it as it opens ("Ask your log" puts an example in). */
let first = '';
const listeners = new Set<() => void>();

export function setPalette(next: boolean, typed = ''): void {
  if (next === open) return;
  open = next;
  first = typed;
  for (const listener of listeners) listener();
}

export const paletteFirst = (): string => first;
export const paletteOpen = (): boolean => open;

export const usePaletteOpen = (): boolean =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    paletteOpen,
    () => false,
  );
