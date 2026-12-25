/**
 * Your main exercises, for Progress: the ones you pinned from an exercise's
 * page, or, until you pin one, the three you log most (those with a weight
 * first). Each is drawn by the figure that suits it: its estimated 1-rep
 * max, or the most reps in a set for a move done at body weight, the least
 * help for an assisted one, the longest hold, the furthest carry.
 */

import { exerciseSeries, type ExerciseMetric, type TrainingSession } from './training';
import { exerciseName, isAssisted, setMeasure } from './workout';

/** How many show before you pin any. */
export const AUTO_MAIN = 3;

/** The figure an exercise's main chart shows, and its points, oldest first; null when nothing's logged to draw. */
export function mainSeries(sessions: TrainingSession[], exerciseId: string): { metric: ExerciseMetric; points: Array<{ date: string; kg: number }> } | null {
  const measure = setMeasure(exerciseId);
  const order: ExerciseMetric[] =
    measure === 'time' ? ['longest', 'furthest'] : measure === 'distance' ? ['furthest'] : isAssisted(exerciseId) ? ['help', 'bestReps'] : ['e1rm', 'bestReps'];
  for (const metric of order) {
    const points = exerciseSeries(sessions, exerciseId, metric);
    if (points.length > 0) return { metric, points };
  }
  return null;
}

/** The exercises you've logged in the most workouts, those with a weight on them first, then by name. */
export function autoMainExercises(sessions: TrainingSession[], count = AUTO_MAIN): string[] {
  const workouts = new Map<string, number>();
  for (const session of sessions) {
    for (const exerciseId of new Set(session.exercises.map((item) => item.exerciseId))) workouts.set(exerciseId, (workouts.get(exerciseId) ?? 0) + 1);
  }
  const weighted = (exerciseId: string) => (mainSeries(sessions, exerciseId)?.metric === 'e1rm' ? 0 : 1);
  return [...workouts.keys()]
    .filter((exerciseId) => mainSeries(sessions, exerciseId) !== null)
    .sort((a, b) => weighted(a) - weighted(b) || workouts.get(b)! - workouts.get(a)! || exerciseName(a).localeCompare(exerciseName(b)))
    .slice(0, count);
}

/** What Progress shows: your pins with something logged to draw, in the order you pinned them (none if you took them all off); until you pin any, the automatic three. */
export function mainExercises(sessions: TrainingSession[], pinned: readonly string[] | null): { ids: string[]; chosen: boolean } {
  if (pinned) return { ids: pinned.filter((exerciseId) => mainSeries(sessions, exerciseId) !== null), chosen: true };
  return { ids: autoMainExercises(sessions), chosen: false };
}

/**
 * The pins after adding an exercise to Main exercises or taking it off. The
 * first change starts from the three shown until then, so adding one keeps
 * them and taking one off leaves the other two.
 */
export function togglePin(sessions: TrainingSession[], pinned: readonly string[] | null, exerciseId: string): string[] {
  const shown = mainExercises(sessions, pinned).ids;
  return shown.includes(exerciseId) ? shown.filter((item) => item !== exerciseId) : [...shown, exerciseId];
}

/** A stored list of pins as it was kept: exercise ids, each once, at most 20; null when you never chose. */
export function cleanPins(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  return [...new Set(value.filter((item): item is string => typeof item === 'string' && item.length > 0 && item.length <= 80))].slice(0, 20);
}
