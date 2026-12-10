/**
 * The sign-in screen's own step, kept apart from the screen (sign-in.tsx) so
 * a screen drawn again keeps it.
 *
 * A sign-in started on the sign-in screen (a new account, a password, or
 * Apple or Google), from its start until it has taken you on: only it moves
 * you on, once. The screen's own check that you're signed in waits for it.
 * The screen can be drawn again while one is under way (it becomes a sheet
 * once you're signed in, and an iPhone asking to save the password came at
 * that moment), and that new screen, seeing you signed in, went on at once,
 * using up "a new account was made"; then the first screen's own step went
 * on too, to Welcome back, over the welcome tour.
 */

let underWay = false;

/** A sign-in has started here. */
export function startSignIn(): void {
  underWay = true;
}

/** It has finished: you've been taken on, or it failed. */
export function endSignIn(): void {
  underWay = false;
}

/** Whether a sign-in started here is still to take you on. */
export function signInUnderWay(): boolean {
  return underWay;
}
