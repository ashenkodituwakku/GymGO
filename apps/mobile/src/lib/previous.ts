/**
 * "Previous", beside each set as you train: the set at the same place last
 * time you did the exercise (a warm-up beside a warm-up, the second working
 * set beside the second), in this workout's unit. Tap it to copy it in.
 *
 * No React Native here, so it is unit-tested in Node.
 */

import { cardioDistanceLabel, distanceInput, typedDistance } from './distanceUnit';
import { clockLabel, distanceLabel, fromKg, isDoneSet, isTimedSet, toKg, type LoggedSet, type SetKind, type WeightUnit } from './training';

const isWarmUp = (set: { kind?: SetKind }) => set.kind === 'warmup';

/** Weights as a gym loads them: kilograms to the half, pounds to the whole. */
function loadable(weight: number, unit: WeightUnit): number {
  return unit === 'kg' ? Math.round(weight * 2) / 2 : Math.round(weight);
}

export interface PreviousSet {
  /** What to type in: the weight (empty for body weight) and the reps (empty for a set by the clock or tape). */
  weight: string;
  reps: string;
  /** A set by the clock: its time as a clock ("1:30"); by the tape, its metres ("40"), or cardio's km or miles ("5.2"). */
  time?: string;
  distance?: string;
  /** "95 × 5", "12 reps", "+10 × 8" (added to body weight), "\u221220 × 8" (help, typed in as 20), "1:30", "24 × 40 m". */
  label: string;
}

export function previousSet(
  last: { sets: readonly LoggedSet[]; unit: WeightUnit } | null,
  sets: ReadonlyArray<{ kind?: SetKind }>,
  at: number,
  unit: WeightUnit,
  /** A body-weight move: its weight was added to you, so it reads "+10 × 8". */
  added = false,
  /** Whose sets: a treadmill's or bike's distance is in your unit (km or mi), a rower's in metres (lib/distanceUnit.ts). */
  exerciseId?: string,
): PreviousSet | null {
  const here = sets[at];
  if (!last || !here) return null;
  // Its place among sets of its own sort (warm-ups, or the rest), and the same place last time.
  const warm = isWarmUp(here);
  const place = sets.slice(0, at).filter((set) => isWarmUp(set) === warm).length;
  const then = last.sets.filter((set) => isDoneSet(set) && isWarmUp(set) === warm)[place];
  if (!then) return null;
  const weight = then.weight === null || then.weight <= 0 ? null : loadable(fromKg(toKg(then.weight, last.unit), unit), unit);
  if (isTimedSet(then)) {
    // A treadmill's or bike's in your unit (km or mi); a rower's or a carry's in metres.
    const input = distanceInput(exerciseId, !!then.seconds);
    const far = then.metres ? (input === 'm' ? distanceLabel(then.metres) : cardioDistanceLabel(then.metres)) : null;
    // A clock, as the time boxes beside it show ("0:45", not "45 s").
    const time = then.seconds ? clockLabel(then.seconds) : null;
    const what = [far, time].filter(Boolean).join(' in ');
    return {
      weight: weight === null ? '' : String(weight),
      reps: '',
      ...(then.seconds ? { time: clockLabel(then.seconds) } : {}),
      ...(then.metres ? { distance: typedDistance(then.metres, input) } : {}),
      label: weight === null ? what : `${weight} × ${what}`,
    };
  }
  // Help (an assisted pull-up, kept below zero): typed in as the amount, shown below zero.
  if (then.weight !== null && then.weight < 0) {
    const help = loadable(fromKg(toKg(-then.weight, last.unit), unit), unit);
    return { weight: String(help), reps: String(then.reps), label: `\u2212${help} × ${then.reps}` };
  }
  return {
    weight: weight === null ? '' : String(weight),
    reps: String(then.reps),
    label: weight === null ? `${then.reps} reps` : `${added ? '+' : ''}${weight} × ${then.reps}`,
  };
}
