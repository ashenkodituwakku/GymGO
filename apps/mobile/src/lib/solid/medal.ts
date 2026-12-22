/**
 * A medal as a 3D shape (components/solid/Medal3D.web.tsx): a struck coin
 * with a raised rim, a grooved edge, a ring of studs, and GymGO's logo cut
 * deep into both faces and filled with its blue. Its middle is at 0
 * and its faces look along X, out from the bar's axis as a plate's do, so it
 * is turned on the same lathe. 1 across from middle to rim.
 *
 * No React Native here, so it is unit-tested in Node.
 */

import type { Metal } from '../medals';
import type { Vec3 } from './matrix';
import { LOGO_HEIGHT, LOGO_OUTLINE } from './logoOutline';
import { flat, linear, MeshBuilder, turn, type Point, type TurnStep } from './mesh';

/** Each metal's colour, and the ink its words are struck in. */
export const METAL_COLOURS: Record<Metal, { metal: string; deep: string; light: string; enamel?: readonly [string, string] }> = {
  bronze: { metal: '#C98A55', deep: '#6B3F1D', light: '#F0C49C' },
  silver: { metal: '#C9CED6', deep: '#565D68', light: '#FFFFFF' },
  gold: { metal: '#E9B53C', deep: '#7A5208', light: '#FFE9A8' },
  platinum: { metal: '#A9D3DE', deep: '#2F6170', light: '#F0FCFF' },
  rose: { metal: '#E59A93', deep: '#7C3029', light: '#FFD9D4' },
  midnight: { metal: '#6C6BC9', deep: '#1B1A4F', light: '#C9C8FF', enamel: ['#FFFFFF', '#CFCBFF'] },
};
/** GymGO's own blue and violet, in the logo cut into each medal. */
export const ENAMEL: readonly [string, string] = ['#3F5BFF', '#5A1FE0'];
/** One not earned yet: a plain blank. */
export const BLANK = { metal: '#8E9198', deep: '#4A4D54', light: '#B9BCC3' };

const THICK = 0.075;
/** Where the face lies, inside the rim: words are painted just over it. */
export const FACE = THICK - 0.028;
const GROOVES = 120;
const STUDS = 48;

/** Where the logo is cut: how far up, and how wide. Above the number on the front, across the whole of the back. */
export const CUT = { front: { up: 0.27, size: 0.72 }, back: { up: 0.12, size: 1.04 } } as const;
/** How deep: most of the way to the middle. */
const FLOOR = 0.008;

/** `bare`: the logo large on both faces, with no room kept for a number (the coin the welcome opens on). */
export function medalMesh(colour: { metal: string; light: string; enamel?: readonly [string, string] }, earned = true, bare = false): Float32Array {
  const mesh = new MeshBuilder();
  const paint = linear(colour.metal);
  // A blank is hardly polished at all.
  const metal = earned ? 0.88 : 0.35;
  const bright = linear(colour.light);
  const enamel = earned ? (colour.enamel ?? ENAMEL) : (['#55585F', '#3F4248'] as const);
  const darker: Vec3 = [paint[0] * 0.8, paint[1] * 0.8, paint[2] * 0.8];
  const step = (x: number, r: number, tone: Vec3 = paint): TurnStep => ({ x, r, colour: tone, metal });
  // Each face, very slightly domed so the light slides across it as it turns, with the logo cut into it: down
  // through the metal to an enamel floor, the right way round from either side.
  for (const side of [1, -1] as const) {
    const at = (u: number, v: number, x: number): Vec3 => [side * x, v, -side * u];
    const domed = (u: number, v: number): Vec3 => {
      const length = Math.hypot(1, u * 0.42, v * 0.42);
      return [side / length, (v * 0.42) / length, (-side * u * 0.42) / length];
    };
    const { up, size } = CUT[side > 0 && !bare ? 'front' : 'back'];
    const cut = LOGO_OUTLINE.map(([x, y]): Point => [x * size, y * size + up]);
    const rim = Array.from({ length: 96 }, (_, k): Point => [0.74 * Math.cos((k / 96) * Math.PI * 2), 0.74 * Math.sin((k / 96) * Math.PI * 2)]);
    for (const [u, v] of flat(rim, cut)) mesh.corner(at(u, v, FACE), domed(u, v), paint, metal, 0);
    // The enamel, blue at the top to violet at the foot, as the logo's own ground is.
    const [top, foot] = [linear(enamel[0]), linear(enamel[1])];
    for (const [u, v] of flat(cut)) {
      const t = Math.min(1, Math.max(0, 0.5 - (v - up) / (size * LOGO_HEIGHT)));
      mesh.corner(at(u, v, FLOOR), [side, 0, 0], [0, 1, 2].map((k) => top[k]! + (foot[k]! - top[k]!) * t) as unknown as Vec3, 0, 0);
    }
    cut.forEach(([u, v], k) => {
      const [u2, v2] = cut[(k + 1) % cut.length]!;
      const length = Math.hypot(u2 - u, v2 - v) || 1;
      // Its walls face into the cut; a bright bevelled lip runs round it.
      const [nu, nv] = [-(v2 - v) / length, (u2 - u) / length];
      const wall: Vec3 = [0, nv, -side * nu];
      mesh.quad(at(u, v, FACE), at(u2, v2, FACE), at(u2, v2, FLOOR), at(u, v, FLOOR), wall, bright, metal);
    });
  }
  const face = [step(FACE, 0.74), step(FACE + 0.012, 0.76), step(FACE + 0.012, 0.785), step(FACE, 0.8), step(FACE, 0.885, darker), step(THICK, 0.905), step(THICK, 0.97), step(THICK - 0.02, 0.99)];
  turn(mesh, face, 96);
  turn(mesh, face.map((each, at) => ({ ...each, x: -each.x, colour: face[Math.min(at + 1, face.length - 1)]!.colour })).reverse(), 96);
  // The edge, milled: each groove two slopes.
  const e = THICK - 0.02;
  for (let at = 0; at < GROOVES * 2; at += 1) {
    const [a, b] = [(at / (GROOVES * 2)) * Math.PI * 2, ((at + 1) / (GROOVES * 2)) * Math.PI * 2];
    const [ra, rb] = at % 2 ? [0.965, 0.99] : [0.99, 0.965];
    const p = (x: number, r: number, angle: number): Vec3 => [x, r * Math.cos(angle), r * Math.sin(angle)];
    const lean = (a + b) / 2 + (at % 2 ? -0.7 : 0.7);
    mesh.quad(p(e, ra, a), p(-e, ra, a), p(-e, rb, b), p(e, rb, b), [0, Math.cos(lean), Math.sin(lean)], paint, metal);
  }
  // Studs round the channel inside the rim, each a low point with four sides.
  for (const side of [1, -1])
    for (let at = 0; at < STUDS; at += 1) {
      const angle = (at / STUDS) * Math.PI * 2;
      const [y, z] = [0.842 * Math.cos(angle), 0.842 * Math.sin(angle)];
      const size = 0.021;
      const top: Vec3 = [side * (FACE + 0.02), y, z];
      const corner = (k: number): Vec3 => [side * FACE, y + size * Math.cos(angle + (k * Math.PI) / 2), z + size * Math.sin(angle + (k * Math.PI) / 2)];
      for (let k = 0; k < 4; k += 1) {
        const mid = angle + ((k + 0.5) * Math.PI) / 2;
        const facing: Vec3 = [side * 0.72, Math.cos(mid) * 0.694, Math.sin(mid) * 0.694];
        const [from, to] = side > 0 ? [corner(k), corner(k + 1)] : [corner(k + 1), corner(k)];
        for (const place of [from, to, top]) mesh.corner(place, facing, paint, metal, 0);
      }
    }
  return mesh.build();
}

/** What a view of it has to take in. */
export const medalCorners = (): Vec3[] => [[0, 1.02, 0], [0, -1.02, 0], [0, 0, 1.02], [0, 0, -1.02], [0, -1.14, 0]];
