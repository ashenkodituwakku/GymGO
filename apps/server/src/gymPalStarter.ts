/**
 * GymPal's one free workout (app.ts route POST /api/gympal/starter): built
 * once for each account, as the welcome tour's questions end (the app's
 * components/WelcomeSetup.tsx), from what they answered there. Free
 * accounts get it from the free models (gymPal.ts), Pro and Max from the
 * paid service when it's set up; building more with GymPal is GymGO Max's
 * (gymPalMax.ts).
 *
 * Nothing typed by the person reaches the model: the request is written
 * here from the answers' fixed choices, and the workout is read back as the
 * Max builder's is (gymPalMax.ts readWorkout): only exercises the app
 * offered, numbers within bounds.
 */

import { GymPalError } from './gymPal';

/** What they train for, as the request says it. */
const GOALS = { strength: 'get stronger', muscle: 'build muscle', endurance: 'build endurance and fitness' } as const;

/** How long they've trained, as the request says it. */
const LEVELS = {
  new: 'I’m new to lifting (or coming back after a long break), so keep it simple: moves that are easy to learn, nothing too heavy, 2 or 3 sets each',
  some: 'I’ve trained for a while and know the main lifts',
  lots: 'I’ve trained for years and know what works for me',
} as const;

/** What the workout should work. */
const FOCUS = { full: 'the whole body', upper: 'the upper body', lower: 'the lower body (legs and glutes)', core: 'the core' } as const;

/** Kit they may have at home (the app's own ids, lib/workout.ts Kit), as the request says it. */
const HOME_KIT = {
  dumbbells: 'dumbbells',
  barbells: 'a barbell and plates',
  bench: 'a bench',
  power_rack: 'a power rack with a pull-up bar',
  squat_rack: 'a squat rack',
  treadmill: 'a treadmill',
  rower: 'a rower',
  assault_bike: 'an air bike',
} as const;

export type StarterKit = keyof typeof HOME_KIT;

export interface StarterAnswers {
  goal: keyof typeof GOALS | null;
  level: keyof typeof LEVELS | null;
  place: 'gym' | 'home' | null;
  /** At home: what they have. Body weight is always there. */
  kit: StarterKit[];
  /** How long a session is. */
  minutes: number | null;
  focus: keyof typeof FOCUS | null;
  /** Days a week they mean to train. */
  days: number | null;
}

const pick = <T extends Record<string, unknown>>(choices: T, value: unknown): keyof T | null =>
  typeof value === 'string' && Object.prototype.hasOwnProperty.call(choices, value) ? (value as keyof T) : null;

const wholeIn = (value: unknown, low: number, high: number): number | null =>
  typeof value === 'number' && Number.isInteger(value) && value >= low && value <= high ? value : null;

/**
 * The answers, as the app sent them: each one of its fixed choices or
 * nothing (a question skipped). Anything else is left out, never passed on.
 */
export function readStarterAnswers(input: unknown): StarterAnswers {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new GymPalError(400, 'No answers were sent. Try again.');
  const raw = input as Record<string, unknown>;
  const place = raw.place === 'gym' || raw.place === 'home' ? raw.place : null;
  const kit = place === 'home' && Array.isArray(raw.kit) ? [...new Set(raw.kit.slice(0, 20).map((item) => pick(HOME_KIT, item)).filter((item): item is StarterKit => item !== null))] : [];
  return {
    goal: pick(GOALS, raw.goal),
    level: pick(LEVELS, raw.level),
    place,
    kit,
    minutes: wholeIn(raw.minutes, 10, 120),
    focus: pick(FOCUS, raw.focus),
    days: wholeIn(raw.days, 1, 7),
  };
}

/** "a, b and c". */
const listed = (items: readonly string[]): string => (items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);

/** The request GymPal answers, in the person's voice, written only from the answers' fixed choices. */
export function starterRequest(answers: StarterAnswers): string {
  const lines = ['Build my first workout in GymGO.'];
  if (answers.goal) lines.push(`I want to ${GOALS[answers.goal]}.`);
  if (answers.level) lines.push(`${LEVELS[answers.level]}.`);
  if (answers.place === 'gym') lines.push('I train at a typical commercial gym.');
  if (answers.place === 'home') {
    lines.push(answers.kit.length ? `I train at home, with ${listed(answers.kit.map((item) => HOME_KIT[item]))}.` : 'I train at home with no equipment, so body weight only.');
  }
  if (answers.minutes) lines.push(`I have about ${answers.minutes} minutes.`);
  lines.push(`Work ${FOCUS[answers.focus ?? 'full']}.`);
  if (answers.days) lines.push(`I plan to train ${answers.days === 1 ? 'once' : `${answers.days} days`} a week, and this is the first of them.`);
  return lines.join(' ');
}
