/**
 * A mouse or trackpad: a browser on a computer. Words there say "click",
 * not "tap", and keyboard shortcuts are offered.
 */

import { Platform } from 'react-native';

export const FINE_POINTER = Platform.OS === 'web' && typeof window !== 'undefined' && window.matchMedia?.('(hover: hover) and (pointer: fine)').matches === true;

/** The word for pressing something, as a sentence starts it ("Tap a day", "Click a day") and inside one. */
export const TAP = FINE_POINTER ? 'Click' : 'Tap';
export const TAP_LOWER = FINE_POINTER ? 'click' : 'tap';
