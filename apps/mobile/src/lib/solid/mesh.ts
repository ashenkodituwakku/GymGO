/**
 * Shapes for GymGO's 3D drawings, built as plain triangles: things turned on
 * a lathe (a bar, a plate) and blocks (a day's tower). Each corner carries
 * its place, which way it faces, its colour, how metallic it is, and when it
 * rises (0 at once, 1 last; the skyline's towers).
 *
 * No React Native here, so it is unit-tested in Node.
 */

import type { Vec3 } from './matrix';

/** Numbers per corner: place 3, facing 3, colour 3, metal, rise. */
export const STRIDE = 11;

/** "#5856D6" as light rather than as a screen's numbers, so shading adds up right. */
export function linear(hex: string): Vec3 {
  const match = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(hex);
  if (!match) return [0.5, 0.5, 0.5];
  const one = (text: string) => {
    const s = parseInt(text, 16) / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return [one(match[1]!), one(match[2]!), one(match[3]!)];
}

export class MeshBuilder {
  private data = new Float32Array(4096 * STRIDE);
  private used = 0;

  get corners(): number {
    return this.used / STRIDE;
  }

  corner(place: Vec3, facing: Vec3, colour: Vec3, metal: number, rise: number): void {
    if (this.used + STRIDE > this.data.length) {
      const bigger = new Float32Array(this.data.length * 2);
      bigger.set(this.data);
      this.data = bigger;
    }
    this.data.set([place[0], place[1], place[2], facing[0], facing[1], facing[2], colour[0], colour[1], colour[2], metal, rise], this.used);
    this.used += STRIDE;
  }

  /** Four corners, anticlockwise seen from outside. */
  quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, facing: Vec3 | readonly [Vec3, Vec3, Vec3, Vec3], colour: Vec3, metal = 0, rise = 0): void {
    const [na, nb, nc, nd] = (typeof facing[0] === 'number' ? [facing, facing, facing, facing] : facing) as readonly [Vec3, Vec3, Vec3, Vec3];
    this.corner(a, na, colour, metal, rise);
    this.corner(b, nb, colour, metal, rise);
    this.corner(c, nc, colour, metal, rise);
    this.corner(a, na, colour, metal, rise);
    this.corner(c, nc, colour, metal, rise);
    this.corner(d, nd, colour, metal, rise);
  }

  build(): Float32Array {
    return this.data.slice(0, this.used);
  }
}

/** One step along a turned shape's outline: from the last point to here, in this colour. */
export interface TurnStep {
  /** Along the axis. */
  x: number;
  /** Out from the axis. */
  r: number;
  colour: Vec3;
  metal: number;
}

/**
 * A shape turned on a lathe round the X axis. The outline runs from the
 * +X end out and back round to the -X end; each step is flat along the
 * outline (crisp edges) and smooth round the axis.
 */
export function turn(mesh: MeshBuilder, outline: readonly TurnStep[], sides = 64): void {
  for (let at = 1; at < outline.length; at += 1) {
    const from = outline[at - 1]!;
    const to = outline[at]!;
    const dx = to.x - from.x;
    const dr = to.r - from.r;
    const length = Math.hypot(dx, dr);
    if (length < 1e-9) continue;
    // Outwards, for an outline that runs from +X round to -X.
    const nx = dr / length;
    const nr = -dx / length;
    for (let side = 0; side < sides; side += 1) {
      const a = (side / sides) * Math.PI * 2;
      const b = ((side + 1) / sides) * Math.PI * 2;
      const point = (step: TurnStep, angle: number): Vec3 => [step.x, step.r * Math.cos(angle), step.r * Math.sin(angle)];
      const facing = (angle: number): Vec3 => [nx, nr * Math.cos(angle), nr * Math.sin(angle)];
      mesh.quad(point(from, a), point(to, a), point(to, b), point(from, b), [facing(a), facing(a), facing(b), facing(b)], to.colour, to.metal);
    }
  }
}

export interface Block {
  /** Its foot's middle, across and in. */
  x: number;
  z: number;
  width: number;
  depth: number;
  /** From where to where, up. */
  bottom: number;
  top: number;
  colour: Vec3;
  /** Its flat top's colour, when not the sides'. */
  topColour?: Vec3;
  /** How much its top edges are cut back. */
  bevel?: number;
  metal?: number;
  rise?: number;
}

/** A block with its top edges cut back, so each catches the light. No underside: nothing looks up at it. */
export function block(mesh: MeshBuilder, { x, z, width, depth, bottom, top, colour, topColour = colour, bevel = 0, metal = 0, rise = 0 }: Block): void {
  const w = width / 2;
  const d = depth / 2;
  const cut = Math.min(bevel, w * 0.8, d * 0.8, Math.max(0, top - bottom) * 0.8);
  const waist = top - cut;
  const at = (sx: number, sz: number, y: number, inset = 0): Vec3 => [x + sx * (w - inset), y, z + sz * (d - inset)];
  const slope = Math.SQRT1_2;
  // Each side, by the two corners it runs between, anticlockwise from outside.
  const sides: Array<[[number, number], [number, number], Vec3]> = [
    [[-1, 1], [1, 1], [0, 0, 1]],
    [[1, 1], [1, -1], [1, 0, 0]],
    [[1, -1], [-1, -1], [0, 0, -1]],
    [[-1, -1], [-1, 1], [-1, 0, 0]],
  ];
  for (const [[ax, az], [bx, bz], out] of sides) {
    if (waist > bottom) mesh.quad(at(ax, az, bottom), at(bx, bz, bottom), at(bx, bz, waist), at(ax, az, waist), out, colour, metal, rise);
    if (cut > 0) mesh.quad(at(ax, az, waist), at(bx, bz, waist), at(bx, bz, top, cut), at(ax, az, top, cut), [out[0] * slope, slope, out[2] * slope], topColour, metal, rise);
  }
  mesh.quad(at(-1, 1, top, cut), at(1, 1, top, cut), at(1, -1, top, cut), at(-1, -1, top, cut), [0, 1, 0], topColour, metal, rise);
}

export type Point = readonly [number, number];

const twice = (a: Point, b: Point, c: Point) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

/**
 * A flat shape as triangles, three points at a time: `outline` anticlockwise,
 * with an anticlockwise `hole` left out of it when given. Its corners are
 * snipped off one by one (a hole is first joined to the outline by a slit),
 * which is slow for thousands of points and instant for a logo's hundred.
 */
export function flat(outline: readonly Point[], hole?: readonly Point[]): Point[] {
  let ring = [...outline];
  if (hole?.length) {
    // From the hole's rightmost point to the outline's nearest beyond it: nothing of the hole is that way.
    const from = hole.reduce((best, point, at) => (point[0] > hole[best]![0] ? at : best), 0);
    const [hx, hy] = hole[from]!;
    let to = -1;
    ring.forEach(([x, y], at) => {
      if (x > hx && (to < 0 || Math.hypot(x - hx, y - hy) < Math.hypot(ring[to]![0] - hx, ring[to]![1] - hy))) to = at;
    });
    const round = Array.from({ length: hole.length + 1 }, (_, k) => hole[(from - k + hole.length * 2) % hole.length]!);
    ring = [...ring.slice(0, to + 1), ...round, ...ring.slice(to)];
  }
  const out: Point[] = [];
  let misses = 0;
  let at = 0;
  while (ring.length > 3 && misses <= ring.length) {
    const n = ring.length;
    const [a, b, c] = [ring[(at + n - 1) % n]!, ring[at % n]!, ring[(at + 1) % n]!];
    const inside = (p: Point) => p !== a && p !== b && p !== c && twice(a, b, p) >= 0 && twice(b, c, p) >= 0 && twice(c, a, p) >= 0 && !(p[0] === a[0] && p[1] === a[1]) && !(p[0] === b[0] && p[1] === b[1]) && !(p[0] === c[0] && p[1] === c[1]);
    if (twice(a, b, c) > 0 && !ring.some(inside)) {
      out.push(a, b, c);
      ring.splice(at % n, 1);
      misses = 0;
      // On past the next corner, so the triangles don't all fan from one point.
      at = (at + 1) % ring.length;
    } else {
      at = (at + 1) % n;
      misses += 1;
    }
  }
  if (ring.length === 3) out.push(...ring);
  return out;
}
