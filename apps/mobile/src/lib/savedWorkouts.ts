/**
 * Saved workouts, read back into the builder's own shapes. An exercise GymGO
 * no longer has is left out, and counted, rather than shown as something else.
 */

import { usesTwentyFourHour } from '@gymgo/domain';
import { startSession } from './activeSession';
import type { SavedWorkout, SavedWorkoutPlan } from './api';
import type { TrainingSession, WeightUnit } from './training';
import { type Kit, type Muscle, type Workout, exerciseById } from './workout';
import { formatDate } from './dates';
import { minutesLabel, planMinutes } from './workoutStats';

export function workoutFromSaved(plan: SavedWorkoutPlan): { workout: Workout; missing: number } {
  const items = plan.items.flatMap((item) => {
    const exercise = exerciseById(item.exerciseId);
    if (!exercise) return [];
    // Kept without its kit (the editor, GymPal and templates keep none): its usual kit, rather than "Body weight" on a dumbbell row.
    // One that can be done with no kit at all stays as kept.
    const uses = item.uses.length > 0 || exercise.needs.length === 0 || exercise.needs.some((option) => option.length === 0) ? (item.uses as Kit[]) : exercise.needs[0]!;
    return [{ exercise, sets: item.sets, reps: item.reps, restSeconds: item.restSeconds, uses, confirmed: item.confirmed, ...(item.group ? { group: item.group } : {}), ...(item.note ? { note: item.note } : {}), ...(item.weight ? { weight: item.weight } : {}), ...(item.setReps ? { setReps: item.setReps } : {}), ...(item.setWeights ? { setWeights: item.setWeights } : {}) }];
  });
  return { workout: { items, uncovered: plan.uncovered as Muscle[] }, missing: plan.items.length - items.length };
}

/** Starts a saved workout as the one in progress. */
export function startSavedWorkout(saved: SavedWorkout, unit: WeightUnit): void {
  const { workout } = workoutFromSaved(saved.plan);
  startSession({
    name: saved.name,
    workoutId: saved.id,
    gymId: saved.gymId,
    gymName: saved.plan.gymName,
    unit,
    items: workout.items.map((item) => ({ exerciseId: item.exercise.id, sets: item.sets, reps: item.reps, restSeconds: item.restSeconds, group: item.group, note: item.note, weight: item.weight, setReps: item.setReps, setWeights: item.setWeights })),
    note: saved.plan.note ?? null,
  });
}

/**
 * What makes two plans the same: the gym, and each exercise with its sets,
 * reps and rest. The builder uses it so Save doesn't keep a second copy.
 */
export function planSignature(gymId: string | null, items: ReadonlyArray<{ exerciseId: string; sets: number; reps: string; restSeconds: number; group?: string; setReps?: readonly string[]; setWeights?: ReadonlyArray<number | null> }>): string {
  return `${gymId ?? ''}|${items.map((item) => `${item.exerciseId}:${item.sets}:${item.reps}:${item.restSeconds}${item.group ? `:${item.group}` : ''}${item.setReps ? `:${item.setReps.join('/')}` : ''}${item.setWeights ? `:${item.setWeights.join('/')}` : ''}`).join(',')}`;
}

/** A saved name ends with its gym ("Legs · Equinox"); the line under it names the gym, so the title needn't. */
export function libraryTitle(name: string, gymName: string | null | undefined): string {
  const suffix = gymName ? ` · ${gymName}` : null;
  return suffix && name.endsWith(suffix) && name.length > suffix.length ? name.slice(0, -suffix.length) : name;
}

const GOAL_SHORT: Record<string, string> = { strength: 'Strength', muscle: 'Muscle', endurance: 'Endurance' };

/**
 * The line under each saved workout: its goal, size, roughly how long it
 * takes (as its page works it out), gym and day. Two with the same title
 * saved the same day also get the time, to tell them apart.
 */
export function libraryDetails(workouts: SavedWorkout[], locale?: string): Map<string, string> {
  const day = (workout: SavedWorkout) => formatDate(workout.createdAt, { day: 'numeric', month: 'short' }, locale);
  const seen = new Map<string, number>();
  for (const workout of workouts) {
    const key = `${libraryTitle(workout.name, workout.plan.gymName)}|${day(workout)}`;
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  const lines = new Map<string, string>();
  for (const workout of workouts) {
    const count = workout.plan.items.length;
    const twin = (seen.get(`${libraryTitle(workout.name, workout.plan.gymName)}|${day(workout)}`) ?? 0) > 1;
    const when = twin
      ? // The time kept on one line ("5:07 PM", not "5:07" then "PM").
        `${day(workout)}, ${new Date(workout.createdAt).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit', ...(usesTwentyFourHour() ? { hour12: false } : {}) }).replace(/\s/g, '\u00a0')}`
      : day(workout);
    lines.set(
      workout.id,
      [
        workout.plan.goal ? GOAL_SHORT[workout.plan.goal] : null,
        `${count} exercise${count === 1 ? '' : 's'}`,
        count ? minutesLabel(planMinutes(workout.plan.items.map((item) => ({ sets: item.sets, restSeconds: item.restSeconds, cardio: exerciseById(item.exerciseId)?.cardio })))) : null,
        workout.plan.gymName,
        when,
      ]
        .filter(Boolean)
        .join(' · '),
    );
  }
  return lines;
}

/**
 * How often each saved workout has been done (sessions started from it),
 * when last, and how long it usually takes you: the middle of your last 5
 * times, in whole minutes (left out when none took a minute or more).
 */
export function workoutUse(sessions: readonly TrainingSession[]): Map<string, { count: number; last: string; minutes?: number }> {
  const times = new Map<string, Array<{ at: string; minutes: number }>>();
  for (const session of sessions) {
    if (!session.workoutId) continue;
    const minutes = Math.round((Date.parse(session.finishedAt) - Date.parse(session.startedAt)) / 60_000);
    times.set(session.workoutId, [...(times.get(session.workoutId) ?? []), { at: session.finishedAt, minutes }]);
  }
  const use = new Map<string, { count: number; last: string; minutes?: number }>();
  for (const [workoutId, done] of times) {
    const newest = [...done].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
    const recent = newest.slice(0, 5).map((each) => each.minutes).filter((minutes) => minutes >= 1).sort((a, b) => a - b);
    const middle = recent.length ? recent[Math.floor((recent.length - 1) / 2)]! : null;
    use.set(workoutId, { count: done.length, last: newest[0]!.at, ...(middle !== null ? { minutes: middle } : {}) });
  }
  return use;
}

/** "Done once, on 24 Nov", "Done 3 times, last on 24 Nov · usually 52 min" (the year when it isn't this one). */
export function doneLine(use: { count: number; last: string; minutes?: number }, now: Date = new Date(), locale?: string): string {
  const date = new Date(use.last);
  const day = formatDate(date, { day: 'numeric', month: 'short', ...(date.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}) }, locale);
  const line = use.count === 1 ? `Done once, on ${day}` : `Done ${use.count} times, last on ${day}`;
  // Done twice or more: how long it usually takes you, from your own times.
  if (use.count < 2 || !use.minutes) return line;
  const usually = use.minutes < 60 ? `${use.minutes} min` : `${Math.floor(use.minutes / 60)} h${use.minutes % 60 ? ` ${use.minutes % 60} min` : ''}`;
  return `${line} · usually ${usually}`;
}
