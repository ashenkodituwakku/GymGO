/**
 * What the muscle map shows (app/muscles.tsx): how brightly each muscle is
 * lit, by when you last trained it or by its sets, and what to do for one.
 *
 * No React Native here, so it is unit-tested in Node.
 */

import { muscleBalance, weeklyMuscleSets } from './insights';
import { recoveryMap } from './recovery';
import type { TrainingSession } from './training';
import { EXERCISES, MUSCLES, type Exercise, type Muscle } from './workout';

export type Levels = ReadonlyMap<Muscle, number>;

/** Brightest today, well lit for three days, then fading over a fortnight; dark if it isn't in your log. */
export const restLevel = (days: number | null): number => (days === null ? 0 : days <= 3 ? 0.9 - days * 0.05 : Math.max(0.12, 0.5 * Math.exp(-(days - 3) / 6)));

export const restLevels = (sessions: TrainingSession[], now: Date = new Date()): Levels => new Map(recoveryMap(sessions, now).map((rest) => [rest.muscle, restLevel(rest.days)]));

/** By sets, against your most-trained muscle. */
const setLevel = (sets: number, most: number) => (sets > 0 && most > 0 ? 0.1 + 0.75 * (sets / most) : 0);

export function setLevels(sessions: TrainingSession[], days = 28, now: Date = new Date()): Levels {
  const { muscles } = muscleBalance(sessions, days, now);
  const most = Math.max(0, ...muscles.map((item) => item.sets));
  return new Map(muscles.map((item) => [item.muscle, setLevel(item.sets, most)]));
}

export interface WeekFrame {
  start: number;
  /** How brightly each muscle is lit for its sets that week. */
  levels: Levels;
}

/** Your last `weeks` weeks, oldest first, each lit against the busiest week any muscle had, so a big week looks it. */
export function weekFrames(sessions: TrainingSession[], weeks = 12, now: Date = new Date()): WeekFrame[] {
  const each = MUSCLES.map(({ id }) => ({ id, weeks: weeklyMuscleSets(sessions, id, weeks, now) }));
  const most = Math.max(0, ...each.flatMap((muscle) => muscle.weeks.map((week) => week.sets)));
  return Array.from({ length: weeks }, (_, at) => ({
    start: each[0]!.weeks[at]!.start,
    levels: new Map(each.map((muscle) => [muscle.id, setLevel(muscle.weeks[at]!.sets, most)])),
  }));
}

/** What trains a muscle: the ones you've done most first, then moves that work it with others, then on its own. */
export function trainsIt(muscle: Muscle, done: ReadonlyMap<string, { sessions: number }>, exercises: Exercise[] = EXERCISES): Exercise[] {
  const times = (exercise: Exercise) => done.get(exercise.id)?.sessions ?? 0;
  return exercises
    .filter((exercise) => exercise.primary.includes(muscle) && !exercise.own?.archived)
    .map((exercise, at) => ({ exercise, at }))
    .sort((a, b) => times(b.exercise) - times(a.exercise) || Number(b.exercise.compound) - Number(a.exercise.compound) || a.at - b.at)
    .map(({ exercise }) => exercise);
}
