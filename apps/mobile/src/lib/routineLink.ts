/**
 * A saved workout as a link (Share on a saved workout, app/routine.tsx):
 * its exercises, sets, reps, rest, supersets, note, goal and muscles packed
 * into the link itself, so whoever opens it can see it, do it or keep it.
 * Nothing is stored anywhere for it, and it names no one and no gym. Only
 * GymGO's own exercises go in: one you made yourself isn't in anyone
 * else's app.
 *
 * A link is anyone's to write, so what comes out of one is read as
 * strictly as the server reads a workout (apps/server/src/app.ts
 * cleanWorkoutPlan): known exercises only, numbers within bounds, text
 * kept short. No React here, so it's unit-tested in Node.
 */

import { GOALS, MUSCLES, exerciseById, type Goal, type Muscle } from './workout';

export interface SharedRoutine {
  name: string;
  items: Array<{ exerciseId: string; sets: number; reps: string; restSeconds: number; group?: string }>;
  note: string | null;
  goal: Goal | null;
  muscles: Muscle[];
}

/** Where a link opens on the web, when the app isn't a browser already. */
export const SITE = 'https://gymgo.site';

const VERSION = 1;
/** As the server takes them. */
const MAX_ITEMS = 12;
const MAX_NAME = 80;
const MAX_NOTE = 500;
const MAX_REPS = 20;
/** Past this a link is too long to paste anywhere. */
const MAX_CODE = 4000;

/** GymGO's own exercise (not one of yours, and not one it no longer has). */
const shareable = (exerciseId: string) => {
  const exercise = exerciseById(exerciseId);
  return !!exercise && !exercise.own;
};

/** Text as a link can carry it: one line (or the note's lines), no control characters, trimmed to a length. */
function clean(value: unknown, max: number, lines = false): string | null {
  if (typeof value !== 'string') return null;
  const text = (lines ? value.replace(/\r\n?/g, '\n').replace(/[^\S\n]+/g, ' ').replace(/\n{3,}/g, '\n\n') : value.replace(/\s+/g, ' '))
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, '')
    .trim();
  return text ? text.slice(0, max) : null;
}

const int = (value: unknown, min: number, max: number) => (typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max ? value : null);

/** Text as URL-safe base64 of its UTF-8, no padding (by way of encodeURIComponent: phones have no TextDecoder). */
function toBase64Url(text: string): string {
  const binary = encodeURIComponent(text).replace(/%([0-9A-F]{2})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)));
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Back to text; null when it isn't base64 of UTF-8. */
function fromBase64Url(code: string): string | null {
  if (!/^[A-Za-z0-9_-]+$/.test(code)) return null;
  try {
    const binary = atob(code.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (code.length % 4)) % 4));
    return decodeURIComponent(Array.from(binary, (char) => `%${char.charCodeAt(0).toString(16).padStart(2, '0')}`).join(''));
  } catch {
    return null;
  }
}

/**
 * A workout packed for a link, and how many of its exercises were left out
 * (your own). Null when none of it could go (every exercise your own).
 */
export function packRoutine(routine: SharedRoutine): { code: string; leftOut: number } | null {
  const items = routine.items.filter((item) => shareable(item.exerciseId)).slice(0, MAX_ITEMS);
  if (items.length === 0) return null;
  const packed = [
    VERSION,
    clean(routine.name, MAX_NAME) ?? '',
    clean(routine.note, MAX_NOTE, true),
    routine.goal,
    routine.muscles,
    items.map((item) => [item.exerciseId, item.sets, item.reps, item.restSeconds, ...(item.group ? [item.group] : [])]),
  ];
  try {
    return { code: toBase64Url(JSON.stringify(packed)), leftOut: routine.items.length - items.length };
  } catch {
    // Text that can't be written as UTF-8 (half an emoji): no link.
    return null;
  }
}

/** A workout from a link's code, read strictly; null when it isn't one. */
export function unpackRoutine(code: string | null | undefined): SharedRoutine | null {
  if (!code || code.length > MAX_CODE) return null;
  const text = fromBase64Url(code);
  if (text === null) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!Array.isArray(raw) || raw[0] !== VERSION || !Array.isArray(raw[5])) return null;
  const items: SharedRoutine['items'] = [];
  for (const entry of (raw[5] as unknown[]).slice(0, MAX_ITEMS)) {
    if (!Array.isArray(entry)) return null;
    const [exerciseId, setsRaw, repsRaw, restRaw, groupRaw] = entry as unknown[];
    const sets = int(setsRaw, 1, 10);
    const reps = clean(repsRaw, MAX_REPS);
    const restSeconds = int(restRaw, 0, 600);
    // An exercise this app doesn't know (a newer GymGO's, or made up) is left out rather than guessed.
    if (typeof exerciseId !== 'string' || !shareable(exerciseId)) continue;
    if (sets === null || reps === null || restSeconds === null) return null;
    const group = typeof groupRaw === 'string' && /^[A-L]$/.test(groupRaw) ? groupRaw : undefined;
    items.push({ exerciseId, sets, reps, restSeconds, ...(group ? { group } : {}) });
  }
  if (items.length === 0) return null;
  const goal = GOALS.some((item) => item.id === raw[3]) ? (raw[3] as Goal) : null;
  const muscles = Array.isArray(raw[4]) ? [...new Set((raw[4] as unknown[]).filter((id): id is Muscle => MUSCLES.some((muscle) => muscle.id === id)))].slice(0, 15) : [];
  return { name: clean(raw[1], MAX_NAME) ?? 'A shared workout', items, note: clean(raw[2], MAX_NOTE, true), goal, muscles };
}

/** The link to a packed workout: on the website when this is a browser's own (its address), else gymgo.site. */
export function routineLink(code: string, origin: string | null = null): string {
  return `${origin ?? SITE}/routine?r=${code}`;
}
