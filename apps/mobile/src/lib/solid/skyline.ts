/**
 * Your training year as a city (app/skyline.tsx): each month a block of
 * ground laid out as its calendar, and each day you trained a tower on it,
 * taller the more you did. A day you broke a record has a gold roof.
 *
 * No React Native here, so it is unit-tested in Node.
 */

import { sessionsByDay, monthLabelOf } from '../calendar';
import { recordsTimeline, setCount, volumeKg, type TrainingSession } from '../training';
import { daysIntoWeek } from '../weekStart';
import type { Vec3 } from './matrix';
import { orbit, rayBox } from './matrix';
import { block, linear, MeshBuilder } from './mesh';

export type SkylineMeasure = 'lifted' | 'sets' | 'minutes';

export interface SkylineDay {
  /** "2026-11-24", in the device's time. */
  key: string;
  /** Its middle on the ground. */
  x: number;
  z: number;
  /** How tall its tower stands; 0 for a day without one. */
  height: number;
  /** The day's total of what's measured. */
  value: number;
  workouts: number;
  records: number;
}

export interface SkylineMonth {
  key: string;
  /** "Jan". */
  label: string;
  x: number;
  z: number;
  /** After this month: ground not built on yet. */
  future: boolean;
  days: SkylineDay[];
}

export interface Skyline {
  year: number;
  measure: SkylineMeasure;
  months: SkylineMonth[];
  /** The day with the tallest tower. */
  tallest: SkylineDay | null;
  daysTrained: number;
  /** How far it spreads from its middle, across and in. */
  reach: readonly [number, number];
}

const BLOCK = { width: 7.9, depth: 6.9, streetX: 1.3, streetZ: 2.1 };
/** A trained day's lowest and tallest towers. */
const LOW = 0.6;
const HIGH = 7;
/** The ground's top, and a day's tile above it. */
export const GROUND = 0.35;
export const TOWER = 0.76;

const minutesOf = (session: TrainingSession) => Math.max(0, Date.parse(session.finishedAt) - Date.parse(session.startedAt)) / 60_000;
const measureOf: Record<SkylineMeasure, (session: TrainingSession) => number> = { lifted: volumeKg, sets: setCount, minutes: minutesOf };

/** `across`: how many months to a row, three on a phone held upright and four where there's more width. */
export function skyline(sessions: readonly TrainingSession[], year: number, measure: SkylineMeasure, now: Date = new Date(), across = 3): Skyline {
  const deep = Math.ceil(12 / across);
  const byDay = sessionsByDay(sessions.filter((session) => new Date(session.startedAt).getFullYear() === year));
  // Records count against everything before them, other years too.
  const timeline = recordsTimeline(sessions);
  const totals = new Map([...byDay].map(([key, list]) => [key, list.reduce((sum, session) => sum + measureOf[measure](session), 0)]));
  const most = Math.max(0, ...totals.values());
  let tallest: SkylineDay | null = null;
  const months = Array.from({ length: 12 }, (_, month): SkylineMonth => {
    const x = ((month % across) - (across - 1) / 2) * (BLOCK.width + BLOCK.streetX);
    const z = (Math.floor(month / across) - (deep - 1) / 2) * (BLOCK.depth + BLOCK.streetZ);
    const lead = daysIntoWeek(new Date(year, month, 1));
    const length = new Date(year, month + 1, 0).getDate();
    const days = Array.from({ length }, (_day, at): SkylineDay => {
      const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(at + 1).padStart(2, '0')}`;
      const list = byDay.get(key) ?? [];
      const value = totals.get(key) ?? 0;
      const day: SkylineDay = {
        key,
        x: x + ((lead + at) % 7) - 3,
        z: z + Math.floor((lead + at) / 7) - 2.5,
        // Twice the work, twice as tall. A day with little or nothing to measure (a stretch, by weight lifted) still
        // stands, at the lowest.
        height: list.length === 0 ? 0 : Math.max(LOW, HIGH * (most > 0 ? value / most : 0)),
        value,
        workouts: list.length,
        records: list.reduce((sum, session) => sum + (timeline.get(session.id)?.length ?? 0), 0),
      };
      if (day.workouts > 0 && (!tallest || day.height > tallest.height)) tallest = day;
      return day;
    });
    return { key: `${year}-${String(month + 1).padStart(2, '0')}`, label: monthLabelOf(year, month).slice(0, 3), x, z, future: new Date(year, month, 1) > now, days };
  });
  return { year, measure, months, tallest, daysTrained: byDay.size, reach: [(across * (BLOCK.width + BLOCK.streetX)) / 2, (deep * (BLOCK.depth + BLOCK.streetZ)) / 2] };
}

export interface SkylineColours {
  /** The ground, a day on it, and the low and tall towers' colours. */
  ground: string;
  tile: string;
  low: string;
  high: string;
  gold: string;
}

const between = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** The whole city as triangles. Towers rise from January on (each corner's `rise`). */
export function skylineMesh(city: Skyline, colours: SkylineColours): Float32Array {
  const mesh = new MeshBuilder();
  const ground = linear(colours.ground);
  const tile = linear(colours.tile);
  const low = linear(colours.low);
  const high = linear(colours.high);
  const gold = linear(colours.gold);
  city.months.forEach((month, order) => {
    block(mesh, { x: month.x, z: month.z, width: BLOCK.width, depth: BLOCK.depth, bottom: 0, top: GROUND, colour: ground, bevel: 0.1 });
    month.days.forEach((day, at) => {
      if (day.height === 0) {
        if (!month.future) block(mesh, { x: day.x, z: day.z, width: TOWER, depth: TOWER, bottom: GROUND, top: GROUND + 0.05, colour: tile, bevel: 0.03 });
        return;
      }
      const share = (day.height - LOW) / (HIGH - LOW);
      const colour = between(low, high, share);
      const record = day.records > 0;
      const top = GROUND + day.height;
      block(mesh, { x: day.x, z: day.z, width: TOWER, depth: TOWER, bottom: GROUND, top, colour, bevel: 0.09, topColour: record ? gold : between(colour, [1, 1, 1], 0.12), metal: 0, rise: 0.01 + ((order + at / 31) / 12) * 0.98 });
    });
  });
  return mesh.build();
}

/** The day picked, as a shell over its tower in one colour. */
export function towerMesh(day: SkylineDay, hex: string): Float32Array {
  const mesh = new MeshBuilder();
  block(mesh, { x: day.x, z: day.z, width: TOWER + 0.1, depth: TOWER + 0.1, bottom: GROUND, top: GROUND + day.height + 0.06, colour: linear(hex), bevel: 0.1 });
  return mesh.build();
}

/** What a view of the whole city has to take in: the ground's corners, and room for a tall tower at the back. */
export function cityCorners({ reach: [x, z] }: Skyline): Vec3[] {
  const [w, d] = [x - BLOCK.streetX / 2, z - BLOCK.streetZ / 2];
  return [[-w, 0, -d], [w, 0, -d], [-w, 0, d + 1.5], [w, 0, d + 1.5], [-w, HIGH, -d], [w, HIGH * 0.6, -d]];
}

/** Days with a tower, in order: what stepping from one to the next goes through. */
export const trainedDays = (city: Skyline): SkylineDay[] => city.months.flatMap((month) => month.days.filter((day) => day.height > 0));

/** Where each month's name goes: on the street in front of its block. */
export const monthSigns = (city: Skyline): Array<{ text: string; x: number; z: number; future: boolean }> =>
  city.months.map((month) => ({ text: month.label, x: month.x - BLOCK.width / 2, z: month.z + BLOCK.depth / 2 + 0.95, future: month.future }));

/** The trained day under a line from the camera: the first tower it meets. */
export function dayUnder(city: Skyline, from: Vec3, direction: Vec3): SkylineDay | null {
  let found: SkylineDay | null = null;
  let nearest = Infinity;
  // A little wider than drawn, so a finger finds a thin tower.
  const half = 0.5;
  for (const month of city.months)
    for (const day of month.days) {
      if (day.height === 0) continue;
      const far = rayBox(from, direction, [day.x - half, GROUND, day.z - half], [day.x + half, GROUND + day.height, day.z + half]);
      if (far !== null && far < nearest) {
        nearest = far;
        found = day;
      }
    }
  return found;
}

// --- Without WebGL: the same city, drawn flat ---------------------------------

export interface Face {
  points: string;
  fill: string;
}

const channel = (value: number) => {
  const s = value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;
  return Math.round(Math.min(1, Math.max(0, s)) * 255)
    .toString(16)
    .padStart(2, '0');
};
const css = (colour: Vec3, light: number) => `#${colour.map((value) => channel(value * light)).join('')}`;

/**
 * The city from one corner with no perspective, as flat shapes back to front:
 * for the phone apps, a browser without WebGL, and small previews. `months`
 * keeps only those blocks; `picked` is the day to draw in `pickedColour`.
 */
export function flatSkyline(
  city: Skyline,
  colours: SkylineColours,
  { months = city.months, picked = null, pickedColour = colours.gold }: { months?: readonly SkylineMonth[]; picked?: string | null; pickedColour?: string } = {},
): { faces: Face[]; width: number; height: number } {
  const eye = orbit([0, 0, 0], 1, Math.PI / 5, 0.62);
  const right: Vec3 = [Math.cos(Math.PI / 5), 0, -Math.sin(Math.PI / 5)];
  const up: Vec3 = [-Math.sin(0.62) * Math.sin(Math.PI / 5), Math.cos(0.62), -Math.sin(0.62) * Math.cos(Math.PI / 5)];
  const flat = (p: Vec3): [number, number] => [p[0] * right[0] + p[2] * right[2], -(p[0] * up[0] + p[1] * up[1] + p[2] * up[2])];
  type Side = { corners: Vec3[]; colour: Vec3; light: number };
  const boxes: Array<{ depth: number; faces: Side[] }> = [];
  const box = (x: number, z: number, w: number, d: number, bottom: number, top: number, colour: Vec3, roof: Vec3, order: number) => {
    const [l, r, b, f] = [x - w / 2, x + w / 2, z - d / 2, z + d / 2];
    const lid: Side = { corners: [[l, top, f], [r, top, f], [r, top, b], [l, top, b]], colour: roof, light: 1 };
    const walls: Side[] = [
      { corners: [[l, bottom, f], [r, bottom, f], [r, top, f], [l, top, f]], colour, light: 0.74 },
      { corners: [[r, bottom, f], [r, bottom, b], [r, top, b], [r, top, f]], colour, light: 0.5 },
    ];
    // A day with no tower is only its tile.
    boxes.push({ depth: order * 1e4 + x * eye[0] + z * eye[2], faces: top > bottom ? [...walls, lid] : [lid] });
  };
  const [ground, tile, low, high, gold] = [colours.ground, colours.tile, colours.low, colours.high, colours.gold].map(linear) as [Vec3, Vec3, Vec3, Vec3, Vec3];
  for (const month of months) {
    box(month.x, month.z, BLOCK.width, BLOCK.depth, 0, GROUND, ground, ground, 0);
    for (const day of month.days) {
      if (day.height === 0) {
        if (!month.future) box(day.x, day.z, TOWER, TOWER, GROUND, GROUND, tile, tile, 1);
        continue;
      }
      const on = day.key === picked;
      const colour = on ? linear(pickedColour) : between(low, high, (day.height - LOW) / (HIGH - LOW));
      box(day.x, day.z, TOWER, TOWER, GROUND, GROUND + day.height, colour, day.records > 0 && !on ? gold : colour, 2);
    }
  }
  boxes.sort((a, b) => a.depth - b.depth);
  const shapes = boxes.flatMap(({ faces }) => faces.map(({ corners, colour, light }) => ({ points: corners.map(flat), fill: css(colour, light) })));
  const all = shapes.flatMap((shape) => shape.points);
  if (all.length === 0) return { faces: [], width: 1, height: 1 };
  const left = Math.min(...all.map((p) => p[0]));
  const top = Math.min(...all.map((p) => p[1]));
  const scale = 10;
  return {
    faces: shapes.map((shape) => ({ fill: shape.fill, points: shape.points.map(([x, y]) => `${((x - left) * scale).toFixed(1)},${((y - top) * scale).toFixed(1)}`).join(' ') })),
    width: Math.ceil((Math.max(...all.map((p) => p[0])) - left) * scale),
    height: Math.ceil((Math.max(...all.map((p) => p[1])) - top) * scale),
  };
}
