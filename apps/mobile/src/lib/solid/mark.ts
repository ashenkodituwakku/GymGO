/**
 * GymGO's mark as a solid thing (the welcome, components/solid/): the G whose
 * bar turns into an arrow. Its outline here is the logo's own, worked out as
 * the arcs and lines it's made of rather than points along it
 * (lib/solid/logoOutline.ts), so light runs round its edges without a break.
 * The edges are rounded over, and the ribbon's two folds are drawn on its face
 * as it's lit (RIBBON, components/solid/view.ts). 1 across, its middle at 0,
 * facing along Z.
 *
 * A G seen from behind isn't a G, and its arrow points the wrong way: what
 * shows it turns it no further than MARK_TURN either way.
 *
 * No React Native here, so it is unit-tested in Node.
 */

import { LOGO_HEIGHT } from './logoOutline';
import type { Vec3 } from './matrix';
import { flat, linear, MeshBuilder, type Point } from './mesh';

/** A corner's `metal`: the mark's own satin, with the folds of its ribbon. */
export const RIBBON = 3;
/** How far round it may be seen, in radians, before it stops reading as the logo. */
export const MARK_TURN = 0.75;

/** Half its thickness, how much its edges are rounded over, and in how many steps. */
const HALF = 0.105;
const ROUND = 0.027;
const STEPS = 5;

/** The ring of the G: its middle, outside and inside; and the angle its end is at. */
const MIDDLE: Point = [-0.0674, 0];
const [OUTER, INNER] = [0.4329, 0.2428];
const END = 0.976;

export interface EdgePoint {
  at: Point;
  /** Which way is out. */
  out: Point;
}

/** Round an arc from one angle to another, a point about every 4 degrees. `way` is 1 for one that bulges out, -1 for one that's cut in. */
function arc([cx, cy]: Point, r: number, from: number, to: number, way: 1 | -1): EdgePoint[] {
  const steps = Math.max(2, Math.ceil(Math.abs(to - from) / 0.07));
  return Array.from({ length: steps + 1 }, (_, k) => {
    const angle = from + ((to - from) * k) / steps;
    const [x, y] = [Math.cos(angle), Math.sin(angle)];
    return { at: [cx + x * r, cy + y * r], out: [x * way, y * way] };
  });
}

/** The logo's edge, anticlockwise from the end of the G, with which way each point faces. */
export function markOutline(): EdgePoint[] {
  const half = Math.PI / 2;
  const slope = Math.PI / 4;
  const [mx, my] = MIDDLE;
  const cap = (OUTER - INNER) / 2;
  const capAt: Point = [mx + Math.cos(END) * (INNER + cap), my + Math.sin(END) * (INNER + cap)];
  // The arrow: its point, its upper corner, where that meets the bar, and the bar's end.
  const [tip, top, inside, bar] = [0.0376, 0.0371, 0.012, 0.0285];
  const tipAt: Point = [0.5 - tip, -0.0293];
  const [stem, over, under, left] = [0.2446, 0.0656, -0.125, -0.107];
  const topAt: Point = [stem + top, 0.1893 - top];
  // Where the bar's underside runs into the ring.
  const crook = 0.01;
  const crookAt: Point = [mx + Math.sqrt((INNER - crook) ** 2 - (under - crook - my) ** 2), under - crook];
  const crookTo = Math.atan2(crookAt[1] - my, crookAt[0] - mx);
  const points = [
    ...arc(MIDDLE, OUTER, END, Math.PI * 2 - slope, 1),
    ...arc(tipAt, tip, -slope, slope, 1),
    ...arc(topAt, top, slope, Math.PI, 1),
    ...arc([stem - inside, over + inside], inside, 0, -half, -1),
    ...arc([left + bar, over - bar], bar, half, Math.PI, 1),
    ...arc([left + bar, under + bar], bar, Math.PI, Math.PI + half, 1),
    ...arc(crookAt, crook, half, crookTo, -1),
    ...arc(MIDDLE, INNER, crookTo, END - Math.PI * 2, -1),
    ...arc(capAt, cap, END - Math.PI, END, 1),
  ];
  // Where one runs straight on into the next, once.
  return points.filter(({ at: [x, y] }, k) => {
    const [nx, ny] = points[(k + 1) % points.length]!.at;
    return Math.hypot(nx - x, ny - y) > 1e-5;
  });
}

export function markMesh(colours: { top: string; foot: string; edge: string }): Float32Array {
  const mesh = new MeshBuilder();
  const [top, foot, edge] = [linear(colours.top), linear(colours.foot), linear(colours.edge)];
  const outline = markOutline();
  const n = outline.length;
  const mix = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const face = (y: number): Vec3 => mix(top, foot, Math.min(1, Math.max(0, 0.5 - y / LOGO_HEIGHT)));

  const inner = outline.map(({ at: [x, y], out: [ox, oy] }): Point => [x - ox * ROUND, y - oy * ROUND]);
  const triangles = flat(inner);
  for (const way of [1, -1] as const)
    for (let k = 0; k < triangles.length; k += 3)
      for (const at of way > 0 ? [0, 1, 2] : [2, 1, 0]) {
        const [x, y] = triangles[k + at]!;
        mesh.corner([x, y, way * HALF], [0, 0, way], face(y), RIBBON, 0);
      }

  /** Over the edge, front to side: how far in from the outline, how far forward, and which way it faces. */
  const over = Array.from({ length: STEPS + 1 }, (_, k) => {
    const angle = (k / STEPS) * (Math.PI / 2);
    return { inset: ROUND * (1 - Math.sin(angle)), z: HALF - ROUND + ROUND * Math.cos(angle), side: Math.sin(angle), front: Math.cos(angle) };
  });
  const place = ({ at: [x, y], out: [ox, oy] }: EdgePoint, { inset, z }: { inset: number; z: number }, way: number): Vec3 => [x - ox * inset, y - oy * inset, z * way];
  const facing = ({ out: [ox, oy] }: EdgePoint, { side, front }: { side: number; front: number }, way: number): Vec3 => [ox * side, oy * side, front * way];
  outline.forEach((a, k) => {
    const b = outline[(k + 1) % n]!;
    const wall = HALF - ROUND;
    const flatOut = (point: EdgePoint): Vec3 => [point.out[0], point.out[1], 0];
    mesh.quad([a.at[0], a.at[1], wall], [a.at[0], a.at[1], -wall], [b.at[0], b.at[1], -wall], [b.at[0], b.at[1], wall], [flatOut(a), flatOut(a), flatOut(b), flatOut(b)], edge, RIBBON);
    for (const way of [1, -1] as const)
      for (let step = 0; step < STEPS; step += 1) {
        const [from, to] = [over[step]!, over[step + 1]!];
        const corners: [Vec3, Vec3, Vec3, Vec3] = [place(a, from, way), place(a, to, way), place(b, to, way), place(b, from, way)];
        const ways: [Vec3, Vec3, Vec3, Vec3] = [facing(a, from, way), facing(a, to, way), facing(b, to, way), facing(b, from, way)];
        // The face's colour most of the way over, then the side's.
        const colour = step < STEPS - 1 ? face((a.at[1] + b.at[1]) / 2) : mix(face((a.at[1] + b.at[1]) / 2), edge, 0.5);
        if (way > 0) mesh.quad(...corners, ways, colour, RIBBON);
        else mesh.quad(corners[3], corners[2], corners[1], corners[0], [ways[3], ways[2], ways[1], ways[0]], colour, RIBBON);
      }
  });
  return mesh.build();
}

/** What a view of it has to take in, turned any way it may be. */
export const markCorners = (): Vec3[] => [[-0.52, 0, 0], [0.52, 0, 0], [0, 0.46, 0], [0, -0.46, 0], [0, 0, 0.5]];
