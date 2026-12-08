/**
 * A mouse or trackpad: a browser on a computer. Words there say "click",
 * not "tap", and keyboard shortcuts are offered.
 */

import { Platform } from 'react-native';

export const FINE_POINTER = Platform.OS === 'web' && typeof window !== 'undefined' && window.matchMedia?.('(hover: hover) and (pointer: fine)').matches === true;

/** The word for pressing something, as a sentence starts it ("Tap a day", "Click a day") and inside one. */
export const TAP = FINE_POINTER ? 'Click' : 'Tap';
export const TAP_LOWER = FINE_POINTER ? 'click' : 'tap';

export type Slop = number | { top?: number; bottom?: number; left?: number; right?: number } | null | undefined;

/**
 * How far past each edge a pressable's hitSlop reaches, or null when it reaches nowhere. A browser ignores
 * hitSlop, so a touch screen gets a clear view of this size (components/motion.tsx, withSlop).
 */
export function slopEdges(slop: Slop): { top: number; bottom: number; left: number; right: number } | null {
  if (slop == null) return null;
  const { top = 0, bottom = 0, left = 0, right = 0 } = typeof slop === 'number' ? { top: slop, bottom: slop, left: slop, right: slop } : slop;
  return top || bottom || left || right ? { top, bottom, left, right } : null;
}
