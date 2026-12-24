/**
 * The end of a rest: a buzz, a chime, and the rest cleared. The rest bar on
 * the workout and Focus mode's clock both watch the same rest, and both can
 * be on screen at once (one behind the other), so it's done once per rest.
 */

import { updateSession } from './activeSession';
import { haptic } from './haptics';
import { playSound } from './sounds';

let last = 0;

/** Seconds left of a rest ending at `endsAt`, at `at` (both in ms); never below 0. */
export const timeLeft = (endsAt: number, at: number) => Math.max(0, (endsAt - at) / 1000);

export function restIsOver(endsAt: number): void {
  // One that ended a while ago, while the phone was locked, goes quietly: the lock-screen alert has already said so.
  if (last !== endsAt && Date.now() - endsAt < 3000) {
    haptic.success();
    playSound('rest-done');
  }
  last = endsAt;
  // Only this rest is cleared: a set ticked in the same moment has started the next one.
  updateSession((current) => (current.restEndsAt === endsAt ? { ...current, restEndsAt: null } : current), { activity: false });
}

/** The rest made `seconds` long from now (0 ends it). Past its length it stretches, so a clock draining against it doesn't overflow. */
export const setRestLeft = (seconds: number) =>
  updateSession((current) => ({ ...current, restEndsAt: seconds > 0 ? Date.now() + seconds * 1000 : null, restTotal: Math.max(current.restTotal, Math.ceil(seconds)) }));
