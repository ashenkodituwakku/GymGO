/**
 * What a counted set was like (lib/repCounter.ts), in plain words and numbers:
 * how long each rep took, which half of it was the lift, and whether you
 * slowed down or cut them short. It says what the camera measured and stops
 * there: it isn't a trainer and doesn't judge your form.
 *
 * No React Native here, so it is unit-tested in Node.
 */

import type { Filmed } from './filmable';
import type { Rep } from './repCounter';

export interface TimedRep {
  /** Seconds. */
  lift: number;
  lower: number;
  total: number;
  /** Of your biggest rep, 0 to 1. */
  range: number;
}

export function timedReps(reps: readonly Rep[], lift: Filmed['lift']): TimedRep[] {
  const biggest = Math.max(1, ...reps.map((rep) => rep.range));
  return reps.map((rep) => {
    const first = Math.max(0, rep.turn - rep.from) / 1000;
    const second = Math.max(0, rep.to - rep.turn) / 1000;
    return { lift: lift === 'first' ? first : second, lower: lift === 'first' ? second : first, total: first + second, range: rep.range / biggest };
  });
}

const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
export const seconds = (value: number) => `${value.toFixed(1)} s`;

/** Up to three things worth knowing, most useful first. */
export function repNotes(reps: readonly TimedRep[]): string[] {
  if (reps.length < 2) return [];
  const out: string[] = [];
  const third = Math.max(1, Math.min(3, Math.floor(reps.length / 2)));
  const start = mean(reps.slice(0, third).map((rep) => rep.lift));
  const end = mean(reps.slice(-third).map((rep) => rep.lift));
  if (reps.length >= 4 && start > 0.2) {
    const more = end / start - 1;
    if (more >= 0.2) out.push(`Your last ${third === 1 ? 'lift' : `${third} lifts`} took ${Math.round(more * 100)}% longer than your first ${third === 1 ? 'one' : third}.`);
    else if (Math.abs(more) < 0.12) out.push('You lifted at the same speed from start to finish.');
  }
  const short = reps.map((rep, k) => ({ range: rep.range, k })).filter((rep) => rep.range < 0.75);
  if (short.length === 1) out.push(`Rep ${short[0]!.k + 1} went ${Math.round(short[0]!.range * 100)}% as far as your biggest.`);
  else if (short.length > 1) out.push(`${short.length} reps went less than three quarters as far as your biggest.`);
  else if (reps.length >= 4) out.push('Every rep went about as far as the others.');
  const [up, down] = [mean(reps.map((rep) => rep.lift)), mean(reps.map((rep) => rep.lower))];
  out.push(`On average, ${seconds(up)} to lift and ${seconds(down)} to lower.`);
  return out;
}
