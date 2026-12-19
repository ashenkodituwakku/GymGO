/**
 * Opening GymPal from anywhere in the app: a screen calls `openGymPal`, and
 * the chat (components/GymPal.tsx, always there while signed in) opens,
 * asking the question at once if there is one.
 *
 * `context` is what that screen shows, in a few plain lines (the workout you
 * built, an exercise, what a gym hasn't confirmed), sent along with the
 * question and the conversation's next ones until Start over or another
 * screen's. `about` names it, so the chat can say what GymPal was told.
 * Nothing about a real gym goes beyond what GymGO itself shows.
 *
 * A screen can also tuck GymPal's button away for a while (`tuckGymPal`):
 * Explore on a phone does while a gym's card is open, where the button sat
 * on the card's Share button.
 */

import { useSyncExternalStore } from 'react';

export interface GymPalRequest {
  question?: string;
  context?: string;
  about?: string;
  /** Ask with their training log, when they have Pro (a training programme, say). */
  withLog?: boolean;
}

type Listener = (request: GymPalRequest) => void;
const listeners = new Set<Listener>();

export function openGymPal(request: GymPalRequest = {}): void {
  for (const listener of listeners) listener(request);
}

/** For the chat: called with each request; returns the way to stop listening. */
export function onGymPalRequest(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// --- Tucking the button away ---------------------------------------------------------

/** The screens (by path) that have asked for GymPal's button to be out of the way for now. */
const tucked = new Set<string>();
const tuckListeners = new Set<() => void>();

/** Tuck GymPal's button away on this screen (its path), or bring it back. Only that screen: another tab shows it as usual. */
export function tuckGymPal(path: string, on: boolean): void {
  if (on === tucked.has(path)) return;
  if (on) tucked.add(path);
  else tucked.delete(path);
  for (const listener of tuckListeners) listener();
}

const subscribeTuck = (listener: () => void) => {
  tuckListeners.add(listener);
  return () => {
    tuckListeners.delete(listener);
  };
};

/** For the button: whether the screen at this path has tucked it away. */
export function useGymPalTucked(path: string): boolean {
  return useSyncExternalStore(subscribeTuck, () => tucked.has(path), () => false);
}
