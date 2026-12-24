/**
 * Against last time, live (GymGO Pro): the sets you've ticked so far beside
 * the same ones last time you did each exercise, set for set. So it's fair
 * from the first set on, whatever order you do them in: three sets of bench
 * are compared with last time's first three, not with the whole workout.
 *
 * No React here, so it's unit-tested in Node.
 */

import type { ActiveItem } from './activeSession';
import { fromKg, isTimedSet, lastTime, parseReps, parseWeight, toKg, type TrainingSession, type WeightUnit } from './training';
import { isAssisted, setMeasure } from './workout';

export interface LiveCompare {
  /** Sets that had one to compare with. */
  sets: number;
  /** More (or less) lifted than then, in your unit; null when none of them had a weight. */
  weight: number | null;
  /** More (or fewer) reps, over the ones at body weight. */
  reps: number;
}

export function againstLast(items: ReadonlyArray<Pick<ActiveItem, 'exerciseId' | 'reps' | 'sets'>>, history: TrainingSession[], unit: WeightUnit, workoutId: string | null = null): LiveCompare | null {
  let [sets, kg, reps, weighed] = [0, 0, 0, false];
  for (const item of items) {
    if (setMeasure(item.exerciseId, item.reps) !== 'reps' || isAssisted(item.exerciseId)) continue;
    const now = item.sets.filter((set) => set.done && set.kind !== 'warmup');
    if (now.length === 0) continue;
    const last = lastTime(history, item.exerciseId, workoutId);
    const then = last?.sets.filter((set) => !isTimedSet(set)) ?? [];
    for (const [k, set] of now.slice(0, then.length).entries()) {
      const was = then[k]!;
      const weight = parseWeight(set.weight);
      const did = parseReps(set.reps) ?? 0;
      const [mine, theirs] = [typeof weight === 'number' ? toKg(weight, unit) : 0, was.weight ? toKg(was.weight, last!.unit) : 0];
      sets += 1;
      if (mine > 0 || theirs > 0) {
        weighed = true;
        kg += mine * did - theirs * was.reps;
      } else reps += did - was.reps;
    }
  }
  return sets === 0 ? null : { sets, weight: weighed ? Math.round(fromKg(kg, unit)) : null, reps };
}

export interface CompareWords {
  way: 'ahead' | 'level' | 'behind';
  text: string;
}

/** "120 kg ahead of last time", "2 reps behind last time", "Level with last time". */
export function compareWords({ weight, reps }: LiveCompare, unit: WeightUnit): CompareWords {
  const [value, said] = weight ? [weight, `${Math.abs(weight).toLocaleString('en')}\u00a0${unit}`] : [reps, `${Math.abs(reps)} rep${Math.abs(reps) === 1 ? '' : 's'}`];
  if (value === 0) return { way: 'level', text: 'Level with last time' };
  return { way: value > 0 ? 'ahead' : 'behind', text: `${said} ${value > 0 ? 'ahead of' : 'behind'} last time` };
}
