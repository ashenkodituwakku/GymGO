/**
 * The kit the solid athlete trains with (lib/solid/moves.ts says where each
 * piece goes): rounded pads, rods, a bar, plates, dumbbells and wheels, all
 * in quiet greys so the only colour in the picture is the muscles at work.
 *
 * No React Native here, so it is unit-tested in Node.
 */

import { barMesh } from './barbell';
import type { Vec3 } from './matrix';
import { linear, MeshBuilder, turn, type TurnStep } from './mesh';
import type { Finish, Kind, Piece } from './moves';

type Look = Record<Finish | 'iron' | 'rim' | 'chrome', { colour: Vec3; metal: number }>;
const look = (pad: string, dark: string, steel: string, iron: string, rim: string): Look => ({
  pad: { colour: linear(pad), metal: 0 },
  dark: { colour: linear(dark), metal: 0.05 },
  post: { colour: linear(dark), metal: 0.15 },
  steel: { colour: linear(steel), metal: 0.9 },
  cord: { colour: linear(dark), metal: 0 },
  iron: { colour: linear(iron), metal: 0.08 },
  rim: { colour: linear(rim), metal: 0.25 },
  chrome: { colour: linear('#C9CDD6'), metal: 1 },
});
export const KIT_LOOK = {
  light: look('#8E90A6', '#4A4B5E', '#B9BDC9', '#34354A', '#62637C'),
  dark: look('#3C3D54', '#2B2C3E', '#9A9EB2', '#2A2B3E', '#55567A'),
};

/** A block with every edge rounded by `r`. */
function rounded(mesh: MeshBuilder, size: Vec3, r: number, colour: Vec3, metal: number): void {
  const half = size.map((s) => s / 2);
  const cut = Math.min(r, ...half.map((h) => h * 0.98));
  const turns = 4;
  // Along each edge of a face: round one corner, across the flat, round the other.
  const line = Array.from({ length: (turns + 1) * 2 }, (_, k) => {
    const far = k > turns;
    const a = ((far ? k - turns - 1 : k - turns) / turns) * (Math.PI / 4);
    return { sign: far ? 1 : -1, lean: Math.tan(a) };
  });
  for (let axis = 0; axis < 3; axis += 1)
    for (const out of [1, -1]) {
      const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
      const spot = (i: number, j: number): { p: Vec3; n: Vec3 } => {
        const n = [0, 0, 0];
        n[axis] = out;
        n[u] = line[i]!.lean;
        n[v] = line[j]!.lean;
        const length = Math.hypot(...n);
        const p = [0, 0, 0];
        for (let k = 0; k < 3; k += 1) n[k]! /= length;
        p[axis] = out * (half[axis]! - cut) + n[axis]! * cut;
        p[u] = line[i]!.sign * (half[u]! - cut) + n[u]! * cut;
        p[v] = line[j]!.sign * (half[v]! - cut) + n[v]! * cut;
        return { p: p as unknown as Vec3, n: n as unknown as Vec3 };
      };
      for (let i = 1; i < line.length; i += 1)
        for (let j = 1; j < line.length; j += 1) {
          const four = [spot(i - 1, j - 1), spot(i, j - 1), spot(i, j), spot(i - 1, j)];
          if (out < 0) four.reverse();
          const [a, b, c, d] = four as [ReturnType<typeof spot>, ReturnType<typeof spot>, ReturnType<typeof spot>, ReturnType<typeof spot>];
          mesh.quad(a.p, b.p, c.p, d.p, [a.n, b.n, c.n, d.n], colour, metal);
        }
    }
}

const step = (x: number, r: number, { colour, metal }: Look['iron'], by = 1): TurnStep => ({ x, r, colour: [colour[0] * by, colour[1] * by, colour[2] * by], metal });
const both = (half: TurnStep[]): TurnStep[] => {
  const back = half.map((s, at) => ({ ...(half[Math.min(at + 1, half.length - 1)] ?? s), x: -s.x, r: s.r })).reverse();
  return [...half, ...back];
};

function shape(kind: Kind, size: Vec3 | undefined, of: Look): Float32Array {
  const mesh = new MeshBuilder();
  if (size) {
    const { colour, metal } = of[kind as Finish];
    rounded(mesh, size, kind === 'pad' ? 0.028 : 0.012, colour, metal);
    return mesh.build();
  }
  if (kind === 'bar') return barMesh();
  if (kind === 'plate' || kind === 'plateSmall') {
    const R = kind === 'plate' ? 0.215 : 0.165;
    const T = 0.031;
    turn(mesh, both([step(T * 0.9, 0.026, of.chrome), step(T * 0.9, 0.044, of.chrome), step(T * 0.45, 0.05, of.chrome), step(T * 0.45, R * 0.76, of.iron, 0.8), step(T, R * 0.83, of.iron), step(T, R - 0.007, of.rim), step(T - 0.007, R, of.rim)]), 64);
  } else if (kind === 'bell') {
    // Turned heads with a cut-back edge, on a steel handle.
    turn(mesh, both([step(0.142, 0, of.iron), step(0.142, 0.036, of.rim), step(0.14, 0.05, of.iron), step(0.128, 0.0615, of.rim), step(0.082, 0.0615, of.iron), step(0.07, 0.05, of.iron), step(0.066, 0.017, of.iron, 0.8), step(0.066, 0.0145, of.chrome)]), 40);
  } else if (kind === 'wheel') {
    turn(mesh, both([step(0.02, 0, of.iron), step(0.02, 0.03, of.chrome), step(0.012, 0.034, of.iron), step(0.012, 0.15, of.iron, 0.9), step(0.026, 0.16, of.rim), step(0.026, 0.194, of.rim), step(0.02, 0.2, of.rim)]), 56);
  } else {
    // A rod one long and one thick, its ends closed.
    const paint = of[kind as Finish];
    turn(mesh, [step(0.5, 0, paint), step(0.5, 0.86, paint), step(0.4985, 1, paint), step(-0.4985, 1, paint), step(-0.5, 0.86, paint), step(-0.5, 0, paint)], kind === 'cord' ? 8 : 24);
  }
  return mesh.build();
}

const made = new Map<string, Float32Array>();
/** A piece's shape, made once for each size and finish. */
export function pieceMesh({ kind, size }: Piece, dark: boolean): Float32Array {
  const key = `${kind} ${dark} ${size?.map((n) => n.toFixed(3)).join(' ') ?? ''}`;
  let mesh = made.get(key);
  if (!mesh) made.set(key, (mesh = shape(kind, size, KIT_LOOK[dark ? 'dark' : 'light'])));
  return mesh;
}
