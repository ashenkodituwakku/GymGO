/**
 * A guided warm-up (app/warm-up.tsx): a few easy moves from GymGO's own
 * library, for the muscles you're about to train. Something to raise your
 * heart rate first, then moves with no kit, slowly. General, as any gym's
 * warm-up poster is: nothing here is for an injury.
 *
 * No React here, so it's unit-tested in Node.
 */

import type { Muscle } from './workout';

export interface WarmUpStep {
  exerciseId: string;
  seconds: number;
}

export type WarmUpLength = 'short' | 'long';
export const WARM_UP_MOVES: Record<WarmUpLength, number> = { short: 4, long: 7 };
export const WORK_SECONDS = 35;
/** To read what's next and get into place. */
export const CHANGE_SECONDS = 8;

type Area = 'legs' | 'push' | 'pull' | 'core';
const AREA: Partial<Record<Muscle, Area>> = {
  quadriceps: 'legs', hamstring: 'legs', gluteal: 'legs', calves: 'legs', adductors: 'legs',
  chest: 'push', deltoids: 'push', triceps: 'push',
  'upper-back': 'pull', trapezius: 'pull', biceps: 'pull', forearm: 'pull', 'lower-back': 'pull',
  abs: 'core', obliques: 'core',
};
/** For each part of the body, easiest first. */
const MOVES: Record<Area, readonly string[]> = {
  legs: ['air-squat', 'glute-bridge', 'lunge', 'cossack', 'calf-raise'],
  push: ['push-up', 'plank', 'mountain-climber'],
  pull: ['bird-dog', 'superman', 'dead-bug'],
  core: ['dead-bug', 'bird-dog', 'plank'],
};
/** Good for anyone, to fill up with. */
const REST: readonly string[] = ['air-squat', 'bird-dog', 'glute-bridge', 'dead-bug', 'lunge', 'plank', 'superman', 'calf-raise'];

/** The moves, in order: a move that warms you through, then one from each part of the body you're training in turn. */
export function warmUpFor(muscles: readonly Muscle[], length: WarmUpLength, jumping = true): WarmUpStep[] {
  const areas = [...new Set(muscles.flatMap((muscle) => AREA[muscle] ?? []))];
  const chosen: string[] = [jumping ? 'jumping-jack' : 'air-squat'];
  const most = WARM_UP_MOVES[length];
  const add = (id: string | undefined) => {
    if (id && !chosen.includes(id) && chosen.length < most) chosen.push(id);
  };
  for (let round = 0; round < 5 && areas.length > 0; round += 1) for (const area of areas) add(MOVES[area][round]);
  for (const id of REST) add(id);
  return chosen.map((exerciseId) => ({ exerciseId, seconds: WORK_SECONDS }));
}

export interface WarmUpMoment {
  /** ready: the count into a move; move: doing it; done: that's all of them. */
  kind: 'ready' | 'move' | 'done';
  step: number;
  left: number;
  total: number;
}

/** Where it's up to, `elapsed` seconds in. */
export function warmUpAt(steps: readonly WarmUpStep[], elapsed: number): WarmUpMoment {
  let from = 0;
  for (const [step, { seconds }] of steps.entries()) {
    if (elapsed < from + CHANGE_SECONDS) return { kind: 'ready', step, left: from + CHANGE_SECONDS - elapsed, total: CHANGE_SECONDS };
    from += CHANGE_SECONDS;
    if (elapsed < from + seconds) return { kind: 'move', step, left: from + seconds - elapsed, total: seconds };
    from += seconds;
  }
  return { kind: 'done', step: Math.max(0, steps.length - 1), left: 0, total: 1 };
}

/** When a move's count-in starts, for going on to the next or back to one. */
export const startOf = (steps: readonly WarmUpStep[], step: number): number => steps.slice(0, Math.max(0, step)).reduce((sum, each) => sum + CHANGE_SECONDS + each.seconds, 0);
export const warmUpSeconds = (steps: readonly WarmUpStep[]): number => startOf(steps, steps.length);
