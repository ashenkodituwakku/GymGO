/**
 * The welcome's story, played by scrolling (components/WelcomeStory.tsx): how
 * far you've scrolled, as what each chapter shows. The mark, which you fly
 * through; the world, from close over it to the whole of it; a bar being
 * loaded; a year of training rising as a city; and the mark again, to begin.
 *
 * No React Native here, so it is unit-tested in Node.
 */

import type { TrainingSession } from '../training';
import { MARK_TURN } from './mark';
import type { Vec3 } from './matrix';

export const CHAPTERS = ['open', 'find', 'train', 'year', 'begin'] as const;
export type Chapter = (typeof CHAPTERS)[number];

/** 0 to 1 between `from` and `to`, slow at both ends. */
export function ease(value: number, from: number, to: number): number {
  'worklet';
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

export interface Pose {
  /** How far off it stands: 1 to fit, less is nearer. */
  near: number;
  yaw: number;
  pitch: number;
  /** What it looks at. */
  target: Vec3;
  /** How much of it shows, 0 to 1. */
  shown: number;
  /** How far through its own part it is: plates on, towers up. */
  play: number;
}

/** The middle of the opening inside the G, which is what you fly through. */
export const OPENING: Vec3 = [-0.205, 0, 0];
/** How near the world is as you come out of the G, and as its own chapter starts: the same, so it's one flight. */
export const ARRIVE = 1.5;

const between = (from: number, to: number, t: number): number => from + (to - from) * t;
/** Nearer at a steady pace, the way moving forward looks. */
const closing = (from: number, to: number, t: number): number => from * (to / from) ** t;

/**
 * Where a chapter's thing is, `t` of the way through it (0 as it comes, 1 as
 * it goes). You only ever move forward: each grows until it's gone past, and
 * the next is ahead of it.
 */
export function poseOf(chapter: Chapter, t: number): Pose {
  const [come, go] = [ease(t, 0, 0.07), ease(t, 0.86, 1)];
  const shown = come * (1 - ease(t, 0.9, 1));
  if (chapter === 'open') {
    // Turning to face you, then you go through it.
    const face = ease(t, 0, 0.6);
    const through = ease(t, 0.3, 1.12);
    return { near: closing(1, 0.05, Math.min(1, through * 1.03)), yaw: -0.62 * (1 - face), pitch: 0.16 * (1 - face), target: [OPENING[0] * face, 0, 0], shown: 1, play: ease(t, 0.3, 0.62) };
  }
  if (chapter === 'find') {
    // On from the G to the world, round it, and down.
    const near = go > 0 ? closing(0.98, 0.42, go) : closing(ARRIVE, 0.98, ease(t, -0.35, 0.5));
    return { near, yaw: ease(t, 0, 1) * 1.75, pitch: ease(t, 0, 0.7) * 0.36, target: [0, 0, 0], shown: 1 - ease(t, 0.9, 1), play: t };
  }
  if (chapter === 'train') {
    // The whole bar, then its end, where the plates go on.
    const end = ease(t, 0, 0.5);
    return { near: closing(closing(0.85, 0.42, end), 0.2, go), yaw: 1.5 - ease(t, 0, 0.95) * 0.72, pitch: 0.06 + ease(t, 0, 0.7) * 0.14, target: [between(0.2, 0.84, end), 0, 0], shown, play: Math.min(1, Math.max(0, (t - 0.02) / 0.6)) };
  }
  if (chapter === 'year') return { near: closing(closing(1.05, 0.74, ease(t, 0, 0.6)), 0.3, go), yaw: -0.5 + t * 0.95, pitch: 0.3 + ease(t, 0, 0.6) * 0.3 - go * 0.2, target: [0, 1, 0], shown, play: Math.min(1, Math.max(0, (t - 0.04) / 0.6)) };
  // Here to stay, swinging round to face you: never from behind, where a G isn't one.
  return { near: closing(2, 1, ease(t, 0, 1)), yaw: -MARK_TURN * (1 - ease(t, 0, 1)), pitch: 0.1, target: [0, 0, 0], shown: ease(t, 0, 0.16), play: t };
}

/** Held to begin: in through the G's opening, as far as it's been held (0 to 1), and back out if it's let go. */
export function heldPose(pose: Pose, share: number): Pose {
  const k = ease(share, 0, 1);
  return { ...pose, near: closing(pose.near, 0.09, k), yaw: pose.yaw * (1 - k), pitch: pose.pitch * (1 - k), target: [OPENING[0] * k, 0, 0] };
}

/** Which chapter this is, and how far through it: `at` runs from 0 to the last one's number. */
export function chapterAt(at: number): { chapter: Chapter; index: number; t: number } {
  const last = CHAPTERS.length - 1;
  const held = Math.min(last, Math.max(0, at));
  // The last arrives over the end of the scroll, and stays.
  if (held > last - 0.5) return { chapter: 'begin', index: last, t: Math.min(1, (held - last + 0.5) / 0.5) };
  const index = Math.min(last - 1, Math.floor((held / (last - 0.5)) * last));
  const span = (last - 0.5) / last;
  return { chapter: CHAPTERS[index]!, index, t: Math.min(1, Math.max(0, held / span - index)) };
}

/** How many of a bar's plates are on, and how far on the next is, this far through. */
export const platesOn = (play: number, plates: number): number[] => Array.from({ length: plates }, (_, at) => ease(play, (at / plates) * 0.8, (at / plates) * 0.8 + 0.34));

/** An example year, for the city: three or four days a week, building up. Never anyone's own, and said to be an example. */
export function exampleYear(year: number): TrainingSession[] {
  let seed = 11;
  const roll = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sessions: TrainingSession[] = [];
  for (let day = 0; day < 365; day += 1) {
    const date = new Date(year, 0, 1 + day, 18);
    const rest = [2, 4, 0].includes(date.getDay());
    if (roll() < (rest ? 0.86 : 0.24)) continue;
    const weight = 40 + Math.floor(day / 24) * 2.5;
    sessions.push({
      id: `example-${day}`,
      name: 'Example',
      unit: 'kg',
      startedAt: date.toISOString(),
      finishedAt: new Date(date.getTime() + 55 * 60_000).toISOString(),
      workoutId: null,
      gymId: null,
      exercises: [{ exerciseId: ['bench-press', 'back-squat', 'deadlift'][day % 3]!, sets: Array.from({ length: 4 + Math.floor(roll() * roll() * 12) }, () => ({ weight, reps: 8 })) }],
    } as TrainingSession);
  }
  return sessions;
}
