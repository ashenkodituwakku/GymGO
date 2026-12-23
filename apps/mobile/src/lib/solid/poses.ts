/**
 * How the athlete stands on the muscle map (app/muscles.tsx): at ease, and a
 * pose for each muscle that shows it best, with the side to look from.
 *
 * No React Native here, so it is unit-tested in Node.
 */

import type { Muscle } from '../workout';
import { LIMB, REST, WIDE } from './athlete';
import { normalise, type Vec3 } from './matrix';
import { between, type Stance } from './skeleton';

const ANKLE = REST.ankle[1];
const LEG = LIMB.thigh + LIMB.shin - 0.004;

interface Side {
  /** Its hand from its shoulder, with + away from the body, and which way that elbow points. */
  hand: Vec3;
  elbow: Vec3;
  /** Its foot: out from the middle, up off the floor, forward; and how far the toes point down. */
  foot: Vec3;
  tip?: number;
  /** Off the floor, so it doesn't hold the hips up. */
  free?: boolean;
}

export interface Pose {
  stance: Stance;
  /** Where to look from, round from its front, and how high to look. */
  yaw: number;
  at: number;
  /** How near: 1 is the whole of it. */
  near?: number;
}

const EASE: Side = { hand: [0.1, -0.572, 0.05], elbow: [0.45, 0, -1], foot: [0.125, 0, 0] };

/** A stance from its two sides; the hips are as high as the feet on the floor allow. */
function build({ left = EASE, right = left, up = [0, 1, 0], shrug = 0 }: { left?: Side; right?: Side; up?: Vec3; shrug?: number }): Stance {
  const sides = [left, right] as const;
  const sign = (at: number) => (at === 0 ? 1 : -1);
  const high = Math.min(
    ...sides.filter((side) => !side.free).map(({ foot }) => ANKLE + foot[1] + Math.sqrt(Math.max(0.01, LEG ** 2 - (foot[0] - WIDE.hip) ** 2 - foot[2] ** 2))),
  );
  const hip: Vec3 = [0, high, 0];
  const lean = normalise(up);
  const chest: Vec3 = [hip[0] + lean[0] * LIMB.shoulder, hip[1] + lean[1] * LIMB.shoulder + shrug, hip[2] + lean[2] * LIMB.shoulder];
  const two = <T>(make: (side: Side, at: number) => T) => [make(left, 0), make(right, 1)] as [T, T];
  return {
    hip,
    up: lean,
    front: [0, 0, 1],
    shoulders: [0, shrug, 0],
    head: [hip[0] + lean[0] * 0.75, hip[1] + lean[1] * 0.75, hip[2] + lean[2] * 0.6],
    hands: two((side, at): Vec3 => [chest[0] + sign(at) * (WIDE.shoulder + side.hand[0]), chest[1] + side.hand[1], chest[2] + side.hand[2]]),
    elbows: two((side, at): Vec3 => [sign(at) * side.elbow[0], side.elbow[1], side.elbow[2]]),
    feet: two((side, at): Vec3 => [sign(at) * side.foot[0], ANKLE + side.foot[1], side.foot[2]]),
    knees: two((side, at): Vec3 => [sign(at) * (0.1 + Math.max(0, side.foot[0] - 0.13) * 1.6), 0, 1]),
    toes: two((side, at): Vec3 => {
      const out = 0.24 + Math.max(0, side.foot[0] - 0.13) * 1.4;
      return [sign(at) * Math.sin(out), -(side.tip ?? 0), Math.cos(out)];
    }),
  };
}

const FLEXED: Side = { ...EASE, hand: [0.2, 0.3, 0.05], elbow: [1, -0.25, 0] };
const BEHIND_HEAD: Side = { ...EASE, hand: [-0.075, 0.24, -0.075], elbow: [1, 0.35, 0.25] };
const ON_HIPS: Side = { ...EASE, hand: [0.015, -0.33, 0.045], elbow: [1, 0, -0.15] };

export const AT_EASE: Pose = { stance: build({}), yaw: 0.38, at: 0.93 };

export const POSES: Record<Muscle, Pose> = {
  chest: { stance: build({ left: { ...EASE, hand: [-0.13, -0.3, 0.29], elbow: [1, -0.05, 0.1] } }), yaw: 0.3, at: 1.2 },
  deltoids: { stance: build({ left: { ...EASE, hand: [0.53, -0.09, 0.1], elbow: [0.1, 0.1, -1] } }), yaw: 0.45, at: 1.2, near: 0.92 },
  biceps: { stance: build({ left: FLEXED }), yaw: 0.2, at: 1.25, near: 0.82 },
  forearm: { stance: build({ left: { ...EASE, hand: [0.12, -0.16, 0.38], elbow: [0.35, -1, -0.3] } }), yaw: 0.6, at: 1.15 },
  triceps: { stance: build({ left: { ...EASE, hand: [0.17, -0.5, -0.24], elbow: [0.2, 0, -1] } }), yaw: 2.45, at: 1.15 },
  abs: { stance: build({ left: BEHIND_HEAD, right: { ...BEHIND_HEAD, foot: [0.12, 0, 0.16] } }), yaw: 0.12, at: 1.1 },
  obliques: { stance: build({ left: BEHIND_HEAD, up: [-0.2, 1, 0] }), yaw: 0.75, at: 1.1, near: 0.8 },
  'upper-back': { stance: build({ left: ON_HIPS }), yaw: Math.PI + 0.22, at: 1.2 },
  trapezius: { stance: build({ shrug: 0.05 }), yaw: Math.PI + 0.3, at: 1.25 },
  'lower-back': { stance: build({ left: ON_HIPS, up: [0, 0.94, 0.3] }), yaw: Math.PI - 0.6, at: 1.05 },
  gluteal: { stance: build({ right: { ...EASE, foot: [0.13, 0.1, -0.42], tip: 0.75, free: true } }), yaw: Math.PI + 0.6, at: 0.85, near: 0.82 },
  quadriceps: { stance: build({ left: { ...EASE, foot: [0.13, 0, 0.42] }, right: { ...EASE, foot: [0.12, 0, -0.12] } }), yaw: 0.6, at: 0.72, near: 0.8 },
  hamstring: { stance: build({ right: { ...EASE, foot: [0.115, 0.36, -0.36], tip: 1.6, free: true } }), yaw: Math.PI + 0.75, at: 0.72, near: 0.8 },
  adductors: { stance: build({ left: { ...EASE, foot: [0.38, 0, 0] } }), yaw: 0.1, at: 0.72, near: 0.84 },
  calves: { stance: build({ left: { ...EASE, foot: [0.115, 0.085, 0], tip: 0.95 } }), yaw: Math.PI + 0.45, at: 0.6 },
};

/** Part of the way from one stance to another. */
export function blend(a: Stance, b: Stance, t: number): Stance {
  const two = (p: readonly [Vec3, Vec3], q: readonly [Vec3, Vec3]) => [between(p[0], q[0], t), between(p[1], q[1], t)] as [Vec3, Vec3];
  return {
    hip: between(a.hip, b.hip, t),
    up: normalise(between(a.up, b.up, t)),
    front: a.front,
    shoulders: between(a.shoulders ?? [0, 0, 0], b.shoulders ?? [0, 0, 0], t),
    head: between(a.head, b.head, t),
    hands: two(a.hands, b.hands),
    elbows: two(a.elbows, b.elbows),
    feet: two(a.feet, b.feet),
    knees: two(a.knees, b.knees),
    toes: two(a.toes, b.toes),
  };
}
