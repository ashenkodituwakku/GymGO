/**
 * What the welcome's stage shows (components/solid/SetupStage.web.tsx), one
 * thing becoming the next as you answer: GymGO's coin, the globe turned to
 * your country, a bar or dumbbells, your week as towers, and the coin again
 * with your promise struck into it.
 *
 * No React Native here, so it is unit-tested in Node.
 */

import type { LatLng } from '@gymgo/domain';
import type { Goal } from '../workout';
import type { Level } from '../firstWorkout';
import type { WeightUnit } from '../training';
import { GLOW, onGlobe } from './globe';
import { block, linear, MeshBuilder, turn, type TurnStep } from './mesh';
import type { Vec3 } from './matrix';
import { orbit, rayBox } from './matrix';

export type SetupScene =
  /** `struck`: a promise, "3 DAYS A WEEK", in gold; a blank until then. Null is the coin it opens on. */
  | { kind: 'coin'; promise: { days: number; struck: boolean; on: string } | null }
  | { kind: 'globe'; country: string | null }
  | { kind: 'kit'; dumbbells: boolean }
  | { kind: 'bar'; plates: number[]; reps: Reps | null }
  | { kind: 'week'; days: readonly boolean[]; minutes: number | null };

/** The bar going up and down: how many times, and how long each takes. */
export interface Reps {
  count: number;
  seconds: number;
}

/** Each goal, as a bar shows it: how much is on it, and how many reps at what pace (the middle of its own range, lib/workout.ts). */
export const GOAL_REPS: Record<Goal, Reps & { plates: Record<WeightUnit, number[]> }> = {
  strength: { count: 5, seconds: 1.5, plates: { kg: [25, 25, 20], lb: [45, 45, 45] } },
  muscle: { count: 10, seconds: 0.95, plates: { kg: [20, 10], lb: [45, 25] } },
  endurance: { count: 16, seconds: 0.5, plates: { kg: [10], lb: [25] } },
};

/** How long you've trained, as plates each side: a drawing of the answer, not what anyone should lift. */
export const LEVEL_PLATES: Record<Level, Record<WeightUnit, number[]>> = {
  new: { kg: [5], lb: [10] },
  some: { kg: [20], lb: [45] },
  lots: { kg: [25, 25, 20], lb: [45, 45, 45] },
};

/** How high the bar is this far through its reps, 0 at the bottom to 1; and which rep it's on. */
export function repAt(elapsed: number, { count, seconds }: Reps): { height: number; rep: number; done: boolean } {
  const rep = Math.floor(elapsed / seconds);
  if (rep >= count) return { height: 0, rep: count, done: true };
  const t = elapsed / seconds - rep;
  // Up a little quicker than down, slow at the turn, as a rep is.
  const share = t < 0.45 ? t / 0.45 : 1 - (t - 0.45) / 0.55;
  return { height: share * share * (3 - 2 * share), rep: rep + 1, done: false };
}

/** A dumbbell, its middle at 0 along X: a knurled handle and a stepped head at each end. */
export function dumbbellMesh(): Float32Array {
  const mesh = new MeshBuilder();
  const [steel, rubber, ring] = [linear('#C4C9D1'), linear('#2B2D33'), linear('#5856D6')];
  const at = (x: number, r: number, colour: Vec3, metal: number): TurnStep => ({ x, r, colour, metal });
  const half = [
    at(0.165, 0, steel, 0.9),
    at(0.165, 0.018, steel, 0.9),
    at(0.16, 0.02, rubber, 0.1),
    at(0.16, 0.05, rubber, 0.1),
    at(0.15, 0.062, rubber, 0.1),
    at(0.122, 0.066, rubber, 0.1),
    at(0.12, 0.068, ring, 0.1),
    at(0.108, 0.068, ring, 0.1),
    at(0.106, 0.066, rubber, 0.1),
    at(0.075, 0.062, rubber, 0.1),
    at(0.066, 0.05, rubber, 0.1),
    at(0.066, 0.017, steel, 0.9),
    at(0.05, 0.0135, steel, 0.9),
  ];
  turn(mesh, [...half, ...half.map((step, k) => ({ ...step, x: -step.x, colour: half[Math.min(k + 1, half.length - 1)]!.colour, metal: half[Math.min(k + 1, half.length - 1)]!.metal })).reverse()], 40);
  return mesh.build();
}

/** A rolled mat, for training at home with nothing else: its end a spiral of two tones. */
export function matMesh(): Float32Array {
  const mesh = new MeshBuilder();
  const [outer, inner] = [linear('#2FB7A6'), linear('#1C8175')];
  const end = 0.3;
  const rings = Array.from({ length: 9 }, (_, k): TurnStep => ({ x: end - (k % 2) * 0.003, r: k * 0.0085, colour: k % 2 ? inner : outer, metal: 0 }));
  const half = [...rings, { x: end - 0.006, r: 0.072, colour: outer, metal: 0 }];
  turn(mesh, [...half, ...half.map((step) => ({ ...step, x: -step.x })).reverse()], 48);
  return mesh.build();
}

/** The week's seven days in a row: each one's middle, and how wide its tile is. */
export const WEEK = { step: 1.16, tile: 0.96, tower: 0.7 } as const;
export const dayX = (day: number): number => (day - 3) * WEEK.step;
/** How tall a day's tower stands for a session this long (45 minutes until you've said). */
export const towerFor = (minutes: number | null): number => 0.55 + ((minutes ?? 45) / 90) * 2.3;

/** The week, with each day's tower this tall now (0 for a rest day). */
export function weekMesh(heights: readonly number[], colours: { ground: string; tile: string; low: string; high: string }): Float32Array {
  const mesh = new MeshBuilder();
  block(mesh, { x: 0, z: 0, width: WEEK.step * 7 + 0.2, depth: 1.5, bottom: 0, top: 0.2, colour: linear(colours.ground), bevel: 0.06 });
  const [tile, low, high] = [linear(colours.tile), linear(colours.low), linear(colours.high)];
  heights.forEach((height, day) => {
    block(mesh, { x: dayX(day), z: 0, width: WEEK.tile, depth: WEEK.tile, bottom: 0.2, top: 0.25, colour: tile, bevel: 0.03 });
    if (height <= 0.01) return;
    const share = Math.min(1, height / towerFor(90));
    const colour = low.map((value, k) => value + (high[k]! - value) * share) as unknown as Vec3;
    block(mesh, { x: dayX(day), z: 0, width: WEEK.tower, depth: WEEK.tower, bottom: 0.25, top: 0.25 + height, colour, topColour: colour.map((value) => value + (1 - value) * 0.18) as unknown as Vec3, bevel: 0.07 });
  });
  return mesh.build();
}

/** The day under a tap: its tile, or its tower. */
export function weekDayAt(heights: readonly number[], from: Vec3, direction: Vec3): number | null {
  let found: number | null = null;
  let nearest = Infinity;
  heights.forEach((height, day) => {
    const half = WEEK.step / 2;
    const far = rayBox(from, direction, [dayX(day) - half, 0, -0.75], [dayX(day) + half, 0.3 + height, 0.75]);
    if (far !== null && far < nearest) [found, nearest] = [day, far];
  });
  return found;
}

/** The middle of a country's cities, for the globe to face; its capital's place when it has none built in. */
export function middleOf(places: readonly LatLng[], capital: LatLng | null): LatLng | null {
  if (places.length === 0) return capital;
  const sum = places.map((place) => onGlobe(place)).reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]] as const, [0, 0, 0] as Vec3);
  const length = Math.hypot(...sum) || 1;
  return { lat: (Math.asin(sum[1] / length) * 180) / Math.PI, lng: (Math.atan2(sum[0], sum[2]) * 180) / Math.PI };
}

/** A ring of sparks flying off as the coin is struck: `t` from 0 to 1. */
export function sparksMesh(t: number, hex: string): Float32Array {
  const mesh = new MeshBuilder();
  const colour = linear(hex);
  const size = 0.03 * (1 - t);
  for (let k = 0; k < 28 && size > 0.001; k += 1) {
    const angle = k * 2.39996;
    const speed = 0.55 + ((k * 7) % 10) / 14;
    const way = orbit([0, 0, 0], 1, angle, 0.5 * Math.sin(k * 1.7));
    const out = 0.95 + (1 - (1 - t) ** 3) * speed;
    const middle: Vec3 = [((k % 5) - 2) * 0.05, way[1] * out + way[0] * 0.4 * out - t * t * 0.35, way[2] * out];
    const tip = (axis: number, sign: number): Vec3 => [0, 1, 2].map((i) => middle[i]! + (i === axis ? sign * size : 0)) as unknown as Vec3;
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) for (const point of [tip(0, x), tip(1, y), tip(2, z)]) mesh.corner(point, [x * 0.577, y * 0.577, z * 0.577], colour, GLOW, 0);
  }
  return mesh.build();
}
