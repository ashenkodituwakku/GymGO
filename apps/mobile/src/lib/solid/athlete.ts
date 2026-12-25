/**
 * GymGO's athlete, as a solid body: a smooth figure of no one in particular,
 * sculpted here from the shapes of its muscles rather than from a picture or
 * a downloaded model. Each muscle is a rounded form on its bone; blended
 * together they make one skin (a distance field, its surface found on a grid
 * by "surface nets"), and each point of the skin knows which muscle it lies
 * over and which bones carry it, so it can move (lib/solid/skeleton.ts) and
 * light up (components/solid/athleteView.ts).
 *
 * Stood at rest: feet on the ground at y 0, facing +Z, its left at +X, arms a
 * little out from its sides. In metres, 1.8 tall.
 *
 * No React Native here, so it is unit-tested in Node.
 */

import type { Muscle } from '../workout';
import type { Vec3 } from './matrix';

/** One of the exercise drawings' units (lib/exerciseGlyphs.ts BODY), in metres: the same body, limb for limb. */
export const UNIT = 0.0445;
export const LIMB = { torso: 12 * UNIT, neck: 5 * UNIT, shoulder: 10.4 * UNIT, upper: 7 * UNIT, fore: 6.6 * UNIT, thigh: 9.4 * UNIT, shin: 9.2 * UNIT };
/** How far out from the middle its shoulders and hips are. */
export const WIDE = { shoulder: 0.183, hip: 0.098 };
const ANKLE = 0.078;

export const BONES = ['pelvis', 'chest', 'head', 'upperL', 'foreL', 'handL', 'thighL', 'shinL', 'footL', 'upperR', 'foreR', 'handR', 'thighR', 'shinR', 'footR'] as const;
export type Bone = (typeof BONES)[number];
const BONE = Object.fromEntries(BONES.map((name, at) => [name, at])) as Record<Bone, number>;

/** The muscles that can light up, by number; 0 is none. */
export const LIT: readonly Muscle[] = ['chest', 'deltoids', 'biceps', 'triceps', 'forearm', 'abs', 'obliques', 'upper-back', 'trapezius', 'lower-back', 'gluteal', 'quadriceps', 'hamstring', 'calves', 'adductors'];

const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** How far out from its side each arm is held at rest. */
const OUT = 0.5;
const HIP_Y = ANKLE + LIMB.shin + LIMB.thigh;
/** The joints at rest, on its left (+X); its right is the mirror of it. */
export const REST = {
  hip: [0, HIP_Y, 0] as Vec3,
  neck: [0, HIP_Y + LIMB.torso, 0] as Vec3,
  head: [0, HIP_Y + LIMB.torso + LIMB.neck, 0] as Vec3,
  shoulder: [WIDE.shoulder, HIP_Y + LIMB.shoulder, 0] as Vec3,
  arm: [Math.sin(OUT), -Math.cos(OUT), 0] as Vec3,
  elbow: [WIDE.shoulder + Math.sin(OUT) * LIMB.upper, HIP_Y + LIMB.shoulder - Math.cos(OUT) * LIMB.upper, 0] as Vec3,
  hand: [WIDE.shoulder + Math.sin(OUT) * (LIMB.upper + LIMB.fore), HIP_Y + LIMB.shoulder - Math.cos(OUT) * (LIMB.upper + LIMB.fore), 0] as Vec3,
  hipJoint: [WIDE.hip, HIP_Y, 0] as Vec3,
  knee: [WIDE.hip, ANKLE + LIMB.shin, 0] as Vec3,
  ankle: [WIDE.hip, ANKLE, 0] as Vec3,
};

interface Form {
  /** A tapered rod from a to b (round ends), or a stretched ball at a. */
  a: Vec3;
  b?: Vec3;
  r: number;
  r2?: number;
  radii?: Vec3;
  /** The ball's turn: about Z, then X, in radians. */
  roll?: number;
  tip?: number;
  part: 'trunk' | 'arm' | 'leg';
  muscle?: Muscle;
  /** How softly it melts into what's before it. */
  soft?: number;
  /** Cut out of what's before it rather than added: a groove, a hollow. */
  cut?: true;
}

/** Its left side and its middle; what's off the middle is mirrored. */
function forms(): Form[] {
  const { shoulder: S, elbow: E, hand: H, hipJoint: J, knee: K, ankle: A, arm } = REST;
  const y = HIP_Y;
  // Out from the arm's line, away from the body.
  const away: Vec3 = [Math.cos(OUT), Math.sin(OUT), 0];
  const onArm = (t: number, z: number, out = 0): Vec3 => add(add(lerp(S, E, t), away, out), [0, 0, z]);
  const onFore = (t: number, z: number, out = 0): Vec3 => add(add(lerp(E, H, t), away, out), [0, 0, z]);
  const trunk: Form[] = [
    // The ribs, the waist and the hips.
    { a: [0, y + 0.318, -0.008], r: 0, radii: [0.142, 0.172, 0.1], part: 'trunk', soft: 0.03 },
    { a: [0, y + 0.13, 0], r: 0, radii: [0.118, 0.15, 0.082], part: 'trunk', soft: 0.07 },
    { a: [0, y + 0.01, -0.004], r: 0, radii: [0.138, 0.1, 0.092], part: 'trunk', soft: 0.06 },
    // Shoulder girdle, and a collarbone on it.
    { a: [0.03, y + 0.464, -0.012], b: [0.165, y + 0.446, -0.01], r: 0.05, r2: 0.05, part: 'trunk', soft: 0.05 },
    { a: [0.022, y + 0.482, 0.042], b: [0.16, y + 0.497, 0.014], r: 0.0095, r2: 0.0085, part: 'trunk', soft: 0.022 },
    // Chest: the broad fan of it, its upper part, and its corner under the arm.
    { a: [0.074, y + 0.383, 0.056], r: 0, radii: [0.084, 0.058, 0.041], roll: -0.16, tip: 0.24, part: 'trunk', muscle: 'chest', soft: 0.02 },
    { a: [0.088, y + 0.424, 0.045], r: 0, radii: [0.08, 0.042, 0.032], roll: 0.24, tip: 0.3, part: 'trunk', muscle: 'chest', soft: 0.034 },
    { a: [0.116, y + 0.388, 0.043], r: 0, radii: [0.05, 0.046, 0.034], roll: 0.4, part: 'trunk', muscle: 'chest', soft: 0.03 },
    // Back: the wide wing of it down to the waist, and what lies on the shoulder blade.
    { a: [0.098, y + 0.318, -0.036], r: 0, radii: [0.06, 0.13, 0.058], roll: 0.2, part: 'trunk', muscle: 'upper-back', soft: 0.05 },
    { a: [0.064, y + 0.21, -0.052], r: 0, radii: [0.05, 0.12, 0.034], roll: 0.32, part: 'trunk', muscle: 'upper-back', soft: 0.05 },
    { a: [0.09, y + 0.398, -0.064], r: 0, radii: [0.058, 0.056, 0.034], roll: 0.5, part: 'trunk', muscle: 'upper-back', soft: 0.045 },
    { a: [0.112, y + 0.355, -0.056], r: 0, radii: [0.054, 0.034, 0.032], roll: 0.7, part: 'trunk', muscle: 'upper-back', soft: 0.036 },
    { a: [0.016, y + 0.585, -0.018], b: [0.142, y + 0.474, -0.022], r: 0.038, r2: 0.038, part: 'trunk', muscle: 'trapezius', soft: 0.055 },
    { a: [0.036, y + 0.468, -0.056], r: 0, radii: [0.056, 0.1, 0.038], roll: -0.35, part: 'trunk', muscle: 'trapezius', soft: 0.05 },
    { a: [0.02, y + 0.36, -0.07], r: 0, radii: [0.03, 0.11, 0.028], roll: -0.16, part: 'trunk', muscle: 'trapezius', soft: 0.045 },
    { a: [0.033, y + 0.02, -0.066], b: [0.03, y + 0.34, -0.066], r: 0.027, r2: 0.014, part: 'trunk', muscle: 'lower-back', soft: 0.034 },
    // Down the side: what wraps the waist, and the fingers of muscle over the ribs.
    { a: [0.096, y + 0.128, 0.014], r: 0, radii: [0.034, 0.1, 0.06], roll: -0.12, part: 'trunk', muscle: 'obliques', soft: 0.045 },
    { a: [0.106, y + 0.062, 0.016], r: 0, radii: [0.032, 0.04, 0.056], roll: 0.2, part: 'trunk', muscle: 'obliques', soft: 0.036 },
    ...[0, 1, 2].map((n): Form => ({ a: [0.12 - n * 0.007, y + 0.31 - n * 0.043, 0.02 + n * 0.008], b: [0.094 - n * 0.006, y + 0.262 - n * 0.043, 0.058 + n * 0.003], r: 0.0165, r2: 0.0125, part: 'trunk', muscle: 'obliques', soft: 0.034 })),
    // The stomach is one sheet, its rows and its middle line cut into it below.
    { a: [0.031, y + 0.265, 0.069], r: 0, radii: [0.041, 0.046, 0.021], part: 'trunk', muscle: 'abs', soft: 0.022 },
    { a: [0.031, y + 0.19, 0.0705], r: 0, radii: [0.04, 0.05, 0.021], part: 'trunk', muscle: 'abs', soft: 0.02 },
    { a: [0.03, y + 0.115, 0.069], r: 0, radii: [0.038, 0.052, 0.021], part: 'trunk', muscle: 'abs', soft: 0.02 },
    { a: [0.024, y + 0.042, 0.066], r: 0, radii: [0.034, 0.06, 0.02], part: 'trunk', muscle: 'abs', soft: 0.026 },
    { a: [0, y + 0.07, 0.102], b: [0, y + 0.31, 0.106], r: 0.0095, r2: 0.0095, part: 'trunk', soft: 0.028, cut: true },
    ...[0.229, 0.158, 0.09].map((up): Form => ({ a: [0.006, y + up, 0.1005], b: [0.068, y + up + 0.016, 0.0965], r: 0.0066, r2: 0.002, part: 'trunk', soft: 0.03, cut: true })),
    // Between the two halves of the chest, and down the spine.
    { a: [0, y + 0.335, 0.112], b: [0, y + 0.44, 0.092], r: 0.0115, r2: 0.0065, part: 'trunk', soft: 0.034, cut: true },
    { a: [0, y + 0.07, -0.113], b: [0, y + 0.52, -0.125], r: 0.0135, r2: 0.009, part: 'trunk', soft: 0.045, cut: true },
    { a: [0.066, y - 0.03, -0.058], r: 0, radii: [0.079, 0.084, 0.07], roll: 0.14, part: 'trunk', muscle: 'gluteal', soft: 0.036 },
    { a: [0.106, y + 0.012, -0.03], r: 0, radii: [0.044, 0.06, 0.05], part: 'trunk', muscle: 'gluteal', soft: 0.036 },
    // Shorts are cut straight across, front and back: no folds of the body under them.
    { a: [0, y - 0.03, -0.074], r: 0, radii: [0.082, 0.082, 0.05], part: 'trunk', muscle: 'gluteal', soft: 0.05 },
    { a: [0.055, y - 0.03, 0.035], r: 0, radii: [0.088, 0.085, 0.056], part: 'trunk', soft: 0.06 },
    // Neck: the column, the two cords from behind the ears to the breastbone, and the hollow between them.
    { a: [0, y + 0.51, -0.014], b: [0, y + 0.66, -0.004], r: 0.055, r2: 0.0465, part: 'trunk', soft: 0.04 },
    { a: [0.05, y + 0.672, -0.016], b: [0.014, y + 0.494, 0.037], r: 0.0165, r2: 0.0115, part: 'trunk', soft: 0.024 },
    { a: [0, y + 0.498, 0.069], r: 0.0135, part: 'trunk', soft: 0.036, cut: true },
    // Head: the skull, the cheeks and the jaw, then the planes of a face as a shop's figure has them: a brow, a ridge, no one's in particular.
    { a: [0, y + 0.774, -0.01], r: 0, radii: [0.0725, 0.08, 0.0895], part: 'trunk', soft: 0.04 },
    { a: [0, y + 0.695, -0.032], r: 0, radii: [0.042, 0.055, 0.04], part: 'trunk', soft: 0.045 },
    { a: [0, y + 0.755, 0.028], r: 0, radii: [0.0605, 0.077, 0.057], part: 'trunk', soft: 0.04 },
    { a: [0, y + 0.7, 0.032], r: 0, radii: [0.0475, 0.054, 0.051], part: 'trunk', soft: 0.05 },
    { a: [0.044, y + 0.703, 0.004], b: [0.016, y + 0.66, 0.053], r: 0.014, r2: 0.014, part: 'trunk', soft: 0.045 },
    { a: [0, y + 0.657, 0.0615], r: 0, radii: [0.02, 0.015, 0.0145], part: 'trunk', soft: 0.036 },
    { a: [0.03, y + 0.735, 0.113], r: 0, radii: [0.026, 0.032, 0.021], part: 'trunk', soft: 0.045, cut: true },
    { a: [0, y + 0.775, 0.0765], b: [0, y + 0.722, 0.0805], r: 0.0055, r2: 0.0075, part: 'trunk', soft: 0.04 },
  ];
  const arms: Form[] = [
    { a: onArm(0.02, -0.002, -0.004), b: onArm(0.98, 0), r: 0.042, r2: 0.0325, part: 'arm', soft: 0.03 },
    // The shoulder's cap: its side, front and back, drawn down to a point on the arm.
    { a: onArm(0.13, 0, 0.012), r: 0, radii: [0.049, 0.07, 0.053], roll: OUT * 0.8, part: 'arm', muscle: 'deltoids', soft: 0.026 },
    { a: onArm(0.13, 0.026, -0.002), r: 0, radii: [0.04, 0.07, 0.036], roll: OUT * 0.8, part: 'arm', muscle: 'deltoids', soft: 0.018 },
    { a: onArm(0.13, -0.027, 0.002), r: 0, radii: [0.04, 0.068, 0.034], roll: OUT * 0.8, part: 'arm', muscle: 'deltoids', soft: 0.018 },
    { a: onArm(0.3, 0.002, 0.022), b: onArm(0.5, 0.002, 0.024), r: 0.027, r2: 0.012, part: 'arm', muscle: 'deltoids', soft: 0.02 },
    { a: onArm(0.58, 0.021, -0.004), r: 0, radii: [0.033, 0.083, 0.033], roll: OUT, part: 'arm', muscle: 'biceps', soft: 0.018 },
    { a: onArm(0.74, 0.02, 0.003), b: onArm(1.02, 0.013, 0.002), r: 0.0235, r2: 0.0115, part: 'arm', muscle: 'biceps', soft: 0.026 },
    { a: onArm(0.45, -0.024, -0.008), r: 0, radii: [0.033, 0.09, 0.033], roll: OUT, part: 'arm', muscle: 'triceps', soft: 0.02 },
    { a: onArm(0.5, -0.02, 0.018), r: 0, radii: [0.0255, 0.075, 0.029], roll: OUT, part: 'arm', muscle: 'triceps', soft: 0.018 },
    { a: onArm(0.7, -0.022, 0.002), b: onArm(1.0, -0.018, 0.002), r: 0.0235, r2: 0.0135, part: 'arm', muscle: 'triceps', soft: 0.026 },
    // The elbow: narrower than what's either side of it, with its point behind.
    { a: onArm(1.0, 0.002, 0), r: 0, radii: [0.0335, 0.036, 0.031], roll: OUT, part: 'arm', soft: 0.034 },
    { a: onArm(1.0, -0.024, 0.002), r: 0.0125, part: 'arm', soft: 0.022 },
    { a: onFore(0.02, 0), b: onFore(1.0, 0), r: 0.031, r2: 0.0205, part: 'arm', muscle: 'forearm', soft: 0.03 },
    { a: onFore(0.2, 0.012, 0.013), r: 0, radii: [0.0285, 0.085, 0.031], roll: OUT + 0.06, part: 'arm', muscle: 'forearm', soft: 0.026 },
    { a: onFore(0.25, -0.002, -0.011), r: 0, radii: [0.0285, 0.088, 0.034], roll: OUT - 0.05, part: 'arm', muscle: 'forearm', soft: 0.024 },
    { a: onFore(0.32, -0.017, 0.006), r: 0, radii: [0.022, 0.1, 0.021], roll: OUT, part: 'arm', muscle: 'forearm', soft: 0.022 },
    { a: onFore(0.93, 0), r: 0, radii: [0.0205, 0.034, 0.0265], roll: OUT, part: 'arm', soft: 0.022 },
    // A closed hand: its back, four fingers curled under, and the thumb across them.
    { a: onFore(1.05, 0.001, 0.005), r: 0, radii: [0.0195, 0.042, 0.039], roll: OUT, part: 'arm', soft: 0.02 },
    ...[0.032, 0.0115, -0.009, -0.0285].flatMap((z, n): Form[] => {
      const long = [0.96, 1.02, 1, 0.94][n]!;
      const thick = [0.0112, 0.0114, 0.011, 0.0098][n]!;
      return [
        { a: onFore(1.13, z, 0.0135), b: onFore(1.13 + 0.085 * long, z, 0.0015), r: thick, part: 'arm', soft: 0.0075 },
        { a: onFore(1.13 + 0.085 * long, z, 0.0015), b: onFore(1.13 + 0.052 * long, z, -0.0205), r: thick, r2: thick * 0.97, part: 'arm', soft: 0.0075 },
        { a: onFore(1.13 + 0.052 * long, z, -0.0205), b: onFore(1.09, z, -0.0165), r: thick * 0.97, r2: thick * 0.92, part: 'arm', soft: 0.0075 },
      ];
    }),
    { a: onFore(1.0, 0.028, -0.004), b: onFore(1.09, 0.046, -0.012), r: 0.0155, r2: 0.0118, part: 'arm', soft: 0.014 },
    { a: onFore(1.09, 0.046, -0.012), b: onFore(1.175, 0.028, -0.031), r: 0.0118, r2: 0.0105, part: 'arm', soft: 0.009 },
  ];
  const legs: Form[] = [
    { a: add(J, [0.002, -0.02, 0]), b: add(K, [0, 0.03, -0.002]), r: 0.074, r2: 0.04, part: 'leg', soft: 0.05 },
    // The front of the thigh: its middle, its outer sweep, and the teardrop over the knee.
    { a: add(J, [0.012, -0.16, 0.036]), r: 0, radii: [0.046, 0.165, 0.042], roll: -0.05, part: 'leg', muscle: 'quadriceps', soft: 0.03 },
    { a: add(J, [0.044, -0.19, 0.012]), r: 0, radii: [0.041, 0.155, 0.05], roll: -0.09, part: 'leg', muscle: 'quadriceps', soft: 0.026 },
    { a: add(K, [-0.026, 0.084, 0.02]), r: 0, radii: [0.0285, 0.062, 0.031], roll: 0.24, part: 'leg', muscle: 'quadriceps', soft: 0.022 },
    { a: add(K, [0.027, 0.105, 0.017]), r: 0, radii: [0.024, 0.07, 0.03], roll: -0.12, part: 'leg', muscle: 'quadriceps', soft: 0.024 },
    // Behind it, two long muscles that part above the knee, and inside it.
    { a: add(J, [0.024, -0.2, -0.036]), r: 0, radii: [0.037, 0.158, 0.039], roll: 0.03, part: 'leg', muscle: 'hamstring', soft: 0.028 },
    { a: add(J, [-0.02, -0.21, -0.036]), r: 0, radii: [0.035, 0.158, 0.037], roll: -0.03, part: 'leg', muscle: 'hamstring', soft: 0.022 },
    { a: add(K, [0.026, 0.05, -0.024]), b: add(K, [0.029, -0.02, -0.016]), r: 0.014, r2: 0.0095, part: 'leg', muscle: 'hamstring', soft: 0.024 },
    { a: add(K, [-0.024, 0.05, -0.026]), b: add(K, [-0.026, -0.03, -0.012]), r: 0.014, r2: 0.0095, part: 'leg', muscle: 'hamstring', soft: 0.024 },
    { a: add(J, [-0.04, -0.105, -0.008]), r: 0, radii: [0.036, 0.118, 0.046], roll: 0.12, part: 'leg', muscle: 'adductors', soft: 0.034 },
    // The knee: flat at its sides, its cap set into the front, the hollow behind.
    { a: add(K, [0, 0, 0]), r: 0, radii: [0.043, 0.05, 0.04], part: 'leg', soft: 0.034 },
    { a: add(K, [0, 0.008, 0.034]), r: 0, radii: [0.0225, 0.0275, 0.0145], part: 'leg', soft: 0.02 },
    { a: add(K, [0, -0.042, 0.03]), r: 0, radii: [0.0125, 0.024, 0.011], part: 'leg', soft: 0.02 },
    { a: add(K, [0, 0.0, -0.053]), r: 0, radii: [0.018, 0.036, 0.013], part: 'leg', soft: 0.022, cut: true },
    // Below it: the shin, the long muscle beside it, and the calf's two heads over the heel's cord.
    { a: add(K, [0, -0.04, 0.004]), b: add(A, [0, 0.03, -0.002]), r: 0.0385, r2: 0.0255, part: 'leg', soft: 0.034 },
    { a: add(K, [0.015, -0.13, 0.014]), r: 0, radii: [0.0245, 0.11, 0.0255], roll: -0.05, part: 'leg', soft: 0.026 },
    { a: add(K, [-0.0195, -0.122, -0.025]), r: 0, radii: [0.0335, 0.094, 0.036], roll: -0.05, part: 'leg', muscle: 'calves', soft: 0.02 },
    { a: add(K, [0.0205, -0.108, -0.024]), r: 0, radii: [0.032, 0.084, 0.034], roll: 0.05, part: 'leg', muscle: 'calves', soft: 0.018 },
    { a: add(K, [0, -0.205, -0.016]), r: 0, radii: [0.0365, 0.085, 0.0275], part: 'leg', muscle: 'calves', soft: 0.03 },
    { a: add(A, [0, 0.12, -0.021]), b: add(A, [0, 0, -0.033]), r: 0.0125, r2: 0.0115, part: 'leg', soft: 0.024 },
    { a: add(A, [0.0235, 0.016, -0.002]), r: 0.0125, part: 'leg', soft: 0.018 },
    { a: add(A, [-0.0235, 0.022, 0.001]), r: 0.0125, part: 'leg', soft: 0.018 },
    // A trainer: the heel, the waist of the shoe, the toe, its tongue, and a thick sole under all of it.
    { a: add(A, [0, -0.022, -0.028]), r: 0, radii: [0.036, 0.04, 0.04], part: 'leg', soft: 0.014 },
    { a: add(A, [0.001, -0.018, 0.0]), b: add(A, [0.004, -0.038, 0.09]), r: 0.036, r2: 0.0305, part: 'leg', soft: 0.02 },
    { a: add(A, [0.005, -0.043, 0.118]), r: 0, radii: [0.0425, 0.027, 0.052], part: 'leg', soft: 0.02 },
    { a: add(A, [0.001, 0.012, 0.026]), b: add(A, [0.003, -0.012, 0.066]), r: 0.0165, r2: 0.016, part: 'leg', soft: 0.02 },
    { a: add(A, [0, -0.064, -0.034]), b: add(A, [0.005, -0.064, 0.122]), r: 0.0135, r2: 0.0135, part: 'leg', soft: 0.03 },
    { a: add(A, [0.003, -0.063, 0.045]), r: 0, radii: [0.047, 0.0155, 0.128], part: 'leg', soft: 0.012 },
  ];
  return [...trunk, ...arms, ...legs];
}

/** A form ready to measure from: its turn worked out, and a box round it nothing outside of which need ask. */
interface Ready extends Form {
  /** 0 the middle, 1 its left, -1 its right. */
  side: 0 | 1 | -1;
  lit: number;
  turn: number[] | null;
  mid: Vec3;
  far: number;
}

function ready(): Ready[] {
  const out: Ready[] = [];
  for (const form of forms()) {
    const off = Math.abs(form.a[0]) > 1e-6 || Math.abs(form.b?.[0] ?? 0) > 1e-6;
    for (const side of off ? ([1, -1] as const) : ([0] as const)) {
      const flip = side === -1 ? -1 : 1;
      const m = (p: Vec3): Vec3 => [p[0] * flip, p[1], p[2]];
      const a = m(form.a);
      const b = form.b && m(form.b);
      const roll = (form.roll ?? 0) * flip;
      const tip = form.tip ?? 0;
      const [cz, sz, cx, sx] = [Math.cos(roll), Math.sin(roll), Math.cos(tip), Math.sin(tip)];
      out.push({
        ...form,
        a,
        b,
        side,
        lit: form.muscle ? LIT.indexOf(form.muscle) + 1 : 0,
        // Into the ball's own axes: back about Z, then back about X.
        turn: form.radii && (roll || tip) ? [cz, sz, 0, -sz * cx, cz * cx, sx, sz * sx, -cz * sx, cx] : null,
        mid: b ? lerp(a, b, 0.5) : a,
        far: b ? Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2 + Math.max(form.r, form.r2 ?? form.r) : form.radii ? Math.max(...form.radii) : form.r,
      });
    }
  }
  return out;
}

/** How far a point is from a form's skin: below 0 inside it. */
function distance(f: Ready, x: number, y: number, z: number): number {
  let [dx, dy, dz] = [x - f.a[0], y - f.a[1], z - f.a[2]];
  if (f.radii) {
    if (f.turn) {
      const t = f.turn;
      [dx, dy, dz] = [t[0]! * dx + t[1]! * dy + t[2]! * dz, t[3]! * dx + t[4]! * dy + t[5]! * dz, t[6]! * dx + t[7]! * dy + t[8]! * dz];
    }
    const [rx, ry, rz] = f.radii;
    const k0 = Math.hypot(dx / rx, dy / ry, dz / rz);
    const k1 = Math.hypot(dx / (rx * rx), dy / (ry * ry), dz / (rz * rz));
    return k1 < 1e-9 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
  }
  if (!f.b) return Math.hypot(dx, dy, dz) - f.r;
  const [bx, by, bz] = [f.b[0] - f.a[0], f.b[1] - f.a[1], f.b[2] - f.a[2]];
  const t = Math.min(1, Math.max(0, (dx * bx + dy * by + dz * bz) / (bx * bx + by * by + bz * bz)));
  return Math.hypot(dx - bx * t, dy - by * t, dz - bz * t) - (f.r + ((f.r2 ?? f.r) - f.r) * t);
}

/** Two distances melted together over `k`. */
const melt = (a: number, b: number, k: number): number => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

export interface Body {
  /** Per point: place 3, facing 3, muscle 1 (its number in LIT, plus 1; 0 is none), how much of it 1, bones 3, weights 3, a second muscle 1, how much of that 1, and how open it is to the light 1 (0 deep in a crease). */
  points: Float32Array;
  index: Uint32Array;
}
export const BODY_STRIDE = 17;

/** The body's skin, on a grid this fine (in metres). */
export function sculpt(cell = 0.009): Body {
  const all = ready();
  const groups = {
    trunk: all.filter((f) => f.part === 'trunk'),
    // An arm melts only into its own side, and never into a leg.
    armL: all.filter((f) => f.part === 'arm' && f.side === 1),
    armR: all.filter((f) => f.part === 'arm' && f.side === -1),
    legL: all.filter((f) => f.part === 'leg' && f.side === 1),
    legR: all.filter((f) => f.part === 'leg' && f.side === -1),
  };
  const near = (forms_: Ready[], x: number, y: number, z: number): number => {
    let d = 1;
    for (const f of forms_) {
      // Too far to matter: how far its ball is will do.
      const rough = Math.hypot(x - f.mid[0], y - f.mid[1], z - f.mid[2]) - f.far;
      if (rough > 0.09 && rough > d) continue;
      if (f.cut) {
        // Taken away: as far inside the groove as it is, that far outside the skin.
        if (rough < 0.05) d = -melt(-d, distance(f, x, y, z), f.soft ?? 0.02);
        continue;
      }
      d = melt(d, rough > 0.09 ? rough : distance(f, x, y, z), f.soft ?? 0.02);
    }
    return d;
  };
  const nearest = (forms_: Ready[], x: number, y: number, z: number) => forms_.reduce((least, f) => (f.cut ? least : Math.min(least, distance(f, x, y, z))), 1);
  const field = (across: number, y: number, z: number): number => {
    // Its right is measured as its left, so its two sides come out the same.
    const x = Math.abs(across);
    const trunk = near(groups.trunk, x, y, z);
    const arm = near(groups.armL, x, y, z);
    const legs = Math.min(near(groups.legL, x, y, z), near(groups.legR, x, y, z));
    return melt(melt(trunk, legs, 0.03), arm, 0.03);
  };

  /**
   * How open a point of the skin is to the light: feeling outwards from it, how soon it meets more of the body. Only a
   * few centimetres, and an arm feels only itself, as what's further off moves away when the body does.
   */
  const open = (x: number, y: number, z: number, nx: number, ny: number, nz: number, part: Form['part']): number => {
    const side = Math.sign(x) || 1;
    const own = part === 'arm' ? (a: number, b: number, c: number) => near(groups.armL, a * side, b, c) : part === 'leg' ? field : (a: number, b: number, c: number) => near(groups.trunk, Math.abs(a), b, c);
    let shut = 0;
    for (const [far, weight] of [[0.007, 0.55], [0.014, 0.62], [0.026, 0.6], [0.044, 0.46]] as const) shut += Math.max(0, 1 - own(x + nx * far, y + ny * far, z + nz * far) / far) * weight;
    return Math.max(0, 1 - shut * 0.85);
  };

  // --- The surface, by surface nets: a point in each cell the skin passes through, joined to its neighbours. ---
  // Its middle on a line of the grid, so its two sides come out the same.
  const low: Vec3 = [-Math.ceil(0.62 / cell) * cell, -0.02, -0.2];
  const [nx, ny, nz] = [Math.ceil(0.62 / cell) * 2, Math.ceil(1.86 / cell), Math.ceil(0.4 / cell)];
  const at = (i: number, j: number, k: number) => i + (nx + 1) * (j + (ny + 1) * k);
  const values = new Float32Array((nx + 1) * (ny + 1) * (nz + 1)).fill(1);
  // Coarse first: a block well clear of the skin isn't looked into.
  const step = 4;
  const clear = step * cell * 1.75;
  for (let k0 = 0; k0 <= nz; k0 += step)
    for (let j0 = 0; j0 <= ny; j0 += step)
      for (let i0 = 0; i0 <= nx; i0 += step) {
        const middle = field(low[0] + (i0 + step / 2) * cell, low[1] + (j0 + step / 2) * cell, low[2] + (k0 + step / 2) * cell);
        for (let k = k0; k < Math.min(k0 + step, nz + 1); k += 1)
          for (let j = j0; j < Math.min(j0 + step, ny + 1); j += 1)
            for (let i = i0; i < Math.min(i0 + step, nx + 1); i += 1) values[at(i, j, k)] = Math.abs(middle) > clear ? middle : field(low[0] + i * cell, low[1] + j * cell, low[2] + k * cell);
      }

  const spots: Vec3[] = [];
  const cellOf = new Int32Array(nx * ny * nz).fill(-1);
  const cellAt = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const EDGES = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]] as const;
  for (let k = 0; k < nz; k += 1)
    for (let j = 0; j < ny; j += 1)
      for (let i = 0; i < nx; i += 1) {
        const corner = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => values[at(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1))]!);
        const inside = corner.reduce((sum, v) => sum + (v < 0 ? 1 : 0), 0);
        if (inside === 0 || inside === 8) continue;
        let [sx, sy, sz, n] = [0, 0, 0, 0];
        for (const [a, b] of EDGES) {
          const [va, vb] = [corner[a]!, corner[b]!];
          if (va < 0 === vb < 0) continue;
          const t = va / (va - vb);
          sx += (a & 1) + ((b & 1) - (a & 1)) * t;
          sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
          sz += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t;
          n += 1;
        }
        cellOf[cellAt(i, j, k)] = spots.length;
        spots.push([low[0] + (i + sx / n) * cell, low[1] + (j + sy / n) * cell, low[2] + (k + sz / n) * cell]);
      }
  const index: number[] = [];
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) index.push(a, c, b, a, d, c);
    else index.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz; k += 1)
    for (let j = 1; j < ny; j += 1)
      for (let i = 1; i < nx; i += 1) {
        const here = values[at(i, j, k)]! < 0;
        if (here !== values[at(i + 1, j, k)]! < 0) quad(cellOf[cellAt(i, j - 1, k - 1)]!, cellOf[cellAt(i, j, k - 1)]!, cellOf[cellAt(i, j, k)]!, cellOf[cellAt(i, j - 1, k)]!, !here);
        if (here !== values[at(i, j + 1, k)]! < 0) quad(cellOf[cellAt(i - 1, j, k - 1)]!, cellOf[cellAt(i - 1, j, k)]!, cellOf[cellAt(i, j, k)]!, cellOf[cellAt(i, j, k - 1)]!, !here);
        if (here !== values[at(i, j, k + 1)]! < 0) quad(cellOf[cellAt(i - 1, j - 1, k)]!, cellOf[cellAt(i, j - 1, k)]!, cellOf[cellAt(i, j, k)]!, cellOf[cellAt(i - 1, j, k)]!, !here);
      }

  // --- What each point is: exactly on the skin, facing out, over a muscle, carried by its bones. ---
  const points = new Float32Array(spots.length * BODY_STRIDE);
  const e = cell * 0.35;
  spots.forEach((start, p) => {
    let [x, y, z] = start;
    let [gx, gy, gz] = [0, 1, 0];
    for (let pass = 0; pass < 2; pass += 1) {
      gx = field(x + e, y, z) - field(x - e, y, z);
      gy = field(x, y + e, z) - field(x, y - e, z);
      gz = field(x, y, z + e) - field(x, y, z - e);
      const length = Math.hypot(gx, gy, gz) || 1;
      [gx, gy, gz] = [gx / length, gy / length, gz / length];
      const d = Math.max(-cell, Math.min(cell, field(x, y, z)));
      [x, y, z] = [x - gx * d, y - gy * d, z - gz * d];
    }
    // The form it lies nearest to, and the next: how surely it's over this muscle.
    let [best, bestAt, other] = [1, 0, 1];
    let part: Ready | null = null;
    for (const f of all) {
      if (f.cut) continue;
      const d = distance(f, x, y, z);
      if (d < best) {
        if (f.lit !== bestAt) other = best;
        [best, bestAt, part] = [d, f.lit, f];
      } else if (f.lit !== bestAt && d < other) other = d;
    }
    const sure = smooth(0, 0.009, other - best);
    const side = x >= 0 ? 1 : -1;
    const { bones, weights } = carried([x, y, z], side, {
      trunk: nearest(groups.trunk, x, y, z),
      arm: nearest(side === 1 ? groups.armL : groups.armR, x, y, z),
      leg: nearest(side === 1 ? groups.legL : groups.legR, x, y, z),
    });
    // Over the bone between two muscles, whichever is that side of it, a little fainter.
    const muscle = bestAt || LIT.indexOf(between(part!, Math.abs(x), y, z)!) + 1;
    // The stomach's and the back's glow fades out before the waistband rather than running under it, and the seat's before it from below.
    const name = LIT[muscle - 1];
    const cut = name === 'abs' || name === 'obliques' || name === 'lower-back' ? smooth(HEM.waist + 0.004, HEM.waist + 0.045, y) : name === 'gluteal' ? 1 - smooth(HEM.waist - 0.045, HEM.waist - 0.01, y) : name === 'quadriceps' ? 1 - smooth(HEM.waist - 0.085, HEM.waist - 0.03, y) : 1;
    points.set([x, y, z, gx, gy, gz, muscle, (bestAt > 0 ? 0.55 + 0.45 * sure : muscle > 0 ? 0.82 : 0) * cut, ...bones, ...weights, 0, 0, open(x, y, z, gx, gy, gz, part!.part)], p * BODY_STRIDE);
  });
  soften(points);
  return { points, index: new Uint32Array(index) };
}

/**
 * Each muscle's hold on the skin spread a little into its neighbours, by how
 * far apart they really are, so a lit muscle ends in a soft clean line
 * rather than along the skin's own triangles. Each point keeps the two that
 * hold it most.
 */
function soften(points: Float32Array): void {
  const count = points.length / BODY_STRIDE;
  const kinds = LIT.length + 1;
  const SPREAD = 0.0135;
  const REACH = SPREAD * 2.4;
  const at = (p: number, k: number) => points[p * BODY_STRIDE + k]!;
  const room = (x: number, y: number, z: number) => (Math.round(x / REACH) + 64) * 65536 + (Math.round(y / REACH) + 16) * 256 + Math.round(z / REACH) + 64;
  const rooms = new Map<number, number[]>();
  for (let p = 0; p < count; p += 1) {
    const key = room(at(p, 0), at(p, 1), at(p, 2));
    const list = rooms.get(key);
    if (list) list.push(p);
    else rooms.set(key, [p]);
  }
  const hold = new Float32Array(count * kinds);
  for (let p = 0; p < count; p += 1) {
    let all = 0;
    for (let a = -1; a <= 1; a += 1)
      for (let b = -1; b <= 1; b += 1)
        for (let c = -1; c <= 1; c += 1)
          for (const q of rooms.get(room(at(p, 0) + a * REACH, at(p, 1) + b * REACH, at(p, 2) + c * REACH)) ?? []) {
            const far = (at(p, 0) - at(q, 0)) ** 2 + (at(p, 1) - at(q, 1)) ** 2 + (at(p, 2) - at(q, 2)) ** 2;
            // Skin facing the other way (the side of the chest and the arm beside it) has no say.
            const same = at(p, 3) * at(q, 3) + at(p, 4) * at(q, 4) + at(p, 5) * at(q, 5);
            if (far > REACH * REACH || same < 0.2) continue;
            const share = Math.exp(-far / (2 * SPREAD * SPREAD)) * same;
            all += share;
            hold[p * kinds + at(q, 6)]! += share * at(q, 7);
          }
    for (let m = 0; m < kinds; m += 1) hold[p * kinds + m]! /= all;
  }
  for (let p = 0; p < count; p += 1) {
    const mine = Array.from({ length: kinds - 1 }, (_, m) => [m + 1, hold[p * kinds + m + 1]!] as const).sort((a, b) => b[1] - a[1]);
    [mine[0]!, mine[1]!].forEach(([muscle, much], n) => {
      points[p * BODY_STRIDE + (n ? 14 : 6)] = much > 0.02 ? muscle : 0;
      points[p * BODY_STRIDE + (n ? 15 : 7)] = much > 0.02 ? Math.min(1, much * 1.15) : 0;
    });
  }
}

/** The muscle over a part of a limb or the trunk that has no form of its own. */
function between(part: Ready, x: number, y: number, z: number): Muscle | null {
  const up = y - HIP_Y;
  if (part.part === 'arm') return y > REST.elbow[1] + 0.02 ? (z > 0 ? 'biceps' : 'triceps') : null;
  if (part.part === 'leg') {
    if (y > REST.knee[1] + 0.06) return x < 0.05 && z < 0.012 ? 'adductors' : z > -0.012 ? 'quadriceps' : 'hamstring';
    return y > REST.ankle[1] + 0.13 && y < REST.knee[1] - 0.02 && z < 0.004 ? 'calves' : null;
  }
  if (up > 0.6) return null;
  // Down the spine, a long point.
  if (z < -0.03 && up > 0.24 && x < 0.012 + Math.max(0, up - 0.24) * 0.24) return 'trapezius';
  if (up > 0.34) return z > 0.02 ? (up < 0.482 && x < 0.175 ? 'chest' : null) : z < -0.02 ? (up < 0.48 ? 'upper-back' : 'trapezius') : null;
  if (up > 0.05) return z < -0.03 ? (up > 0.24 ? 'upper-back' : 'lower-back') : x > 0.062 ? 'obliques' : 'abs';
  // Round the front of the hip, the top of the thigh.
  return z < -0.02 ? 'gluteal' : up < 0.05 ? 'quadriceps' : null;
}

/**
 * Which bones carry a point, by how far it is from the trunk's own forms and
 * from its arm's and leg's: where they meet it passes smoothly from one to
 * the other, so no seam opens at a shoulder or a hip.
 */
function carried(point: Vec3, side: 1 | -1, off: { trunk: number; arm: number; leg: number }): { bones: number[]; weights: number[] } {
  const [x, y, z] = [point[0] * side, point[1], point[2]];
  const L = side === 1;
  const { shoulder: S, elbow: E, hand: H, arm, hipJoint: J, knee: K, ankle: A } = REST;
  const along = (from: Vec3) => (x - from[0]) * arm[0] + (y - from[1]) * arm[1];
  const up = y - HIP_Y;
  const share: Array<[number, number]> = [];
  /** `all` of it handed down a chain of bones, each joint passing it to the next. */
  const chain = (all: number, joints: Array<[Bone, number]>) => {
    let left = all;
    for (let k = joints.length - 1; k > 0; k -= 1) {
      const [bone, on] = joints[k]!;
      share.push([BONE[bone], left * on]);
      left *= 1 - on;
    }
    share.push([BONE[joints[0]![0]], left]);
  };
  const onArm = smooth(-0.026, 0.026, off.trunk - off.arm) * smooth(-0.06, 0.07, along(S));
  const onLeg = smooth(-0.03, 0.03, off.trunk - off.leg);
  // Further back a leg lets go later: the seat stays with the hips. The skin of the hip's crease goes with it too.
  const legged = (onLeg * smooth(-0.05, 0.1, J[1] - y + z * 0.35) + (1 - onLeg) * smooth(0, 0.14, creased(y, z)) * smooth(0, 0.05, x)) * (1 - onArm);
  chain(1 - onArm - legged, [
    ['pelvis', 1],
    ['chest', smooth(0.05, 0.27, up)],
    ['head', smooth(0.53, 0.63, up)],
  ]);
  chain(onArm, [
    [L ? 'upperL' : 'upperR', 1],
    [L ? 'foreL' : 'foreR', smooth(-0.045, 0.04, along(E))],
    [L ? 'handL' : 'handR', smooth(-0.02, 0.02, along(H))],
  ]);
  chain(legged, [
    [L ? 'thighL' : 'thighR', 1],
    [L ? 'shinL' : 'shinR', smooth(-0.055, 0.05, K[1] - y)],
    [L ? 'footL' : 'footR', smooth(-0.03, 0.012, A[1] - y + z * 0.25)],
  ]);
  const top = share.filter(([, w]) => w > 0.001).sort((a, b) => b[1] - a[1]).slice(0, 3);
  while (top.length < 3) top.push([0, 0]);
  const sum = top.reduce((total, [, w]) => total + w, 0);
  return { bones: top.map(([bone]) => bone), weights: top.map(([, w]) => w / sum) };
}
/** How far below the hip's crease a point is, the crease running up and forward. */
const creased = (y: number, z: number) => HIP_Y - 0.01 - y + z * 0.45;
/** What it wears, by where a point is on the resting body: shorts from the waist to this high over the knee, and shoes. */
export const HEM = { waist: HIP_Y + 0.05, leg: REST.knee[1] + 0.165, wide: 0.27, shoe: ANKLE - 0.004, sole: 0.015 };
