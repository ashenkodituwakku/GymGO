/**
 * Safari on an iPhone raises the keyboard only for a text box focused during
 * the tap itself. Home's search is a button that opens Explore and focuses
 * its box a moment later, which left the box focused with no keyboard, to be
 * tapped again. So the tap focuses a stand-in box at once (the keyboard
 * comes up), and the real box takes the focus from it when it's there:
 * moving between text boxes keeps the keyboard up.
 *
 * Only in a browser on a touch screen; elsewhere focusing later works as it
 * is, and on a phone the app focuses its own boxes.
 */

import { Platform } from 'react-native';
import { FINE_POINTER } from './pointer';

let stand: HTMLInputElement | null = null;
let giveUp: ReturnType<typeof setTimeout> | undefined;

/** Call in the tap's own handler, before whatever will focus a text box later. */
export function holdKeyboard(): void {
  if (Platform.OS !== 'web' || FINE_POINTER || typeof document === 'undefined' || !document.body) return;
  releaseKeyboard();
  const input = document.createElement('input');
  input.type = 'text';
  input.tabIndex = -1;
  input.setAttribute('aria-hidden', 'true');
  // 16 points, so Safari doesn't zoom in on it; fixed and see-through, so nothing shows or moves.
  input.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px;border:0;padding:0;margin:0;pointer-events:none;';
  document.body.appendChild(input);
  input.focus({ preventScroll: true });
  stand = input;
  // The real box never came: the keyboard goes, rather than stay up for nothing. Long enough for a slow
  // phone opening Explore for the first time (the box took over at 1.2 seconds on a fast one).
  giveUp = setTimeout(releaseKeyboard, 4000);
}

/** Once the real box has the focus (or it isn't coming): the stand-in goes. */
export function releaseKeyboard(): void {
  clearTimeout(giveUp);
  const input = stand;
  stand = null;
  if (!input) return;
  if (document.activeElement === input) input.blur();
  input.remove();
}
