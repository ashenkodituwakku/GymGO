/**
 * Your workout as a short film (app/share-workout.tsx): GymGO's athlete does
 * each exercise in turn, with your sets under it, then your totals. This
 * says what's in it and when; components/solid/filmStage.ts draws it and
 * lib/mp4.ts writes the file.
 *
 * No React Native here, so it is unit-tested in Node.
 */

import { hasExerciseGlyph } from './exerciseGlyphs';
import { bestSetLine, feedExerciseName, muscleSplit, timeLine, volumeLine } from './feed';
import { workoutTitle } from './templates';
import { volumeKg, workingSets, type NewRecord, type TrainingSession } from './training';
import { exerciseById, type Muscle } from './workout';

/** Upright, as stories are, and thirty pictures a second. */
export const FILM = { width: 1080, height: 1920, fps: 30 } as const;
/** How long each part lasts, in seconds. */
export const INTRO = 1.8;
export const LIFT = 2.4;
export const OUTRO = 3.4;
/** Exercises shown; any more are counted at the end. */
const SHOWN = 6;

export interface FilmLift {
  exerciseId: string;
  name: string;
  /** "4 sets · best 60 kg × 8" */
  line: string;
  record: boolean;
  primary: readonly Muscle[];
  secondary: readonly Muscle[];
}

export interface Film {
  name: string;
  day: string;
  gym: string | null;
  lifts: FilmLift[];
  /** Exercises done that aren't shown. */
  more: number;
  records: number;
  sets: number;
  time: string;
  /** What was lifted all told, as written, or null for a workout with no weights. */
  lifted: string | null;
  /** How brightly each muscle is lit at the start and the end, 0 to 1. */
  muscles: ReadonlyMap<Muscle, number>;
  seconds: number;
}

export function filmOf(session: TrainingSession, records: readonly NewRecord[]): Film | null {
  const done = session.exercises.filter((logged) => workingSets(logged.sets).length > 0);
  if (done.length === 0) return null;
  const broke = (id: string) => records.some((record) => record.exerciseId === id);
  const drawn = done.filter((logged) => hasExerciseGlyph(logged.exerciseId));
  // With too many to show, the ones that broke a record stay in; all of them in the order you did them.
  const kept = drawn.length <= SHOWN ? drawn : [...drawn].sort((a, b) => Number(broke(b.exerciseId)) - Number(broke(a.exerciseId)) || drawn.indexOf(a) - drawn.indexOf(b)).slice(0, SHOWN).sort((a, b) => drawn.indexOf(a) - drawn.indexOf(b));
  const lifts = kept.map((logged): FilmLift => {
    const exercise = exerciseById(logged.exerciseId);
    const sets = workingSets(logged.sets).length;
    const best = bestSetLine(logged.sets, session.unit, logged.exerciseId);
    return {
      exerciseId: logged.exerciseId,
      name: feedExerciseName(logged),
      line: `${sets} ${sets === 1 ? 'set' : 'sets'}${best ? ` · best ${best}` : ''}`,
      record: broke(logged.exerciseId),
      primary: exercise?.primary ?? [],
      secondary: exercise?.secondary ?? [],
    };
  });
  const split = muscleSplit(session.exercises);
  const most = Math.max(0, ...split.map((part) => part.share));
  const volume = volumeKg(session);
  return {
    name: workoutTitle(session.name).title,
    day: new Date(session.finishedAt).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }),
    gym: session.gymName ?? null,
    lifts,
    more: done.length - lifts.length,
    records: records.length,
    sets: done.reduce((sum, logged) => sum + workingSets(logged.sets).length, 0),
    time: timeLine(session),
    lifted: volume > 0 ? volumeLine(volume, session.unit) : null,
    muscles: new Map(split.map((part) => [part.muscle, 0.25 + 0.65 * (part.share / most)])),
    seconds: INTRO + LIFT * lifts.length + OUTRO,
  };
}

export type FilmPart = { kind: 'intro' | 'outro'; at: number; along: number } | { kind: 'lift'; index: number; at: number; along: number };

/** Which part is showing `t` seconds in: how many seconds into it, and how far through, 0 to 1. */
export function partAt(film: Pick<Film, 'lifts' | 'seconds'>, t: number): FilmPart {
  const now = Math.min(Math.max(0, t), film.seconds);
  if (now < INTRO) return { kind: 'intro', at: now, along: now / INTRO };
  const index = Math.floor((now - INTRO) / LIFT);
  if (index < film.lifts.length) {
    const at = now - INTRO - index * LIFT;
    return { kind: 'lift', index, at, along: at / LIFT };
  }
  const at = now - INTRO - film.lifts.length * LIFT;
  return { kind: 'outro', at, along: Math.min(1, at / OUTRO) };
}

/** A name broken into lines no longer than `room`, measured by `width`; the last is cut short if it still won't fit. */
export function linesOf(text: string, room: number, width: (text: string) => number, most = 2): string[] {
  const lines: string[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const last = lines[lines.length - 1];
    if (last !== undefined && width(`${last} ${word}`) <= room) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  const kept = lines.slice(0, most);
  if (lines.length > most) kept[most - 1] = `${kept[most - 1]}…`;
  return kept.map((line) => {
    let short = line;
    while (short.length > 1 && width(short) > room) short = `${short.replace(/…$/, '').slice(0, -1)}…`;
    return short;
  });
}
