/**
 * Changing a workout after it's logged (app/session-edit.tsx), or logging
 * one afterwards: its sets as rows to type in, and back again, checked so
 * nothing is quietly dropped.
 * A set left blank says so rather than vanishing; a blank weight is body
 * weight, as when logging.
 *
 * No React Native here, so it is unit-tested in Node.
 */

import {
  clockLabel,
  isDoneSet,
  isTimedSet,
  parseDistance,
  parseReps,
  parseTime,
  loggedWeight,
  parseWeight,
  typedWeight,
  repRange,
  setTags,
  type DraftSet,
  type LoggedExercise,
  type LoggedSet,
  type SetMeasure,
  type TrainingSession,
  type WeightUnit,
} from './training';
import { emptyWorkoutName } from './again';
import { distanceInput, distanceWords, typedDistance as distanceTyped } from './distanceUnit';
import { exerciseName, setMeasure, tracksDistance } from './workout';

export interface EditedExercise {
  exerciseId: string;
  sets: DraftSet[];
  /** Reps, or a time (a plank) or distance (a carry): which boxes its sets have. */
  measure: SetMeasure;
  /** Logging one afterwards from a saved workout: the reps it planned ("8–12"), for a set with no last time. */
  aim?: string;
}

/** How a logged exercise was measured: by its sets (a time or distance), else by what GymGO knows of it. */
function loggedMeasure(exerciseId: string, sets: readonly LoggedSet[]): SetMeasure {
  const timed = sets.find(isTimedSet);
  // A rower's or treadmill's sets are times, with their metres beside them.
  if (timed) return timed.metres && !(timed.seconds && tracksDistance(exerciseId)) ? 'distance' : 'time';
  return sets.some((set) => set.reps > 0) ? 'reps' : setMeasure(exerciseId);
}

/** A logged session's exercises as rows to edit: every set done, its numbers as text. */
export function draftsOf(session: TrainingSession): EditedExercise[] {
  return session.exercises.map((logged) => {
    const measure = loggedMeasure(logged.exerciseId, logged.sets);
    return {
      exerciseId: logged.exerciseId,
      measure,
      sets: logged.sets.filter(isDoneSet).map((set) => ({
        // Help (kept below zero on an assisted exercise) as the amount you'd type.
        weight: set.weight === null ? '' : String(typedWeight(set.weight)),
        reps: isTimedSet(set) ? '' : String(set.reps),
        done: true,
        ...(set.seconds ? { time: clockLabel(set.seconds) } : {}),
        // A treadmill's or bike's in your unit (km or mi), a rower's or a carry's in metres.
        ...(set.metres ? { distance: distanceTyped(set.metres, distanceInput(logged.exerciseId, measure === 'time')) } : {}),
        ...(set.kind ? { kind: set.kind } : {}),
        ...(set.rpe !== undefined ? { rpe: set.rpe } : {}),
      })),
    };
  });
}

export type EditCheck = { ok: true; exercises: LoggedExercise[] } | { ok: false; problem: string };

/**
 * The rows back as logged exercises, or what's wrong, naming the exercise
 * and set. An exercise with every set removed is left out; at least one set
 * that isn't a warm-up has to stay, as when logging.
 */
export function checkEdits(drafts: readonly EditedExercise[], unit: WeightUnit, { fresh = false }: { fresh?: boolean } = {}): EditCheck {
  const exercises: LoggedExercise[] = [];
  for (const draft of drafts) {
    const sets: LoggedExercise['sets'] = [];
    // Each set named as the screen names it ("warm-up set 1", "set 2"), not by its place in the list.
    const tags = setTags(draft.sets);
    for (const [at, set] of draft.sets.entries()) {
      const where = `${exerciseName(draft.exerciseId)}, ${tags[at]!.spoken}`;
      if (draft.measure === 'time' || draft.measure === 'distance') {
        // A time, or a distance (with a time if it had one); any weight added or carried.
        const typedTime = (set.time ?? '').trim();
        const seconds = typedTime ? parseTime(typedTime) : undefined;
        const typedDistance = (set.distance ?? '').trim();
        const input = distanceInput(draft.exerciseId, draft.measure === 'time');
        const metres = draft.measure === 'distance' || typedDistance ? parseDistance(typedDistance, input) : undefined;
        if (draft.measure === 'time' && typedDistance && metres === undefined) return { ok: false, problem: `${where}: type how far it was in ${distanceWords(input)}, or leave it blank.` };
        if (draft.measure === 'time' && seconds === undefined) return { ok: false, problem: `${where}: type how long it took (1:30, or 90 for 90 seconds), or remove the set.` };
        if (draft.measure === 'distance' && metres === undefined) return { ok: false, problem: `${where}: type how far it was in metres, or remove the set.` };
        if (typedTime && seconds === undefined) return { ok: false, problem: `${where}: that time doesn’t read as minutes and seconds.` };
        const weight = parseWeight(set.weight);
        if (weight === undefined) return { ok: false, problem: `${where}: that weight doesn’t read as a number of ${unit}.` };
        sets.push({ weight, reps: 0, ...(seconds !== undefined ? { seconds } : {}), ...(metres !== undefined ? { metres } : {}), ...(set.kind ? { kind: set.kind } : {}) });
        continue;
      }
      const reps = parseReps(set.reps);
      if (reps === undefined || reps === 0) return { ok: false, problem: `${where}: type how many reps, or remove the set.` };
      const weight = parseWeight(set.weight);
      if (weight === undefined) return { ok: false, problem: `${where}: that weight doesn’t read as a number of ${unit}.` };
      // A warm-up carries no RPE (one given before it was made a warm-up is dropped). Help is kept below zero.
      sets.push({ weight: loggedWeight(draft.exerciseId, weight), reps, ...(set.kind ? { kind: set.kind } : {}), ...(set.rpe !== undefined && set.kind !== 'warmup' ? { rpe: set.rpe } : {}) });
    }
    if (sets.length > 0) exercises.push({ exerciseId: draft.exerciseId, sets });
  }
  if (!exercises.some((logged) => logged.sets.some((set) => set.kind !== 'warmup'))) {
    // A workout being logged afterwards has nothing to delete yet.
    if (fresh) return { ok: false, problem: exercises.length ? 'Add at least one set that isn’t a warm-up.' : 'Add an exercise and the sets you did.' };
    return { ok: false, problem: 'Keep at least one set that isn’t a warm-up, or delete the workout instead.' };
  }
  return { ok: true, exercises };
}

/** "45" minutes → when it finished, from when it started; null if it isn't 1 to 1,440 whole minutes. */
export function finishFor(startedAt: string, minutes: string): string | null {
  const value = Number(minutes.trim());
  if (!Number.isInteger(value) || value < 1 || value > 24 * 60) return null;
  return new Date(Date.parse(startedAt) + value * 60_000).toISOString();
}

/** How long it took, in whole minutes, at least 1. */
export const minutesOf = (session: Pick<TrainingSession, 'startedAt' | 'finishedAt'>) => Math.max(1, Math.round((Date.parse(session.finishedAt) - Date.parse(session.startedAt)) / 60_000));

// --- When it was --------------------------------------------------------------

/**
 * A time of day as typed: "6:30 pm", "6.30pm", "6 pm", "18:30" or "0630".
 * Null when it isn't one.
 */
export function parseClock(text: string): { hours: number; minutes: number } | null {
  const match = /^(\d{1,2})(?:[:.]?(\d{2}))?\s*([ap])\.?\s*(?:m\.?)?$|^(\d{1,2})(?:[:.]?(\d{2}))?$/i.exec(text.trim());
  if (!match) return null;
  const meridiem = match[3]?.toLowerCase();
  let hours = Number(match[1] ?? match[4]);
  const minutes = Number(match[2] ?? match[5] ?? 0);
  if (minutes > 59) return null;
  if (meridiem) {
    if (hours < 1 || hours > 12) return null;
    hours = (hours % 12) + (meridiem === 'p' ? 12 : 0);
  } else if (hours > 23) return null;
  return { hours, minutes };
}

/** A time of day as GymGO writes it: "6:30 pm", "12:05 am". */
export function clockText(date: Date): string {
  const hours = date.getHours();
  return `${hours % 12 || 12}:${String(date.getMinutes()).padStart(2, '0')} ${hours < 12 ? 'am' : 'pm'}`;
}

export type WhenCheck = { ok: true; startedAt: string; finishedAt: string } | { ok: false; problem: string };

/**
 * When a workout started and finished, from the day picked (its key,
 * "2026-11-24"), the start typed and how many minutes it took. It can't end
 * in the future (a few minutes' grace for a clock that's slightly out).
 * Left as it was, the start keeps its seconds, so nothing moves.
 */
export function whenFor(
  { day, start, minutes }: { day: string; start: string; minutes: string },
  original: { startedAt: string } | null,
  now: Date = new Date(),
): WhenCheck {
  const clock = parseClock(start);
  if (!clock) return { ok: false, problem: 'Type the start time like 6:30 pm or 18:30.' };
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) return { ok: false, problem: 'Pick the day it was.' };
  const was = new Date(original?.startedAt ?? Number.NaN);
  const unchanged = original !== null && day === `${was.getFullYear()}-${String(was.getMonth() + 1).padStart(2, '0')}-${String(was.getDate()).padStart(2, '0')}` && clock.hours === was.getHours() && clock.minutes === was.getMinutes();
  const startedAt = unchanged && original ? original.startedAt : new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), clock.hours, clock.minutes).toISOString();
  const finishedAt = finishFor(startedAt, minutes);
  if (!finishedAt) return { ok: false, problem: 'Enter a duration between 1 and 1,440 minutes.' };
  if (Date.parse(finishedAt) > now.getTime() + 5 * 60_000) return { ok: false, problem: 'That would finish in the future. Pick an earlier day or time.' };
  return { ok: true, startedAt, finishedAt };
}

// --- Logging one afterwards ------------------------------------------------------

const localKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

/** The middle value of some numbers (the lower middle of an even count). */
const middle = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor((values.length - 1) / 2)]!;

/**
 * Where a workout logged afterwards starts: on the day picked (today when
 * none is given, or one that hasn't come yet), at the time you usually
 * start, for as long as you usually train. Usually is the middle of your
 * last 20 workouts, to the nearest 5 minutes; 6 pm and an hour with none.
 * Today, a start that would finish in the future moves back so it ends by
 * now (and just after midnight, it's shorter).
 */
export function pastWorkoutWhen(sessions: readonly Pick<TrainingSession, 'startedAt' | 'finishedAt'>[], day: string | undefined, now: Date = new Date()): { day: string; start: string; minutes: string } {
  const today = localKey(now);
  const valid = day !== undefined && /^\d{4}-\d{2}-\d{2}$/.test(day) && day <= today;
  const picked = valid ? day : today;
  const recent = [...sessions].sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt)).slice(0, 20);
  const fives = (value: number) => Math.round(value / 5) * 5;
  let minutes = recent.length ? Math.min(24 * 60, Math.max(5, fives(middle(recent.map(minutesOf))))) : 60;
  let startAt = recent.length ? fives(middle(recent.map((session) => new Date(session.startedAt).getHours() * 60 + new Date(session.startedAt).getMinutes()))) % (24 * 60) : 18 * 60;
  if (picked === today) {
    // Just after midnight there isn't room for all of it: it starts at midnight and lasts until now.
    const nowAt = now.getHours() * 60 + now.getMinutes();
    if (startAt + minutes > nowAt) {
      startAt = Math.max(0, Math.floor((nowAt - minutes) / 5) * 5);
      minutes = Math.max(1, Math.min(minutes, nowAt - startAt));
    }
  }
  const at = new Date(2000, 0, 1, Math.floor(startAt / 60), startAt % 60);
  return { day: picked, start: clockText(at), minutes: String(minutes) };
}

/** What a blank box of a set stands for: last time's numbers there (lib/previous.ts), shown grey. */
export interface SetHint {
  weight: string;
  reps: string;
  time?: string;
  distance?: string;
}

/** With no last time, a planned "8–12" stands for 8 reps; nothing for a time or a distance. */
export function aimHint(aim: string | undefined): SetHint | null {
  const range = aim ? repRange(aim) : null;
  return range ? { weight: '', reps: String(range.low) } : null;
}

/**
 * Blank boxes filled with what they stand for, as ticking a set in a
 * workout counts its grey numbers: a box typed in keeps what was typed.
 */
export function fillBlanks(drafts: readonly EditedExercise[], hint: (exercise: number, set: number) => SetHint | null): EditedExercise[] {
  return drafts.map((draft, exercise) => ({
    ...draft,
    sets: draft.sets.map((set, at) => {
      const grey = hint(exercise, at);
      if (!grey) return set;
      const blank = (text: string | undefined) => !text || !text.trim();
      return {
        ...set,
        ...(blank(set.weight) && grey.weight ? { weight: grey.weight } : {}),
        ...(draft.measure === 'reps' && blank(set.reps) && grey.reps ? { reps: grey.reps } : {}),
        ...(draft.measure !== 'reps' && blank(set.time) && grey.time ? { time: grey.time } : {}),
        ...(draft.measure !== 'reps' && blank(set.distance) && grey.distance ? { distance: grey.distance } : {}),
      };
    }),
  }));
}

/**
 * A name for a workout logged afterwards, from the start typed, as a
 * workout started empty is named ("Evening workout"); "Workout" while the
 * start doesn't read as a time.
 */
export function pastWorkoutName(start: string): string {
  const clock = parseClock(start);
  return clock ? emptyWorkoutName(new Date(2000, 0, 1, clock.hours, clock.minutes)) : 'Workout';
}
