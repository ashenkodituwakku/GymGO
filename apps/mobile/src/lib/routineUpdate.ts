/**
 * "Update Push to match today" on the finish summary (app/train.tsx): a
 * workout started from one of My workouts that went differently (an
 * exercise added, dropped or moved, more or fewer sets) can change the
 * saved one to match. What changes is said first, so a day you skipped an
 * exercise doesn't quietly drop it from the plan.
 *
 * An exercise kept keeps its reps, rest and kit from the plan; only its
 * sets follow the day (working sets: warm-ups aren't part of a plan), and
 * its weight, where the plan sets one, becomes the day's heaviest. One
 * added takes its reps from what you did. A superset stays only where its
 * neighbours still share its letter.
 *
 * No React Native here, so it is unit-tested in Node.
 */

import type { SavedWorkoutPlan } from './api';
import { toKg, workingSets, type LoggedExercise, type TrainingSession } from './training';
import { resizePerSet } from './planEdit';

type PlanItem = SavedWorkoutPlan['items'][number];

export interface RoutineChange {
  changed: boolean;
  added: number;
  removed: number;
  /** Exercises kept whose number of sets changed. */
  sets: number;
  /** Exercises kept with a weight in the plan that the day's heaviest set differs from. */
  weights: number;
  moved: boolean;
}

/** Most exercises a saved workout holds (the server's limit). */
const MOST = 12;

/** Reps for an exercise added on the day, as plans write them: "8", "8–10", "30 s", "40 m". */
function repsFrom(logged: LoggedExercise): string {
  const sets = workingSets(logged.sets);
  const range = (values: number[], unit = '') => {
    const low = Math.min(...values);
    const high = Math.max(...values);
    return `${low === high ? low : `${low}–${high}`}${unit}`;
  };
  const metres = sets.map((set) => set.metres ?? 0).filter((value) => value > 0);
  if (metres.length) return range(metres.map(Math.round), ' m');
  const seconds = sets.map((set) => set.seconds ?? 0).filter((value) => value > 0);
  if (seconds.length) return range(seconds.map(Math.round), ' s');
  const reps = sets.map((set) => set.reps).filter((value) => value > 0);
  return reps.length ? range(reps) : '8–12';
}

/** The heaviest working set's weight, in kilograms, to the hundredth; null with no weight on it. */
export function topWeightKg(logged: LoggedExercise, unit: TrainingSession['unit']): number | null {
  const weights = workingSets(logged.sets)
    .map((set) => set.weight)
    .filter((weight): weight is number => weight !== null && weight > 0);
  return weights.length ? Math.round(toKg(Math.max(...weights), unit) * 100) / 100 : null;
}

/** Each working set's weight, in kilograms, to the hundredth; null for a set with none. */
function setWeightsKg(logged: LoggedExercise, unit: TrainingSession['unit']): Array<number | null> {
  return workingSets(logged.sets).map((set) => (set.weight !== null && set.weight > 0 ? Math.round(toKg(set.weight, unit) * 100) / 100 : null));
}

const sameWeight = (a: number | null | undefined, b: number | null | undefined) =>
  (a ?? null) === null ? (b ?? null) === null : b !== null && b !== undefined && Math.abs(a! - b) < 0.05;

/** Each logged exercise paired with the plan item it came from (the first unused one with its id), or null if added. */
function pair(plan: SavedWorkoutPlan, session: TrainingSession): Array<{ logged: LoggedExercise; from: number | null }> {
  const used = new Set<number>();
  return session.exercises
    .filter((logged) => workingSets(logged.sets).length > 0)
    .map((logged) => {
      const from = plan.items.findIndex((item, at) => !used.has(at) && item.exerciseId === logged.exerciseId);
      if (from >= 0) used.add(from);
      return { logged, from: from >= 0 ? from : null };
    });
}

/** How the day differed from the saved workout it started from. */
export function routineChange(plan: SavedWorkoutPlan, session: TrainingSession): RoutineChange {
  const pairs = pair(plan, session);
  const kept = pairs.filter((entry) => entry.from !== null);
  const added = pairs.length - kept.length;
  const removed = plan.items.length - kept.length;
  const sets = kept.filter((entry) => workingSets(entry.logged.sets).length !== plan.items[entry.from!]!.sets).length;
  const weights = kept.filter((entry) => {
    // A weight for each set: any set lifted at another weight (the ones past the plan's end count as sets).
    const each = plan.items[entry.from!]!.setWeights;
    if (each) return setWeightsKg(entry.logged, session.unit).some((weight, at) => at < each.length && !sameWeight(each[at], weight));
    const planned = plan.items[entry.from!]!.weight;
    const top = topWeightKg(entry.logged, session.unit);
    return planned !== undefined && top !== null && Math.abs(top - planned) >= 0.05;
  }).length;
  const order = kept.map((entry) => entry.from!);
  const moved = order.some((at, index) => index > 0 && at < order[index - 1]!);
  return { changed: added > 0 || removed > 0 || sets > 0 || weights > 0 || moved, added, removed, sets, weights, moved };
}

/** The saved workout as the day went, ready to send; null when there's nothing to keep or too much. */
export function routineFromSession(plan: SavedWorkoutPlan, session: TrainingSession): Omit<SavedWorkoutPlan, 'version'> | null {
  const pairs = pair(plan, session);
  if (pairs.length === 0 || pairs.length > MOST) return null;
  const items: PlanItem[] = pairs.map(({ logged, from }) => {
    const sets = Math.min(10, Math.max(1, workingSets(logged.sets).length));
    if (from === null) return { exerciseId: logged.exerciseId, sets, reps: repsFrom(logged), restSeconds: 90, uses: [], confirmed: false };
    const planned = plan.items[from]!;
    const top = planned.weight !== undefined ? topWeightKg(logged, session.unit) : null;
    // Set-by-set targets follow the new number of sets: the last again for a set added, the ones past the end dropped.
    // A weight for each set becomes what each set was lifted at.
    return {
      ...planned,
      sets,
      ...(top !== null ? { weight: top } : {}),
      ...(planned.setReps ? { setReps: resizePerSet(planned.setReps, sets, '') } : {}),
      ...(planned.setWeights ? { setWeights: resizePerSet(setWeightsKg(logged, session.unit), sets, null) } : {}),
    };
  });
  // A superset only where a neighbour still shares the letter.
  const grouped = items.map((item, at) => {
    if (!item.group) return item;
    const together = items[at - 1]?.group === item.group || items[at + 1]?.group === item.group;
    if (together) return item;
    const { group: _group, ...rest } = item;
    return rest;
  });
  const { version: _version, ...rest } = plan;
  return { ...rest, items: grouped };
}

/** "1 exercise added, 2 with different sets", said before it's changed. */
export function changeLine(change: RoutineChange): string {
  const parts = [
    change.added ? `${change.added} ${change.added === 1 ? 'exercise' : 'exercises'} added` : null,
    change.removed ? `${change.removed} not done` : null,
    change.sets ? `${change.sets} with different sets` : null,
    change.weights ? `${change.weights} with new ${change.weights === 1 ? 'weight' : 'weights'}` : null,
    change.moved && !change.added && !change.removed ? 'a new order' : null,
  ].filter(Boolean);
  return parts.join(', ');
}
