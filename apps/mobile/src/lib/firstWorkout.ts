/**
 * The welcome tour's first workout (components/WelcomeSetup.tsx), from what
 * you answered there: what you train for, how long you've trained, gym or
 * home (and the kit you have), how long you have, and what to work.
 *
 * GymPal builds it, once for each account (the server's POST
 * /api/gympal/starter), from the exercises your kit allows. When it can't
 * (it isn't on, it has built yours already, it's slow), GymGO's own builder
 * does (lib/workout.ts generateWorkout, as Build a workout uses), and the
 * screen says which built it. Start later keeps it on this device, for
 * Home's Up next, until you start it or put it away.
 *
 * No React Native here, so it is unit-tested in Node.
 */

import { EXERCISES, TYPICAL_KIT, generateWorkout, setMeasure, wayToDo, type Goal, type Kit, type Length, type Muscle } from './workout';

export type Level = 'new' | 'some' | 'lots';
export type Place = 'gym' | 'home';
export type Focus = 'full' | 'upper' | 'lower' | 'core';

/** How long a session can be, in minutes, as the question offers. */
export const MINUTES = [30, 45, 60, 90] as const;
export type Minutes = (typeof MINUTES)[number];

/** Kit people have at home, as the question offers it (the server knows the same ids: gymPalStarter.ts). */
export const HOME_KIT = ['dumbbells', 'barbells', 'bench', 'power_rack', 'treadmill', 'rower', 'assault_bike'] as const satisfies readonly Kit[];
export type HomeKit = (typeof HOME_KIT)[number];

export interface SetupAnswers {
  goal: Goal | null;
  level: Level | null;
  place: Place | null;
  /** At home: what they have. Body weight is always there. */
  kit: HomeKit[];
  minutes: Minutes | null;
  focus: Focus | null;
  /** Days a week. */
  days: number | null;
}

/** The muscles each focus works, as the builder's presets do (Full body as its own). */
export const FOCUS_MUSCLES: Record<Focus, Muscle[]> = {
  full: ['chest', 'upper-back', 'quadriceps', 'hamstring', 'deltoids', 'abs'],
  upper: ['chest', 'upper-back', 'deltoids', 'biceps', 'triceps'],
  lower: ['quadriceps', 'gluteal', 'hamstring', 'calves'],
  core: ['abs', 'obliques', 'lower-back'],
};

export const FOCUS_NAME: Record<Focus, string> = { full: 'Full body', upper: 'Upper body', lower: 'Lower body', core: 'Core' };

/** A workout to start: what the session takes (lib/activeSession.ts startSession), its name and who built it. */
export interface FirstWorkoutPlan {
  name: string;
  /** GymPal's word on why it's built this way. */
  note: string | null;
  by: 'gympal' | 'gymgo';
  items: Array<{ exerciseId: string; sets: number; reps: string; restSeconds: number }>;
}

/**
 * The kit the workout may use: yours at home (body weight always), else a
 * typical gym's. New to lifting, a gym's barbell and squat rack are left
 * out: dumbbells, cables and machines are easier to learn first.
 */
export function kitFor(answers: Pick<SetupAnswers, 'place' | 'kit' | 'level'>): Kit[] {
  if (answers.place === 'home') return [...answers.kit];
  return answers.level === 'new' ? TYPICAL_KIT.filter((kit) => kit !== 'barbells' && kit !== 'squat_rack') : [...TYPICAL_KIT];
}

/** How many exercises fit the time: 4 in half an hour, 6 in 45 minutes, 8 in an hour or more. */
export function lengthFor(minutes: Minutes | null): Length {
  if (minutes === null) return 6;
  return minutes <= 30 ? 4 : minutes <= 45 ? 6 : 8;
}

/** The exercises GymPal may choose from: every one the kit allows, as the server reads them. */
export function starterCatalogue(answers: Pick<SetupAnswers, 'place' | 'kit' | 'level'>): Array<{ id: string; name: string; measure: 'reps' | 'time' | 'distance' }> {
  const kit = new Set(kitFor(answers));
  return EXERCISES.filter((exercise) => wayToDo(exercise, kit) !== null).map((exercise) => ({ id: exercise.id, name: exercise.name, measure: setMeasure(exercise.id) }));
}

/** The name GymGO's own build goes by: what it works, and where when it's home. */
export function planName(answers: Pick<SetupAnswers, 'focus' | 'place'>): string {
  return `${FOCUS_NAME[answers.focus ?? 'full']}${answers.place === 'home' ? ' at home' : ''}`;
}

/**
 * GymGO's own build from the answers: the builder's, for the focus's
 * muscles, the goal (building muscle if none) and the time. New to lifting,
 * a set fewer of each (two at least) while the moves are learnt.
 */
export function buildLocally(answers: SetupAnswers, seed = 1): FirstWorkoutPlan {
  const workout = generateWorkout({
    muscles: FOCUS_MUSCLES[answers.focus ?? 'full'],
    available: kitFor(answers),
    confirmed: [],
    goal: answers.goal ?? 'muscle',
    length: lengthFor(answers.minutes),
    seed,
  });
  return {
    name: planName(answers),
    note: null,
    by: 'gymgo',
    items: workout.items.map((item) => ({
      exerciseId: item.exercise.id,
      sets: answers.level === 'new' && !item.exercise.cardio ? Math.max(2, item.sets - 1) : item.sets,
      reps: item.reps,
      restSeconds: item.restSeconds,
    })),
  };
}

/** The answers as the server takes them (gymPalStarter.ts readStarterAnswers): its fixed choices, or null. */
export function starterAnswers(answers: SetupAnswers): Record<string, unknown> {
  return {
    goal: answers.goal,
    level: answers.level,
    place: answers.place,
    kit: answers.place === 'home' ? answers.kit : [],
    minutes: answers.minutes,
    focus: answers.focus,
    days: answers.days,
  };
}

/** The first workout, kept on this device for Home until it's started or put away: whose it is, and when it was made. */
export interface KeptFirstWorkout extends FirstWorkoutPlan {
  /** The account it was built for: another signed in on this device doesn't see it. */
  accountId: string | null;
  madeAt: string;
}

/** What was stored, if it's a first workout; anything else reads as none. */
export function readKeptFirstWorkout(stored: unknown): KeptFirstWorkout | null {
  if (!stored || typeof stored !== 'object') return null;
  const raw = stored as Record<string, unknown>;
  if (typeof raw.name !== 'string' || !raw.name.trim() || raw.name.length > 80) return null;
  if (raw.by !== 'gympal' && raw.by !== 'gymgo') return null;
  if (typeof raw.madeAt !== 'string' || !Number.isFinite(Date.parse(raw.madeAt))) return null;
  if (!Array.isArray(raw.items) || raw.items.length === 0 || raw.items.length > 12) return null;
  const items: FirstWorkoutPlan['items'] = [];
  for (const item of raw.items as Array<Record<string, unknown> | null>) {
    if (!item || typeof item.exerciseId !== 'string' || typeof item.reps !== 'string') return null;
    if (typeof item.sets !== 'number' || !Number.isInteger(item.sets) || item.sets < 1 || item.sets > 10) return null;
    if (typeof item.restSeconds !== 'number' || item.restSeconds < 0 || item.restSeconds > 600) return null;
    items.push({ exerciseId: item.exerciseId, sets: item.sets, reps: item.reps, restSeconds: item.restSeconds });
  }
  return {
    name: raw.name,
    note: typeof raw.note === 'string' && raw.note.trim() ? raw.note : null,
    by: raw.by,
    items,
    accountId: typeof raw.accountId === 'string' ? raw.accountId : null,
    madeAt: raw.madeAt,
  };
}
