/**
 * Opening the command palette from anywhere (the sidebar's Search row, ⌘K),
 * for components/CommandPalette.tsx, which is always there while signed in.
 */

import { useSyncExternalStore } from 'react';

let open = false;
const listeners = new Set<() => void>();

export function setPalette(next: boolean): void {
  if (next === open) return;
  open = next;
  for (const listener of listeners) listener();
}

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
