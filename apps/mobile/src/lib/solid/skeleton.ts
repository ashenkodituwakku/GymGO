/**
 * The solid athlete's bones (lib/solid/athlete.ts), put into a pose: where
 * its hips, trunk and head are and which way they face, and where each hand
 * and foot goes. Elbows and knees are worked out from those, as they are in
 * a real arm or leg, bending the way they're pointed.
 *
 * Each bone comes out as a turn and a shift (a dual quaternion) from where it
 * is at rest, which is what the graphics chip blends (athleteView.ts).
 *
 * No React Native here, so it is unit-tested in Node.
 */

import { BONES, LIMB, REST, WIDE, type Bone } from './athlete';
import { cross, dot, normalise, sub, type Vec3 } from './matrix';

export const plus = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const between = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const size = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
/** What's left of `a` once its share along `axis` is taken out. */
const across = (a: Vec3, axis: Vec3): Vec3 => plus(a, axis, -dot(a, axis));
/** `v` turned round `axis` by `angle`. */
export function turned(v: Vec3, axis: Vec3, angle: number): Vec3 {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const w = cross(axis, v);
  const k = dot(axis, v) * (1 - c);
  return [v[0] * c + w[0] * s + axis[0] * k, v[1] * c + w[1] * s + axis[1] * k, v[2] * c + w[2] * s + axis[2] * k];
}

/** Three directions at right angles: across, along the bone, and its front. */
type Frame = readonly [Vec3, Vec3, Vec3];
/** A frame along `axis`, its front as near `front` as it can be. */
export function frame(axis: Vec3, front: Vec3): Frame {
  const y = normalise(axis);
  let z = across(front, y);
  if (size(z) < 1e-4) z = across(Math.abs(y[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1], y);
  z = normalise(z);
  return [cross(y, z), y, z];
}

/** The turn from one frame to another, as a quaternion (x, y, z, w). */
function turnBetween(from: Frame, to: Frame): [number, number, number, number] {
  // The matrix `to` × `from` turned over: row r, column c.
  const m = (r: number, c: number) => to[0][r]! * from[0][c]! + to[1][r]! * from[1][c]! + to[2][r]! * from[2][c]!;
  const [a, b, c] = [m(0, 0), m(1, 1), m(2, 2)];
  const trace = a + b + c;
  if (trace > 0) {
    const s = Math.sqrt(trace + 1) * 2;
    return [(m(2, 1) - m(1, 2)) / s, (m(0, 2) - m(2, 0)) / s, (m(1, 0) - m(0, 1)) / s, s / 4];
  }
  if (a > b && a > c) {
    const s = Math.sqrt(1 + a - b - c) * 2;
    return [s / 4, (m(0, 1) + m(1, 0)) / s, (m(0, 2) + m(2, 0)) / s, (m(2, 1) - m(1, 2)) / s];
  }
  if (b > c) {
    const s = Math.sqrt(1 + b - a - c) * 2;
    return [(m(0, 1) + m(1, 0)) / s, s / 4, (m(1, 2) + m(2, 1)) / s, (m(0, 2) - m(2, 0)) / s];
  }
  const s = Math.sqrt(1 + c - a - b) * 2;
  return [(m(0, 2) + m(2, 0)) / s, (m(1, 2) + m(2, 1)) / s, s / 4, (m(1, 0) - m(0, 1)) / s];
}

const spun = (q: readonly number[], v: Vec3): Vec3 => {
  const r: Vec3 = [q[0]!, q[1]!, q[2]!];
  const w = cross(r, plus(cross(r, v), v, q[3]!));
  return plus(v, w, 2);
};

/** A bone's move: its turn, and what to add after it. */
interface Moved {
  q: [number, number, number, number];
  t: Vec3;
}
const move = (from: Vec3, was: Frame, to: Vec3, now: Frame): Moved => {
  const q = turnBetween(was, now);
  return { q, t: sub(to, spun(q, from)) };
};
export const carriedBy = ({ q, t }: Moved, p: Vec3): Vec3 => plus(spun(q, p), t);

export interface Stance {
  hip: Vec3;
  /** Hip to neck, and which way its front faces. */
  up: Vec3;
  front: Vec3;
  /** The hips' own, when they aren't in line with the chest (a curled or arched back). */
  hipUp?: Vec3;
  /** How far the shoulders are from where the chest would put them (a shrug, a reach). */
  shoulders?: Vec3;
  head: Vec3;
  headFront?: Vec3;
  /** Its left then its right: where each hand is, and which way that elbow points. */
  hands: readonly [Vec3, Vec3];
  elbows: readonly [Vec3, Vec3];
  /** How far each wrist is curled in towards its forearm, in radians. */
  wrist?: number;
  /** Where each ankle is, which way that knee points, which way the toes point and which way the foot's top faces. */
  feet: readonly [Vec3, Vec3];
  knees: readonly [Vec3, Vec3];
  toes: readonly [Vec3, Vec3];
}

export interface Bones {
  turn: Float32Array<ArrayBuffer>;
  shift: Float32Array<ArrayBuffer>;
  /** Where the middle of each closed hand is, what it's pointing along, and across its grip. */
  grips: readonly [Vec3, Vec3];
  fores: readonly [Vec3, Vec3];
  elbows: readonly [Vec3, Vec3];
  knees: readonly [Vec3, Vec3];
  ankles: readonly [Vec3, Vec3];
  shoulders: readonly [Vec3, Vec3];
  /** The ends of its shoes, and which way they point. */
  toes: readonly [Vec3, Vec3];
  toeWays: readonly [Vec3, Vec3];
  hip: Vec3;
  chest: Vec3;
  head: Vec3;
  /** How far each elbow is bent, 0 straight to 1 right up: how much that biceps bunches. */
  bends: readonly [number, number];
}

const mirrored = (v: Vec3, side: number): Vec3 => [v[0] * side, v[1], v[2]];
const X: Vec3 = [1, 0, 0];
const TRUNK: Frame = [X, [0, 1, 0], [0, 0, 1]];

/** Two bones from `from` towards `to`, the joint between them pointing to `out`. */
function bend(from: Vec3, to: Vec3, first: number, second: number, out: Vec3): { joint: Vec3; end: Vec3; pole: Vec3 } {
  const way = sub(to, from);
  const far = size(way);
  const d = Math.min(first + second - 0.002, Math.max(Math.abs(first - second) + 0.02, far));
  const axis = far > 1e-5 ? normalise(way) : ([0, -1, 0] as Vec3);
  let pole = across(out, axis);
  if (size(pole) < 1e-4) pole = across([0, 0, -1], axis);
  pole = normalise(pole);
  const along = (first * first - second * second + d * d) / (2 * d);
  const off = Math.sqrt(Math.max(0, first * first - along * along));
  return { joint: plus(plus(from, axis, along), pole, off), end: plus(from, axis, d), pole };
}

/** The bones of a stance. */
export function stand(s: Stance): Bones {
  const moved = {} as Record<Bone, Moved>;
  const chest = frame(s.up, s.front);
  const hips = s.hipUp ? frame(s.hipUp, s.front) : chest;
  moved.pelvis = move(REST.hip, TRUNK, s.hip, hips);
  // The chest turns about the small of the back.
  const small: Vec3 = plus(REST.hip, [0, 1, 0], 0.13);
  moved.chest = s.hipUp ? move(small, TRUNK, carriedBy(moved.pelvis, small), chest) : moved.pelvis;
  const neck = carriedBy(moved.chest, REST.neck);
  moved.head = move(REST.neck, TRUNK, neck, frame(sub(s.head, neck), s.headFront ?? s.front));

  const grips: Vec3[] = [];
  const fores: Vec3[] = [];
  const elbows: Vec3[] = [];
  const knees: Vec3[] = [];
  const ankles: Vec3[] = [];
  const shoulders: Vec3[] = [];
  const toes: Vec3[] = [];
  const toeWays: Vec3[] = [];
  const bends: number[] = [];
  for (const at of [0, 1] as const) {
    const side = at === 0 ? 1 : -1;
    const L = at === 0;
    const name = (part: 'upper' | 'fore' | 'hand' | 'thigh' | 'shin' | 'foot') => `${part}${L ? 'L' : 'R'}` as Bone;
    // The arm. At rest the crook of the elbow faces forward, so its point is behind.
    const arm = mirrored(REST.arm, side);
    const atRest = frame(arm, [0, 0, 1]);
    const S = plus(carriedBy(moved.chest, mirrored(REST.shoulder, side)), s.shoulders ?? [0, 0, 0]);
    const reach = bend(S, s.hands[at], LIMB.upper, LIMB.fore, s.elbows[at]);
    const upper = normalise(sub(reach.joint, S));
    const fore = normalise(sub(reach.end, reach.joint));
    // Its crook faces away from where the elbow points, the forearm's the same way round the hinge.
    const upperFrame = frame(upper, plus([0, 0, 0], reach.pole, -1));
    const hinge = upperFrame[0];
    const foreFrame = frame(fore, cross(hinge, fore));
    moved[name('upper')] = move(mirrored(REST.shoulder, side), atRest, S, upperFrame);
    moved[name('fore')] = move(mirrored(REST.elbow, side), atRest, reach.joint, foreFrame);
    const fist = s.wrist ? turned(fore, hinge, s.wrist) : fore;
    moved[name('hand')] = move(mirrored(REST.hand, side), atRest, reach.end, s.wrist ? frame(fist, cross(hinge, fist)) : foreFrame);
    grips.push(plus(reach.end, fist, 0.034));
    fores.push(fore);
    elbows.push(reach.joint);
    bends.push(Math.min(1, Math.acos(Math.max(-1, Math.min(1, dot(upper, fore)))) / 2.1));
    shoulders.push(S);
    // The leg. The knee points forward at rest.
    const down = frame([0, -1, 0], [0, 0, 1]);
    const J = carriedBy(moved.pelvis, mirrored(REST.hipJoint, side));
    const step = bend(J, s.feet[at], LIMB.thigh, LIMB.shin, s.knees[at]);
    const thigh = normalise(sub(step.joint, J));
    const shin = normalise(sub(step.end, step.joint));
    const thighFrame = frame(thigh, step.pole);
    const shinFrame = frame(shin, cross(thighFrame[0], shin));
    moved[name('thigh')] = move(mirrored(REST.hipJoint, side), down, J, thighFrame);
    moved[name('shin')] = move(mirrored(REST.knee, side), down, step.joint, shinFrame);
    // The foot by where its toes point, its top as near the shin's front as that allows.
    const flat = frame([0, 0, 1], [0, 1, 0]);
    moved[name('foot')] = move(mirrored(REST.ankle, side), flat, step.end, frame(s.toes[at], plus([0, 0, 0], shin, -1)));
    const toeWay = normalise(s.toes[at]);
    toeWays.push(toeWay);
    toes.push(carriedBy(moved[name('foot')], plus(mirrored(REST.ankle, side), [0, -0.045, 0.14])));
    knees.push(step.joint);
    ankles.push(step.end);
  }

  const turn = new Float32Array(BONES.length * 4);
  const shift = new Float32Array(BONES.length * 4);
  BONES.forEach((bone, at) => {
    const { q, t } = moved[bone];
    turn.set(q, at * 4);
    // Half the shift, times the turn.
    const [tx, ty, tz] = t;
    const [x, y, z, w] = q;
    shift.set([0.5 * (tx * w + ty * z - tz * y), 0.5 * (ty * w + tz * x - tx * z), 0.5 * (tz * w + tx * y - ty * x), -0.5 * (tx * x + ty * y + tz * z)], at * 4);
  });
  const two = (list: Vec3[]) => list as unknown as readonly [Vec3, Vec3];
  return { turn, shift, grips: two(grips), fores: two(fores), elbows: two(elbows), knees: two(knees), ankles: two(ankles), shoulders: two(shoulders), toes: two(toes), toeWays: two(toeWays), bends: [bends[0]!, bends[1]!], hip: s.hip, chest: carriedBy(moved.chest, plus(REST.hip, [0, 1, 0], 0.33)), head: carriedBy(moved.head, plus(REST.neck, [0, 1, 0], 0.21)) };
}

export const SHOULDER_WIDE = WIDE.shoulder;
