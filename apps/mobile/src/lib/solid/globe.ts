/**
 * The world as GymGO covers it (app/globe.tsx): land in dots, a beacon on
 * each city with gyms built in, taller the more it has, and day and night
 * where they really are now. 1 is the globe's radius; north is up, and a
 * camera at yaw equal to a longitude looks straight at it.
 *
 * No React Native here, so it is unit-tested in Node.
 */

import type { LatLng } from '@gymgo/domain';
import { GLOBE_DOTS, GLOBE_LAND } from './globeLand';
import { cross, dot, normalise, type Vec3 } from './matrix';
import { linear, MeshBuilder } from './mesh';

const RAD = Math.PI / 180;
/** For things that shine by themselves, whatever the light on them (components/solid/view.ts). */
export const GLOW = 2;

/** Where a place is on a globe of this radius. */
export function onGlobe({ lat, lng }: LatLng, radius = 1): Vec3 {
  const [p, l] = [lat * RAD, lng * RAD];
  return [radius * Math.cos(p) * Math.sin(l), radius * Math.sin(p), radius * Math.cos(p) * Math.cos(l)];
}

/** Which way the sun is from the middle of the earth at this moment: to within a fraction of a degree. */
export function sunAt(now: Date): { towards: Vec3; over: LatLng } {
  const days = now.getTime() / 86_400_000 - 10_957.5; // from noon on 1 January 2000
  const mean = (280.46 + 0.9856474 * days) * RAD;
  const anomaly = (357.528 + 0.9856003 * days) * RAD;
  const along = mean + (1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * RAD;
  const tilt = 23.439 * RAD;
  const lat = Math.asin(Math.sin(tilt) * Math.sin(along)) / RAD;
  const rising = Math.atan2(Math.cos(tilt) * Math.sin(along), Math.cos(along)) / RAD;
  const turned = 280.46062 + 360.98564737 * days;
  const lng = ((((rising - turned) % 360) + 540) % 360) - 180;
  const over = { lat, lng };
  return { towards: onGlobe(over), over };
}

/** How high the sun stands over a place, from -1 (midnight) to 1 (overhead). Above 0 it's day. */
export const sunHeight = (place: LatLng, sun: Vec3): number => dot(onGlobe(place), sun);

let dots: LatLng[] | null = null;
/** Every dot of land. */
export function landDots(): LatLng[] {
  if (dots) return dots;
  const bits = Uint8Array.from(atob(GLOBE_LAND), (letter) => letter.charCodeAt(0));
  dots = [];
  for (let at = 0; at < GLOBE_DOTS; at += 1)
    if (bits[at >> 3]! & (1 << (at & 7)))
      dots.push({ lat: Math.asin(1 - (2 * (at + 0.5)) / GLOBE_DOTS) / RAD, lng: ((((at * 137.50776405003785) % 360) + 540) % 360) - 180 });
  return dots;
}

/** Two directions along the ground at a place. */
function ground(up: Vec3): [Vec3, Vec3] {
  const east = normalise(cross(Math.abs(up[1]) > 0.99 ? [1, 0, 0] : [0, 1, 0], up));
  return [east, cross(up, east)];
}

/** The sea, and the land on it in dots. */
export function earthMesh(colours: { sea: string; land: string }): Float32Array {
  const mesh = new MeshBuilder();
  const sea = linear(colours.sea);
  const land = linear(colours.land);
  const [rows, turns] = [36, 72];
  const at = (row: number, turn: number) => onGlobe({ lat: 90 - (row / rows) * 180, lng: (turn / turns) * 360 - 180 });
  for (let row = 0; row < rows; row += 1)
    for (let turn = 0; turn < turns; turn += 1) {
      const corners = [at(row, turn), at(row + 1, turn), at(row + 1, turn + 1), at(row, turn + 1)] as const;
      mesh.quad(...corners, corners, sea, 0);
    }
  const size = 0.0105;
  for (const place of landDots()) {
    const up = onGlobe(place);
    const [east, north] = ground(up);
    const corner = (k: number): Vec3 => {
      const [c, s] = [Math.cos((k * Math.PI) / 3) * size, Math.sin((k * Math.PI) / 3) * size];
      return [0, 1, 2].map((i) => up[i]! * 1.004 + east[i]! * c + north[i]! * s) as unknown as Vec3;
    };
    // Six sides, as four triangles.
    for (const [a, b, c] of [[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 5]] as const) for (const k of [a, b, c]) mesh.corner(corner(k), up, land, 0, 0);
  }
  return mesh.build();
}

export interface GlobeCity {
  id: string;
  name: string;
  centre: LatLng;
  gyms: number;
  /** You've checked in at a gym there. */
  visited: boolean;
}

/** How tall a city's beacon stands, `most` being the busiest city's gyms. */
export const beaconHeight = (gyms: number, most: number): number => 0.03 + 0.11 * Math.sqrt(most > 0 ? gyms / most : 0);

function beacon(mesh: MeshBuilder, place: LatLng, height: number, width: number, hex: string): void {
  const up = onGlobe(place);
  const [east, north] = ground(up);
  const colour = linear(hex);
  const corner = (k: number, tall: number, share: number): Vec3 => {
    const [c, s] = [Math.cos((k * Math.PI) / 3) * width * share, Math.sin((k * Math.PI) / 3) * width * share];
    return [0, 1, 2].map((i) => up[i]! * (1 + tall) + east[i]! * c + north[i]! * s) as unknown as Vec3;
  };
  for (let k = 0; k < 6; k += 1) {
    const middle = ((k + 0.5) * Math.PI) / 3;
    const out = [0, 1, 2].map((i) => east[i]! * Math.cos(middle) + north[i]! * Math.sin(middle)) as unknown as Vec3;
    // A little lighter on alternate sides, so it reads as solid while it shines.
    const side = (k % 2 ? colour : colour.map((value) => value * 0.78)) as unknown as Vec3;
    mesh.quad(corner(k, 0, 1), corner(k + 1, 0, 1), corner(k + 1, height, 0.72), corner(k, height, 0.72), out, side, GLOW);
    for (const point of [corner(k, height, 0.72), corner(k + 1, height, 0.72), onGlobe(place, 1 + height + width * 0.5)]) mesh.corner(point, up, colour, GLOW, 0);
  }
}

export function citiesMesh(cities: readonly GlobeCity[], colours: { city: string; visited: string }, picked: string | null, pickedColour: string): Float32Array {
  const mesh = new MeshBuilder();
  const most = Math.max(0, ...cities.map((city) => city.gyms));
  for (const city of cities) {
    const on = city.id === picked;
    beacon(mesh, city.centre, beaconHeight(city.gyms, most) + (on ? 0.02 : 0), on ? 0.02 : 0.0145, on ? pickedColour : city.visited ? colours.visited : colours.city);
  }
  return mesh.build();
}

/** How far apart two places are round the world, as an angle. */
export const angleBetween = (a: LatLng, b: LatLng): number => Math.acos(Math.min(1, Math.max(-1, dot(onGlobe(a), onGlobe(b)))));

/** The way there, as beads along the shortest line round the world, lifting off the ground between. */
export function wayMesh(from: LatLng, to: LatLng, hex: string): Float32Array {
  const mesh = new MeshBuilder();
  const angle = angleBetween(from, to);
  if (angle < 0.02 || angle > Math.PI - 0.01) return mesh.build();
  const [a, b] = [onGlobe(from), onGlobe(to)];
  const colour = linear(hex);
  const beads = Math.max(6, Math.round(angle / 0.035));
  for (let k = 1; k < beads; k += 1) {
    const t = k / beads;
    const [p, q] = [Math.sin((1 - t) * angle) / Math.sin(angle), Math.sin(t * angle) / Math.sin(angle)];
    const lift = 1.012 + Math.sin(Math.PI * t) * angle * 0.13;
    const middle = [0, 1, 2].map((i) => (a[i]! * p + b[i]! * q) * lift) as unknown as Vec3;
    const size = 0.0075;
    const tip = (axis: number, way: number): Vec3 => [0, 1, 2].map((i) => middle[i]! + (i === axis ? way * size : 0)) as unknown as Vec3;
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) for (const point of [tip(0, x), tip(1, y), tip(2, z)]) mesh.corner(point, normalise([x, y, z]), colour, GLOW, 0);
  }
  return mesh.build();
}

/** The city nearest a spot on screen, of those on the near side. `spot` is where a point of the scene is drawn. */
export function cityAt(cities: readonly GlobeCity[], eye: Vec3, spot: (point: Vec3) => { x: number; y: number } | null, tap: { x: number; y: number }, within = 26): GlobeCity | null {
  let found: GlobeCity | null = null;
  let nearest = within;
  const most = Math.max(0, ...cities.map((city) => city.gyms));
  for (const city of cities) {
    if (!faces(city.centre, eye)) continue;
    const at = spot(onGlobe(city.centre, 1 + beaconHeight(city.gyms, most) / 2));
    const far = at ? Math.hypot(at.x - tap.x, at.y - tap.y) : Infinity;
    if (far < nearest) [found, nearest] = [city, far];
  }
  return found;
}

/** Whether a place is on the side of the globe an eye there can see. */
export const faces = (place: LatLng, eye: Vec3): boolean => dot(onGlobe(place), eye) > 1.02;

/** Which built-in city each gym is in, counted: the nearest within 60 km. */
export function gymsByCity(cities: ReadonlyArray<{ id: string; centre: LatLng }>, gyms: ReadonlyArray<{ id: string; position: LatLng }>): { counts: Map<string, number>; cityOf: Map<string, string> } {
  const counts = new Map<string, number>();
  const cityOf = new Map<string, string>();
  const LIMIT = 60 / 111.32;
  for (const { id, position } of gyms) {
    let best: string | null = null;
    let nearest = LIMIT;
    for (const city of cities) {
      const up = position.lat - city.centre.lat;
      if (Math.abs(up) > nearest) continue;
      const far = Math.hypot(up, (position.lng - city.centre.lng) * Math.cos(position.lat * RAD));
      if (far < nearest) [best, nearest] = [city.id, far];
    }
    if (best === null) continue;
    counts.set(best, (counts.get(best) ?? 0) + 1);
    cityOf.set(id, best);
  }
  return { counts, cityOf };
}

/** The globe drawn flat, seen from over a place (0 to 100 each way): land as one path of dots, and the cities on this side. */
export function flatGlobe(cities: readonly GlobeCity[], over: LatLng): { land: string; cities: Array<{ id: string; x: number; y: number; visited: boolean }> } {
  const up = onGlobe(over);
  const [east, north] = ground(up);
  const flat = (place: LatLng): [number, number] | null => {
    const at = onGlobe(place);
    return dot(at, up) < 0.03 ? null : [50 + dot(at, east) * 47, 50 - dot(at, north) * 47];
  };
  return {
    land: landDots()
      .map(flat)
      .filter((at) => at !== null)
      .map(([x, y]) => `M${x.toFixed(1)} ${y.toFixed(1)}h.01`)
      .join(''),
    cities: cities.flatMap((city) => {
      const at = flat(city.centre);
      return at ? [{ id: city.id, x: at[0], y: at[1], visited: city.visited }] : [];
    }),
  };
}
