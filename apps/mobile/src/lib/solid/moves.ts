/**
 * Every exercise GymGO draws, done by the solid athlete. The drawings
 * (lib/exerciseGlyphs.ts) already say where each joint is through a rep, seen
 * from the side or the front; here that rep is stood up in the round. What a
 * flat drawing can't say is written down per exercise below: how wide the
 * grip and the stance are, where the elbows and knees point, what's held and
 * which way it lies.
 *
 * Feet, hands and anything else that stays put in a movement is held still
 * exactly, and the lowest part of the body is stood on the floor.
 *
 * No React Native here, so it is unit-tested in Node.
 */

import { drawnAs, exerciseRep, type Joints, type Pt, type Shape } from '../exerciseGlyphs';
import type { Muscle } from '../workout';
import { LIMB, UNIT, WIDE } from './athlete';
import { cross, normalise, sub, type Mat4, type Vec3 } from './matrix';
import { between, plus, stand, turned, type Bones, type Stance } from './skeleton';

// --- The kit -------------------------------------------------------------------

/** What each piece is made of. */
export type Finish = 'pad' | 'steel' | 'dark' | 'cord' | 'post';
export type Kind = Finish | 'bar' | 'plate' | 'plateSmall' | 'bell' | 'wheel';
/** One piece of kit: a thing of its own, a rod (its length along X), or a slab of a size. */
export interface Piece {
  key: string;
  kind: Kind;
  own: Mat4;
  /** A slab's size; a rod and the rest have none. */
  size?: Vec3;
}

const matrix = (x: Vec3, y: Vec3, z: Vec3, o: Vec3): Mat4 => new Float32Array([...x, 0, ...y, 0, ...z, 0, ...o, 1]);
const by = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
/** Its X along `axis`. */
function along(axis: Vec3, middle: Vec3, long = 1, thick = 1): Mat4 {
  const x = normalise(axis);
  const y = normalise(cross(Math.abs(x[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1], x));
  return matrix(by(x, long), by(cross(x, y), thick), by(y, -thick), middle);
}
/** A round rod from one point to another. */
const rod = (key: string, kind: Kind, a: Vec3, b: Vec3, r: number): Piece => ({ key, kind, own: along(sub(b, a), between(a, b, 0.5), Math.hypot(...sub(b, a)), r) });
/** A slab: its middle, its size, and how far it's tipped about X (its front end up). */
function slab(key: string, kind: Kind, middle: Vec3, size: Vec3, tip = 0): Piece {
  const [c, s] = [Math.cos(tip), Math.sin(tip)];
  return { key, kind, size, own: matrix([1, 0, 0], [0, c, -s], [0, s, c], middle) };
}
/** A slab facing `out`, its length along `long`. */
const board = (key: string, middle: Vec3, size: Vec3, out: Vec3, long: Vec3): Piece => ({ key, kind: 'pad', size, own: matrix(cross(out, long), out, long, middle) });

// --- What each exercise needs saying ---------------------------------------------

/**
 * `bar` a loaded barbell, `smith` one on a machine's rails, `bells` a
 * dumbbell in each hand, `one` in the near hand only, `both` one held in both
 * hands, `stick` a cable's straight bar, `rope` a cable's rope or single
 * handle, `rings` a handle in each hand, `beam` a fixed bar overhead.
 */
type Hold = 'bar' | 'smith' | 'bells' | 'one' | 'both' | 'stick' | 'rope' | 'rings' | 'beam';
type Ends = number | readonly [number, number];

interface Way {
  hold?: Hold;
  /** A bar carried on the body rather than in the hands. */
  on?: 'back' | 'front' | 'hips' | 'knees';
  /** Half the distance between its hands, and between its feet, at each end of the rep. */
  grip?: Ends;
  stance?: Ends;
  /** How far its elbows and knees point out to the sides, and its toes (radians). */
  flare?: Ends;
  knee?: Ends;
  out?: number;
  /** Hands further forward than drawn (a front view can't say). */
  push?: Ends;
  /** Side on, a figure the drawing has the other way up: face down with its head to the left, or face up with it to the right. */
  over?: true;
  /** A dumbbell's handle: across the body, front to back, or along the forearm. */
  axis?: 'across' | 'level' | 'along' | 'up';
  /** How far its trunk is turned to its left, and its hands carried that way. */
  twist?: Ends;
  sway?: Ends;
  /** Its arms' own angles at each end (upper arm, forearm), where the drawing stops short. */
  arms?: readonly [readonly [number, number], readonly [number, number]];
  /** How much higher it pulls itself than the drawing does. */
  lift?: Ends;
  /** Its standing foot flat, whatever the drawing's does. */
  sole?: true;
  /** Both feet stay where they are, though the drawing lets them drift. */
  plant?: true;
  /** Hands flat to the floor beside it. */
  palms?: true;
  /** How far to its left the bench is. */
  seat?: number;
  /** Its hips and feet from the front, where the drawing's stance won't do: hips across and up at each end, then where each foot is, across. */
  low?: { hip: readonly [Pt, Pt]; feet: readonly [number, number] };
  /** Its hips curled under the chest (a rounded back) by this much. */
  curl?: Ends;
  wrist?: Ends;
  /** How far off the floor its lowest part is: hanging, or stood on a step. */
  air?: number;
  step?: number;
  /** Where the cable comes from, when it isn't in the drawing's own plane. */
  pulley?: Vec3;
  /** A cable to an ankle rather than the hands. */
  cuff?: 0 | 1;
  /** Its other hand (its left) rests on that knee, or holds a post. */
  spare?: 'knee' | 'hip';
  /** Arms out to the sides, by the angle the drawing sweeps them back. */
  spread?: true;
  /** Shapes of the drawing left out, or stood in for by something of its own. */
  plain?: true;
  extra?: 'wall' | 'erg' | 'bike' | 'belt' | 'dip' | 'sled' | 'press';
  /** Which way it's first looked at from, in radians round from its front (its right is below 0). */
  view?: number;
}

const SQUAT: Way = { stance: 0.2, out: 0.38, knee: 0.55 };
const WALK: Way = { stance: 0.085, out: 0.08 };

/** Curled right up, then nearly straight. */
const CURL = [[6, 142], [-2, 14]] as const;

const WAYS: Record<string, Way> = {
  'bench-press': { hold: 'bar', grip: 0.36, flare: 1.1 },
  'db-bench': { hold: 'bells', grip: [0.2, 0.34], flare: 1.2 },
  'smith-bench': { hold: 'smith', grip: 0.36, flare: 1.1 },
  'close-grip': { hold: 'bar', grip: 0.15, flare: 0.25 },
  'incline-db': { hold: 'bells', grip: [0.2, 0.34], flare: 1.2 },
  'incline-bench': { hold: 'bar', grip: 0.34, flare: 1 },
  'cable-fly': { hold: 'rings', push: [0.16, 0.44], grip: [0.7, 0.06], flare: 0.8, axis: 'up' },
  'push-up': { grip: 0.25, flare: 0.9, stance: 0.07 },
  'pike-push-up': { plant: true, grip: 0.24, flare: 0.7, stance: 0.09 },
  'decline-push-up': { plant: true, grip: 0.25, flare: 0.9, stance: 0.07 },
  ohp: { hold: 'bar', push: [0.03, 0.16], grip: 0.27, stance: 0.15 },
  'db-shoulder': { hold: 'bells', grip: [0.2, 0.32], flare: 1.6 },
  'arnold-press': { hold: 'bells', grip: [0.2, 0.14], flare: 0.3 },
  'lateral-raise': { hold: 'bells', push: [0.1, 0.06], axis: 'level' },
  'cable-lateral': { hold: 'rings', push: [0.12, 0.16] },
  'front-raise': { hold: 'bells', grip: 0.2 },
  'rear-delt-fly': { hold: 'bells', spread: true, axis: 'level' },
  'upright-row': { hold: 'bar', push: [0.15, 0.14], grip: 0.16 },
  'face-pull': { hold: 'rope', grip: [0.07, 0.2], flare: 1.6 },
  'db-curl': { hold: 'bells', grip: 0.25, arms: CURL },
  'incline-curl': { hold: 'bells', grip: 0.27 },
  'hammer-curl': { hold: 'bells', grip: 0.24, axis: 'level', arms: CURL },
  'concentration-curl': { hold: 'one', grip: 0.1, axis: 'across', spare: 'knee', stance: 0.27, knee: 0.5 },
  'bb-curl': { hold: 'bar', grip: 0.22, push: [0, 0.08], arms: CURL },
  'cable-curl': { hold: 'stick', grip: 0.2, push: [0, 0.08], arms: CURL },
  pushdown: { hold: 'stick', grip: 0.16, push: [0.1, 0.02], flare: 0 },
  'overhead-ext': { hold: 'both', grip: 0.045, flare: 0.5, axis: 'along' },
  'cable-overhead-ext': { hold: 'rope', grip: 0.07, flare: 0.5 },
  'skull-crusher': { hold: 'bar', grip: 0.17, flare: 0.1 },
  'bench-dip': { grip: 0.24, flare: 0, stance: 0.09 },
  'farmer-carry': { hold: 'bells', grip: 0.27, axis: 'level', ...WALK },
  'wrist-curl': { hold: 'bells', grip: 0.17, wrist: [-0.6, 0.85], stance: 0.12 },
  pulldown: { hold: 'stick', grip: 0.4, flare: 1 },
  'straight-arm-pulldown': { hold: 'stick', grip: 0.22 },
  'pull-up': { hold: 'beam', push: 0.13, grip: 0.36, air: 0.22, lift: [0, 0.11] },
  'chin-up': { hold: 'beam', push: 0.08, lift: [0, 0.09], grip: 0.15, flare: 0.1, air: 0.22 },
  'assisted-pull-up': { hold: 'beam', push: 0.08, lift: [0, 0.08], grip: 0.34, flare: 0.9 },
  'assisted-chin-up': { hold: 'beam', push: 0.08, lift: [0, 0.08], grip: 0.15, flare: 0.1 },
  'assisted-dip': { grip: 0.25, flare: 0.1, extra: 'dip' },
  'hanging-knee': { hold: 'beam', grip: 0.27, air: 0.3 },
  'hanging-leg-raise': { hold: 'beam', grip: 0.27, air: 0.3 },
  'cable-row': { hold: 'stick', grip: 0.09, flare: 0.15 },
  'db-row': { hold: 'one', grip: 0.2, stance: 0.17, seat: 0.13, axis: 'level', flare: 0.1, arms: [[-122, 4], [6, 0]] },
  'chest-supported-row': { hold: 'bells', grip: 0.24, axis: 'level', flare: 0.3 },
  'bb-row': { hold: 'bar', grip: 0.3, flare: 0.5, stance: 0.14 },
  'inverted-row': { hold: 'beam', grip: 0.32, flare: 0.7, over: true },
  'db-shrug': { hold: 'bells', axis: 'level', push: 0.03, grip: 0.27 },
  'bb-shrug': { hold: 'bar', push: 0.15, grip: 0.27 },
  deadlift: { hold: 'bar', grip: 0.27, stance: 0.13, knee: 0.25, out: 0.2 },
  rdl: { hold: 'bar', grip: 0.26, push: [0.04, 0.12] },
  'good-morning': { hold: 'bar', on: 'back', grip: 0.36, stance: 0.15 },
  superman: { over: true, grip: 0.2 },
  'back-squat': { ...SQUAT, hold: 'bar', on: 'back', grip: 0.36 },
  'smith-squat': { ...SQUAT, hold: 'smith', on: 'back', grip: 0.36 },
  'box-squat': { ...SQUAT, hold: 'bar', on: 'back', grip: 0.36 },
  'front-squat': { ...SQUAT, hold: 'bar', on: 'front', grip: 0.24 },
  'hack-squat': { ...SQUAT, grip: 0.24, stance: 0.17 },
  'air-squat': { ...SQUAT, grip: 0.12 },
  'goblet-squat': { ...SQUAT, hold: 'both', grip: 0.05, axis: 'up' },
  'leg-press': { extra: 'press', grip: 0.27, stance: 0.15, knee: 0.35 },
  'leg-press-calf': { extra: 'press', grip: 0.27, stance: 0.12 },
  'split-squat': { hold: 'bells', grip: 0.27, axis: 'level', ...WALK },
  lunge: { hold: 'bells', grip: 0.27, axis: 'level', ...WALK },
  'step-up': { hold: 'bells', grip: 0.27, axis: 'level', ...WALK },
  'single-leg-rdl': { sole: true, hold: 'bells', grip: 0.21, ...WALK },
  'hip-thrust': { hold: 'bar', on: 'hips', grip: 0.32, stance: 0.15 },
  'glute-bridge': { palms: true, grip: 0.26, stance: 0.13 },
  'cable-kickback': { arms: [[58, 88], [58, 88]], cuff: 0, grip: 0.18, stance: 0.09 },
  'pull-through': { hold: 'rope', grip: 0.05, stance: 0.22, knee: 0.3, out: 0.3 },
  nordic: { grip: 0.13, arms: [[42, 118], [18, 128]], flare: 0.5 },
  'sumo-squat': { hold: 'both', grip: 0.05, axis: 'up', push: 0.14, knee: 0.9 },
  'sumo-deadlift': { hold: 'bar', grip: 0.12, push: 0.17, knee: 0.9 },
  copenhagen: { plant: true, view: 0.35 },
  'side-plank': { plant: true, view: 0.35 },
  cossack: { low: { hip: [[0.17, 0.47], [0, 0.665]], feet: [0.36, -0.67] }, push: 0.3, grip: 0.06, knee: 0.7 },
  'calf-raise': { hold: 'bells', grip: 0.27, axis: 'level', step: 0.1 },
  'smith-calf': { hold: 'smith', on: 'back', grip: 0.36, step: 0.1 },
  'seated-calf': { hold: 'bells', on: 'knees', grip: 0.12, step: 0.06 },
  'sled-push': { extra: 'sled', grip: 0.24, ...WALK },
  plank: { grip: 0.13, stance: 0.07 },
  'cable-crunch': { hold: 'rope', grip: 0.08, curl: [0, 0.5], stance: 0.1 },
  'dead-bug': { grip: 0.19 },
  pallof: { hold: 'rope', grip: 0.035, flare: 0.5, pulley: [-1.15, 1.32, 0], view: 0.5, stance: 0.15 },
  woodchop: { hold: 'rope', push: 0.34, grip: 0.035, twist: [0.6, -0.6] },
  'russian-twist': { hold: 'both', grip: 0.05, axis: 'across', twist: [-0.6, 0.6], sway: [-0.17, 0.17], stance: 0.08 },
  'row-intervals': { plant: true, air: 0.26, extra: 'erg', hold: 'stick', grip: 0.2, stance: 0.1 },
  'bike-intervals': { extra: 'bike', grip: 0.2 },
  'incline-walk': { extra: 'belt', grip: 0.24, ...WALK },
  'treadmill-sprints': { extra: 'belt', grip: 0.22, ...WALK },
  'db-pullover': { hold: 'both', grip: 0.045, flare: 0.5, axis: 'along' },
  'wall-sit': { extra: 'wall', grip: 0.24, stance: 0.14 },
  'cable-abduction': { cuff: 0, push: 0.02 },
  'db-swing': { plant: true, hold: 'both', grip: 0.045, axis: 'along', stance: 0.2, knee: 0.3, out: 0.3 },
  'mountain-climber': { grip: 0.2, stance: 0.08 },
  'bicycle-crunch': { grip: 0.13, flare: 2.4, stance: 0.09 },
  'hollow-hold': { grip: 0.13, stance: 0.06 },
  'bird-dog': { grip: 0.17, stance: 0.1 },
  'side-bend': { hold: 'one', axis: 'level', grip: 0.29 },
  'jumping-jack': {},
};

const end = (value: Ends | undefined, t: number, other = 0): number => (value === undefined ? other : typeof value === 'number' ? value : value[0] + (value[1] - value[0]) * t);

// --- One rep, stood up -------------------------------------------------------------

export interface Posed {
  bones: Bones;
  kit: Piece[];
}

/** A flat drawing's point in the round: `x` out to its left, up from the drawing's floor. */
const side = (p: Pt, x = 0): Vec3 => [x, (44 - p[1]) * UNIT, (p[0] - 24) * UNIT];
const face = (p: Pt, z = 0): Vec3 => [(p[0] - 24) * UNIT, (44 - p[1]) * UNIT, z];
/** The drawing's joints, with the arms at angles of their own if it has them. */
function jointsOf(id: string, t: number): Joints {
  const { joints } = exerciseRep(id, t)!;
  const arms = WAYS[id]?.arms;
  if (!arms) return joints;
  const [upper, fore] = [0, 1].map((k) => ((arms[0][k]! + (arms[1][k]! - arms[0][k]!) * t) * Math.PI) / 180) as [number, number];
  const elbow: Pt = [joints.shoulder[0] + Math.sin(upper) * 7, joints.shoulder[1] + Math.cos(upper) * 7];
  const hand: Pt = [elbow[0] + Math.sin(fore) * 6.6, elbow[1] + Math.cos(fore) * 6.6];
  return { ...joints, elbow, hand, ...(joints.elbow2 && id !== 'nordic' && id !== 'cable-kickback' ? {} : { elbow2: null, hand2: null }) };
}
const far = (a: Vec3, b: Vec3) => Math.hypot(...sub(a, b));
/** `a` with each number the average of both. */
const middle = (a: Vec3, b: Vec3) => between(a, b, 0.5);
const ANKLE = 0.078;
const HAND = 0.034;

interface Ends3 {
  hands: [Vec3, Vec3];
  feet: [Vec3, Vec3];
}

/** Where each hand and foot is drawn, its left first. */
function drawnEnds(drawn: Joints, way: Way, t: number): Ends3 {
  // Both hands on one bar: level, though the far arm is drawn a little off the near one.
  const one = !drawn.front && drawn.hand2 && way.hold && !['bells', 'one', 'rings'].includes(way.hold);
  const j = one ? { ...drawn, hand: [(drawn.hand[0] + drawn.hand2![0]) / 2, (drawn.hand[1] + drawn.hand2![1]) / 2] as Pt, hand2: null } : drawn;
  const grip = end(way.grip, t, WIDE.shoulder + 0.03);
  const stance = end(way.stance, t, 0.115);
  const push = end(way.push, t);
  if (j.front) {
    const z = (p: Vec3): Vec3 => [p[0], p[1], p[2] + push];
    const one = z(face(j.hand));
    const two = z(face(j.hand2 ?? j.hand));
    const feet: [Vec3, Vec3] = [face(j.foot), face(j.foot2 ?? j.foot)];
    if (way.grip === undefined) return { hands: [one, two], feet };
    // Held together, or as wide as said, either side of where they're drawn.
    const mid = middle(one, two);
    const x = grip < 0.1 ? mid[0] : 0;
    return { hands: [[x + grip, grip < 0.1 ? mid[1] : one[1], mid[2]], [x - grip, grip < 0.1 ? mid[1] : two[1], mid[2]]], feet };
  }
  const forward = (p: Vec3): Vec3 => [p[0], p[1], p[2] + push];
  // Turned over, its left is the side nearer you.
  if (way.over)
    return {
      hands: [forward(side(j.hand, -grip)), forward(side(j.hand2 ?? j.hand, grip))],
      feet: [side(j.foot, -stance), side(j.foot2 ?? j.foot, stance)],
    };
  return {
    hands: [forward(side(j.hand2 ?? j.hand, grip)), forward(side(j.hand, -grip))],
    feet: [side(j.foot2 ?? j.foot, stance), side(j.foot, -stance)],
  };
}

/** The same, with whatever stays put through the rep held still exactly. */
interface Held {
  hands: [Vec3 | null, Vec3 | null];
  feet: [Vec3 | null, Vec3 | null];
}

const SAMPLES = [0, 0.25, 0.5, 0.75, 1];
const STILL = 0.075;
/** A treadmill's belt, off the floor. */
const BELT = 0.15;

export class Move {
  readonly way: Way;
  private held: Held = { hands: [null, null], feet: [null, null] };
  /** What to take off every height so its lowest part stands on the floor. */
  private down = 0;
  private flat: [boolean, boolean] = [false, false];
  readonly front: boolean;
  /** How steeply a treadmill climbs. */
  private get climb(): number {
    return this.id === 'incline-walk' ? 0.15 : 0;
  }

  constructor(readonly id: string) {
    this.way = WAYS[id] ?? {};
    const reps = SAMPLES.map((t) => jointsOf(id, t));
    this.front = reps[0]!.front;
    const ends = reps.map((joints, k) => drawnEnds(joints, this.way, SAMPLES[k]!));
    for (const part of ['hands', 'feet'] as const)
      for (const at of [0, 1] as const) {
        const spots = ends.map((each) => each[part][at]);
        // The drawing turns each limb evenly, so a planted foot wanders a little between the rep's two ends.
        const mean = middle(spots[0]!, spots[spots.length - 1]!);
        // A bar overhead stays where it starts; a hand or foot that hardly moves, near the floor or not at all, stays put.
        if (part === 'hands' && this.way.hold) {
          if (this.way.hold === 'beam') this.held.hands[at] = spots[0]!;
        } else if (part === 'feet' && this.way.plant) this.held.feet[at] = mean;
        else if (this.way.extra !== 'press' && far(spots[0]!, mean) < STILL / 2 && spots.every((spot) => far(spot, mean) < STILL * 1.7)) this.held[part][at] = mean;
      }
    // Its lowest part, through the whole rep.
    const low = Math.min(...SAMPLES.map((t) => this.lowest(this.bones(t))));
    this.down = low - (this.way.air ?? this.way.step ?? 0);
    if (this.way.extra === 'belt') {
      // On a belt that may climb: its feet on that slope, not on the level.
      const over = Math.min(...SAMPLES.flatMap((t) => { const b = this.bones(t); return [0, 1].map((at) => Math.min(b.ankles[at as 0 | 1][1] - ANKLE, b.toes[at as 0 | 1][1] - 0.03) - this.climb * b.ankles[at as 0 | 1][2]); }));
      this.down += over - BELT;
    }
    // A foot that stays put within a few centimetres of the floor is stood on it.
    const floor = low + ANKLE;
    for (const at of [0, 1] as const) {
      const foot = this.held.feet[at];
      if (foot && Math.abs(foot[1] - floor) < 0.07 && !this.way.air) {
        this.held.feet[at] = [foot[0], floor, foot[2]];
        this.flat[at] = !this.way.step;
      }
    }
  }

  /** What comes off every height at this point in the rep: less as it pulls itself up further than drawn. */
  private drop(t: number): number {
    return this.down - end(this.way.lift, t);
  }

  /** How much lower its body has to be than drawn for its planted feet to stay down with its legs straight. */
  private sink(j: Joints, t: number): number {
    if (this.way.low || this.way.plant) return 0;
    const down = this.drop(t);
    const hip = this.front ? face(j.hip) : side(j.hip);
    let most = 0;
    for (const at of [0, 1] as const) {
      const foot = this.held.feet[at];
      if (!foot || !this.flat[at]) continue;
      const over = Math.hypot(foot[0] - hip[0] - (at === 0 ? WIDE.hip : -WIDE.hip), foot[2] - hip[2]);
      const tall = Math.sqrt(Math.max(0, (LIMB.thigh + LIMB.shin - 0.004) ** 2 - over ** 2));
      most = Math.max(most, hip[1] - down - (foot[1] - this.down + tall));
    }
    return Math.min(most, 0.08);
  }

  private lowest(b: Bones): number {
    const at = (list: readonly Vec3[], r: number) => Math.min(...list.map((p) => p[1] - r));
    return Math.min(at(b.ankles, ANKLE), at(b.toes, 0.03), at(b.knees, 0.05), at(b.elbows, 0.045), at(b.grips, 0.045), at([b.hip], 0.1), at([b.head], 0.1), at([b.chest], 0.1));
  }

  private bones(t: number): Bones {
    return stand(this.stance(jointsOf(this.id, t), t));
  }

  private stance(j: Joints, t: number): Stance {
    const { way, front } = this;
    const down = this.drop(t) + this.sink(j, t);
    const lower = (p: Vec3): Vec3 => [p[0], p[1] - down, p[2]];
    const put = (p: Pt, x = 0): Vec3 => lower(front ? face(p, x) : side(p, x));
    const flip = way.over ? -1 : 1;
    const hip: Vec3 = way.low ? [end([way.low.hip[0][0], way.low.hip[1][0]], t), end([way.low.hip[0][1], way.low.hip[1][1]], t) + ANKLE, 0] : put(j.hip);
    const up = normalise(sub(put(j.neck), put(j.hip)));
    let ahead: Vec3 = front ? [0, 0, 1] : [0, -up[2] * flip, up[1] * flip];
    const twist = end(way.twist, t);
    if (twist) ahead = turned(ahead, up, twist);
    const ends = drawnEnds(j, way, t);
    const settle = (held: Vec3 | null, drawn: Vec3): Vec3 => (held ? [held[0], held[1] - this.down, held[2]] : lower(drawn));
    const pick = (part: 'hands' | 'feet'): [Vec3, Vec3] => [settle(this.held[part][0], ends[part][0]), settle(this.held[part][1], ends[part][1])];
    const hands = pick('hands');
    const feet = pick('feet');
    if (way.low) for (const at of [0, 1] as const) hands[at] = plus(hands[at], sub(hip, put(j.hip)));

    // The shoulders where the drawing lifts them.
    const middleOf = plus(put(j.hip), up, 10.4 * UNIT);
    const drawnMiddle = put([(j.shoulder[0] + j.shoulder2[0]) / 2, (j.shoulder[1] + j.shoulder2[1]) / 2]);
    const shrug = [...sub(drawnMiddle, middleOf)] as [number, number, number];
    if (Math.hypot(...shrug) > 0.004) {
      // Drawn as high as it can be seen; real shoulders rise about half that, and what they hold with them.
      for (const k of [0, 1, 2] as const) shrug[k] *= 0.55;
      if (way.hold) for (const at of [0, 1] as const) hands[at] = plus(hands[at], shrug, -0.45 / 0.55);
    }
    if (way.palms) for (const at of [0, 1] as const) hands[at] = [hands[at][0], 0.055, hands[at][2]];
    if (way.low) for (const at of [0, 1] as const) feet[at] = [way.low.feet[at], ANKLE, 0];
    if (way.extra === 'press' && this.id === 'leg-press') {
      // The plate comes down its rails to the chest, and is pressed back up them.
      const from = drawnEnds(jointsOf(this.id, 1), way, 1).feet;
      for (const at of [0, 1] as const) feet[at] = plus(lower(from[at]), [0, -Math.SQRT1_2, -Math.SQRT1_2], 0.3 * (1 - t));
    }
    const curl = end(way.curl, t);
    const across: Vec3 = cross(up, ahead);
    let hipUp: Vec3 | undefined;
    if (curl) hipUp = turned(up, across, -curl);

    const sway = end(way.sway, t);
    if (sway) for (const at of [0, 1] as const) hands[at] = [hands[at][0] + sway, hands[at][1], hands[at][2]];

    // A bar on the body: where it lies, and the hands to it.
    const neck = plus(hip, up, 12 * UNIT);
    if (way.on && way.on !== 'knees') {
      const bar = this.carriedBar(hip, neck, up, ahead);
      const grip = end(way.grip, t, 0.36);
      for (const at of [0, 1] as const) {
        const x = at === 0 ? grip : -grip;
        // The wrists a little below the bar, and in front of it on the shoulders.
        const from: Vec3 = way.on === 'back' ? plus(plus([0, 0, 0], up, -0.03), ahead, 0.015) : way.on === 'front' ? plus(plus([0, 0, 0], up, -0.012), ahead, -0.03) : by(ahead, HAND);
        hands[at] = plus([x, bar[1], bar[2]], from);
      }
    }
    if (way.on === 'knees') {
      for (const at of [0, 1] as const) {
        const knee = put(at === 0 && j.knee2 ? j.knee2 : j.knee, at === 0 ? 0.115 : -0.115);
        hands[at] = [knee[0], knee[1] + 0.13, knee[2] - 0.05];
      }
    }
    if (way.spare === 'knee') {
      const knee = put(j.knee2 ?? j.knee, 0.23);
      hands[0] = [knee[0], knee[1] + 0.09, knee[2] - 0.08];
    }

    if (end(way.grip, t, 1) < 0.1 && !way.on) {
      // Held in both hands: near enough for both arms to reach, so neither lets go.
      for (let pass = 0; pass < 4; pass += 1)
        for (const at of [0, 1] as const) {
          const from = plus(plus(hip, up, 10.4 * UNIT), across, at === 0 ? WIDE.shoulder : -WIDE.shoulder);
          const over = far(hands[at], from) - 0.585;
          if (over <= 0) continue;
          const pull = by(normalise(sub(from, hands[at])), over);
          hands[0] = plus(hands[0], pull);
          hands[1] = plus(hands[1], pull);
        }
    }

    // Elbows: bent the way they're drawn, and out to the sides as far as said.
    const flare = end(way.flare, t, 0.35);
    const elbows = [0, 1].map((at): Vec3 => {
      const [s, e, h] = (at === 0) !== Boolean(way.over) && !front ? [j.shoulder2, j.elbow2 ?? j.elbow, j.hand2 ?? j.hand] : at === 1 && front ? [j.shoulder2, j.elbow2 ?? j.elbow, j.hand2 ?? j.hand] : [j.shoulder, j.elbow, j.hand];
      const [S, E, H] = [put(s), put(e), put(h)];
      const way2 = sub(H, S);
      const length = Math.hypot(...way2) || 1;
      const u = by(way2, 1 / length);
      const off = sub(E, S);
      const bent = plus(off, u, -(off[0] * u[0] + off[1] * u[1] + off[2] * u[2]));
      // Behind the arm, when it's nearly straight.
      const back: Vec3 = front ? [0, 0, -1] : [0, -u[2] * -1 * flip, u[1] * flip];
      const outward: Vec3 = plus([0, 0, 0], across, at === 0 ? 1 : -1);
      return plus(plus(by(bent, 1 / 0.3), back, 0.12), outward, flare * Math.min(1, 0.15 + Math.hypot(...bent) / 0.2));
    }) as [Vec3, Vec3];
    if (way.on === 'back') elbows.forEach((_, at) => (elbows[at as 0 | 1] = plus(plus([at === 0 ? 0.35 : -0.35, 0, 0], up, -1), ahead, -0.35)));
    if (way.on === 'front') elbows.forEach((_, at) => (elbows[at as 0 | 1] = plus(plus([at === 0 ? 0.15 : -0.15, 0, 0], up, -0.2), ahead, 1)));
    if (way.on === 'hips' || way.on === 'knees') elbows.forEach((_, at) => (elbows[at as 0 | 1] = plus([at === 0 ? 0.7 : -0.7, 0, 0], ahead, way.on === 'hips' ? 0.2 : -1)));
    if (way.spare === 'knee') elbows[0] = [1, 0, 0];
    if (way.spread) {
      // Swept out to the sides from hanging, elbows a little bent.
      for (const at of [0, 1] as const) {
        const out = at === 0 ? 1 : -1;
        const swing = 0.12 + 1.32 * t;
        const S = plus(plus(hip, up, 10.4 * UNIT), across, WIDE.shoulder * out);
        const hang = by(ahead, 1);
        hands[at] = plus(plus(S, hang, 0.57 * Math.cos(swing)), across, 0.57 * Math.sin(swing) * out);
        elbows[at] = plus(by(up, 0.4), ahead, -1);
      }
    }

    // Knees: always the way a knee bends, and out over the toes.
    const kneeOut = end(way.knee, t, 0.08);
    const J = front ? [j.hipR, j.hipL] : [j.hip, j.hip];
    const K = front ? [j.knee, j.knee2 ?? j.knee] : [j.knee2 ?? j.knee, j.knee];
    const F = front ? [j.foot, j.foot2 ?? j.foot] : [j.foot2 ?? j.foot, j.foot];
    const knees = [0, 1].map((at): Vec3 => {
      const u = normalise(sub(put(F[at]!), put(J[at]!)));
      const outward = (at === 0 ? 1 : -1) * flip;
      if (front) {
        const off = sub(put(K[at]!), put(J[at]!));
        const bent = plus(off, u, -(off[0] * u[0] + off[1] * u[1] + off[2] * u[2]));
        return plus(by(bent, 6), [0, 0, 1], 0.25 + kneeOut);
      }
      return [outward * kneeOut, u[2] * flip, -u[1] * flip];
    }) as [Vec3, Vec3];

    const T = front ? [j.toe, j.toe2 ?? j.toe] : [j.toe2 ?? j.toe, j.toe];
    const H = front ? [j.heel, j.heel2 ?? j.heel] : [j.heel2 ?? j.heel, j.heel];
    const toes = [0, 1].map((at): Vec3 => {
      const outward = (at === 0 ? 1 : -1) * flip;
      const out = way.out ?? 0.14;
      if (front) {
        const lying = Math.abs(up[1]) < 0.6;
        const shin = normalise(sub(put(F[at]!), put(K[at]!)));
        if (lying) return plus([0, 0, 1], shin, 0.25);
        // Flat, turned out as far as its knee is.
        const turnOut = Math.min(0.75, Math.max(0.14, Math.abs(put(K[at]!)[0] - put(J[at]!)[0]) * 1.8));
        return [Math.sin(turnOut) * outward, 0, Math.cos(turnOut)];
      }
      const drawn = normalise(sub(put(T[at]!), put(H[at]!)));
      const rise = way.extra === 'belt' ? this.climb : 0;
      const tilt = this.id === 'leg-press-calf' ? 0.55 * t : 0;
      const shinWay = normalise(sub(put(F[at]!), put(K[at]!)));
      const level: Vec3 = this.flat[at as 0 | 1] || (way.sole && at === 1) ? normalise([0, 0, drawn[2] || 1]) : normalise(plus(plus(drawn, [0, rise, 0]), shinWay, tilt));
      // Turned out about the way its body stands.
      return [Math.sin(out) * outward * Math.abs(level[2]), level[1], level[2] * Math.cos(out)];
    }) as [Vec3, Vec3];

    const head = plus(put(j.head), sub(hip, put(j.hip)));
    return {
      hip,
      up,
      front: ahead,
      hipUp,
      shoulders: Math.hypot(...shrug) > 0.004 ? shrug : undefined,
      head,
      headFront: front ? ([0, 0, 1] as Vec3) : undefined,
      hands,
      elbows,
      wrist: way.wrist === undefined ? undefined : end(way.wrist, t),
      feet,
      knees,
      toes,
    };
  }

  /** Where a bar carried on the body lies. */
  private carriedBar(hip: Vec3, neck: Vec3, up: Vec3, ahead: Vec3): Vec3 {
    if (this.way.on === 'back') return plus(plus(neck, up, -0.045), ahead, -0.118);
    if (this.way.on === 'front') return plus(plus(neck, up, -0.05), ahead, 0.125);
    return plus(plus(hip, up, -0.03), ahead, 0.125);
  }

  at(t: number): Posed {
    const { shapes } = exerciseRep(this.id, t)!;
    const joints = jointsOf(this.id, t);
    const stance = this.stance(joints, t);
    const bones = stand(stance);
    return { bones, kit: this.kit(joints, shapes, stance, bones, t) };
  }

  // --- What it's done with ---------------------------------------------------------

  private kit(j: Joints, shapes: Shape[], stance: Stance, b: Bones, t: number): Piece[] {
    const { way, front } = this;
    const down = this.drop(t);
    const out: Piece[] = [];
    const put = (p: Pt, x = 0): Vec3 => {
      const at = front ? face(p, x) : side(p, x);
      return [at[0], at[1] - down, at[2]];
    };
    const mid = middle(b.grips[0], b.grips[1]);
    const push = (piece: Piece) => out.push(piece);

    const barbell = (at: Vec3, plates: 'plate' | 'plateSmall', loaded = true) => {
      push({ key: 'bar', kind: 'bar', own: matrix([0.78, 0, 0], [0, 1, 0], [0, 0, 1], at) });
      if (loaded) for (const x of [1, -1]) push({ key: `plate${x}`, kind: plates, own: matrix([1, 0, 0], [0, 1, 0], [0, 0, 1], [at[0] + x * 0.54, at[1], at[2]]) });
    };
    const bell = (key: string, at: Vec3, axis: Vec3, size = 1) => push({ key, kind: 'bell', own: along(axis, at, size, size) });
    const rig = (at: Vec3, wide = 0.78, tall = at[1]) => {
      for (const x of [1, -1]) {
        push(rod(`rig${x}`, 'post', [x * wide, 0, at[2]], [x * wide, Math.max(tall, at[1] + 0.05), at[2]], 0.03));
        push(slab(`foot${x}`, 'dark', [x * wide, 0.015, at[2]], [0.08, 0.03, 0.5]));
      }
    };

    // What's in its hands, or on its back.
    const trunkFront = stance.front;
    const handleAxis = (at: 0 | 1): Vec3 => {
      const fore = b.fores[at];
      const across: Vec3 = cross(stance.up, trunkFront);
      const kind = way.axis ?? 'across';
      const wish: Vec3 = kind === 'across' ? across : kind === 'up' ? [0, 1, 0] : kind === 'level' ? (front ? [0, 0, 1] : cross(across, fore)) : fore;
      if (kind === 'along' || kind === 'up') return wish;
      const over = wish[0] * fore[0] + wish[1] * fore[1] + wish[2] * fore[2];
      const square = plus(wish, fore, -over);
      return Math.hypot(...square) < 0.1 ? wish : square;
    };
    switch (way.hold) {
      case 'bar':
      case 'smith': {
        const at = way.on ? this.carriedBar(stance.hip, plus(stance.hip, stance.up, 12 * UNIT), stance.up, trunkFront) : mid;
        const bar: Vec3 = [0, at[1], at[2]];
        barbell(bar, way.on === 'back' || this.id === 'deadlift' || this.id === 'sumo-deadlift' ? 'plate' : 'plateSmall');
        if (way.hold === 'smith') rig(bar, 0.72, 2.05);
        break;
      }
      case 'bells':
        if (way.on === 'knees') for (const at of [0, 1] as const) bell(`bell${at}`, plus(b.knees[at], [0, 1, 0], 0.1), [0, 0, 1], 0.9);
        else for (const at of [0, 1] as const) bell(`bell${at}`, b.grips[at], handleAxis(at));
        break;
      case 'one': {
        const at = front ? 0 : 1;
        bell('bell', b.grips[at], handleAxis(at));
        break;
      }
      case 'both': {
        const axis = way.axis === 'along' ? normalise(plus(b.fores[0], b.fores[1])) : handleAxis(0);
        bell('bell', way.axis === 'along' ? plus(mid, axis, 0.05) : mid, axis, 1.15);
        break;
      }
      case 'stick': {
        const half = Math.max(0.16, Math.abs(b.grips[0][0]) + 0.07);
        push(rod('stick', 'steel', [-half, mid[1], mid[2]], [half, mid[1], mid[2]], 0.014));
        break;
      }
      case 'rope':
        for (const at of [0, 1] as const) push(rod(`rope${at}`, 'dark', plus(b.grips[at], normalise(sub(b.grips[at], mid)), 0), plus(b.grips[at], b.fores[at], -0.0), 0.012));
        break;
      case 'rings':
        for (const at of [0, 1] as const) {
          if (this.id === 'cable-lateral' && at === 1) continue;
          const axis = handleAxis(at);
          push(rod(`ring${at}`, 'dark', plus(b.grips[at], normalise(axis), -0.065), plus(b.grips[at], normalise(axis), 0.065), 0.015));
        }
        break;
      case 'beam': {
        push(rod('beam', 'steel', [-0.78, mid[1], mid[2]], [0.78, mid[1], mid[2]], 0.017));
        rig([0, mid[1], mid[2]]);
        break;
      }
    }

    // Cables, from the drawing's pulley to whatever's held.
    const pulleys = shapes.filter((shape): shape is Extract<Shape, { k: 'ring' }> => shape.k === 'ring' && shape.tone === 'frame');
    if (way.extra !== 'erg' && way.extra !== 'bike')
      pulleys.forEach((ring, n) => {
        let from = way.pulley ? ([way.pulley[0], way.pulley[1], way.pulley[2]] as Vec3) : put(ring.c);
        if (from[1] < 0.09) from = [from[0], 0.09, from[2]];
        const to = way.cuff !== undefined ? plus(b.ankles[way.cuff], [0, 0.03, 0]) : way.hold === 'rings' ? b.grips[front ? (pulleys.length > 1 && ring.c[0] < 24 ? 1 : 0) : 1] : mid;
        const overhead = !front && !way.pulley && this.id === 'pulldown';
        const away = way.pulley || front ? ([Math.sign(from[0]) || 1, 0, 0] as Vec3) : ([0, 0, Math.sign(from[2] - stance.hip[2]) || 1] as Vec3);
        if (way.hold === 'rope') {
          // A rope's two ends meet where the cable clips on.
          const clip = plus(mid, normalise(sub(from, mid)), 0.13);
          for (const at of [0, 1] as const) push(rod(`rope${at}`, 'dark', clip, plus(b.grips[at], normalise(sub(b.grips[at], clip)), 0.05), 0.011));
          out.splice(0, out.length, ...out.filter((piece, k) => !piece.key.startsWith('rope') || out.findLastIndex((other) => other.key === piece.key) === k));
          push(rod(`cable${n}`, 'cord', from, clip, 0.0035));
        } else push(rod(`cable${n}`, 'cord', from, to, 0.0035));
        push({ key: `pulley${n}`, kind: 'wheel', own: along(cross(away, [0, 1, 0]), from, 0.35, 0.055 / 0.2) });
        const post = plus(from, overhead ? [0, 0, 1] : away, overhead ? 0.45 : 0.085);
        const tall = Math.max(from[1] + 0.12, 2.02);
        push(slab(`mast${n}`, 'dark', [post[0], tall / 2, post[2]], [0.075, tall, 0.075]));
        push(slab(`base${n}`, 'dark', [post[0], 0.015, post[2]], front || way.pulley ? [0.16, 0.03, 0.5] : [0.5, 0.03, 0.16]));
        if (overhead) push(slab('arm', 'dark', [0, from[1] + 0.07, (from[2] + post[2]) / 2], [0.06, 0.06, 0.5]));
      });
    if (way.cuff !== undefined) {
      const at = way.cuff;
      const shin = normalise(sub(b.ankles[at], b.knees[at]));
      push(rod('cuff', 'dark', plus(b.ankles[at], shin, -0.07), plus(b.ankles[at], shin, -0.025), 0.043));
      if (way.hold === undefined) this.railBy(push, b, front);
    }

    this.stands(push, j, shapes, stance, b, put, t);
    return out;
  }

  /** An upright to hold on to. */
  private railBy(push: (piece: Piece) => void, b: Bones, front: boolean): void {
    // From the front, a handle on the machine beside it.
    if (front) return push(rod('hold', 'steel', [-0.86, b.grips[1][1], b.grips[1][2]], plus(b.grips[1], [0.05, 0, 0]), 0.015));
    const mid = middle(b.grips[0], b.grips[1]);
    push(rod('hold', 'steel', [-0.3, mid[1], mid[2]], [0.3, mid[1], mid[2]], 0.015));
  }

  /** Benches, boxes and machines. */
  private stands(push: (piece: Piece) => void, j: Joints, shapes: Shape[], stance: Stance, b: Bones, put: (p: Pt, x?: number) => Vec3, t: number): void {
    const { way, front } = this;
    const { extra } = way;
    if (extra === 'wall') return push(slab('wall', 'pad', [0, 0.85, stance.hip[2] - 0.16], [1.5, 1.7, 0.08]));
    if (extra === 'dip') {
      for (const at of [0, 1] as const) {
        const g = b.grips[at];
        push(rod(`rail${at}`, 'steel', [g[0], g[1], g[2] - 0.2], [g[0], g[1], g[2] + 0.2], 0.018));
        push(rod(`up${at}`, 'post', [g[0] * 1.35, 0, g[2] + 0.2], [g[0], g[1], g[2] + 0.2], 0.022));
      }
    }
    if (extra === 'erg') {
      push(slab('rail', 'steel', [0, stance.hip[1] - 0.19, 0.13], [0.05, 0.05, 2.05]));
      push(slab('seat', 'dark', [0, stance.hip[1] - 0.125, stance.hip[2]], [0.3, 0.05, 0.24]));
      push({ key: 'fan', kind: 'wheel', own: matrix([1, 0, 0], [0, 1.25, 0], [0, 0, 1.25], [0, 0.36, 1.26]) });
      const mid = middle(b.grips[0], b.grips[1]);
      push(rod('chain', 'cord', [0, 0.6, 1.14], mid, 0.004));
      for (const z of [-0.82, 1.06]) push(slab(`leg${z}`, 'dark', [0, 0.08, z], [0.4, 0.16, 0.05]));
      for (const at of [0, 1] as const) push(slab(`plate${at}`, 'dark', plus(b.ankles[at], b.toeWays[at], 0.03), [0.11, 0.3, 0.02], -0.75));
      return;
    }
    if (extra === 'bike') return this.bike(push, b, stance, t);
    if (extra === 'sled') {
      const [l, r] = b.grips;
      for (const [k, g] of [l, r].entries()) push(rod(`push${k}`, 'steel', [g[0], 0.12, g[2]], [g[0], g[1] + 0.09, g[2]], 0.02));
      push(slab('sled', 'dark', [0, 0.06, l[2] + 0.18], [0.62, 0.1, 0.85]));
      push({ key: 'load', kind: 'plate', own: matrix([0, 1.6, 0], [-1, 0, 0], [0, 0, 1], [0, 0.16, l[2] + 0.28]) });
      push({ key: 'load2', kind: 'plate', own: matrix([0, 1.6, 0], [-1, 0, 0], [0, 0, 1], [0, 0.24, l[2] + 0.28]) });
      return;
    }
    if (extra === 'press') {
      const mid = middle(b.ankles[0], b.ankles[1]);
      const way45 = normalise([0, 1, 1]);
      const face_ = plus(mid, way45, 0.1 + (this.id === 'leg-press-calf' ? 0.075 * t : 0));
      push({ ...board('foot', face_, [0.62, 0.05, 0.5], way45, [0, -Math.SQRT1_2, Math.SQRT1_2]), kind: 'dark' });
      for (const x of [0.36, -0.36]) push(rod(`rail${x}`, 'steel', [x, 0.12, -0.05], [x, 1.55, 1.38], 0.022));
      for (const x of [0.44, -0.44]) push({ key: `disc${x}`, kind: 'plateSmall', own: matrix([1.3, 0, 0], [0, 0.85, 0], [0, 0, 0.85], plus([x, face_[1], face_[2]], way45, 0.17)) });
      // The seat, against its back.
      const back = plus(plus(stance.hip, stance.up, 0.27), stance.front, -0.145);
      push(board('back', back, [0.42, 0.08, 0.72], stance.front, stance.up));
      push(slab('seat', 'pad', plus(stance.hip, [0, -0.14, 0.1]), [0.42, 0.07, 0.3], 0.35));
      push(slab('under', 'dark', [0, 0.05, stance.hip[2] - 0.05], [0.5, 0.1, 0.7]));
      return;
    }
    if (extra === 'belt') {
      push(slab('belt', 'dark', [0, BELT - 0.045, 0], [0.62, 0.09, 1.7], Math.atan(this.climb)));
      for (const x of [0.36, -0.36]) push(rod(`up${x}`, 'post', [x, 0, 0.82], [x, 1.18, 0.7], 0.02));
      push(slab('desk', 'dark', [0, 1.2, 0.69], [0.76, 0.2, 0.05], -0.5));
      return;
    }
    if (way.step && !this.id.startsWith('seated')) {
      const toe = middle(b.toes[0], b.toes[1]);
      push(slab('step', 'dark', [0, way.step / 2, toe[2] - 0.02], [0.6, way.step, 0.26]));
      if (!shapes.some((shape) => shape.k === 'box' && shape.tone === 'frame' && shape.w > 11)) return;
    }

    // The drawing's own benches, pads and boxes.
    let n = 0;
    for (const shape of shapes) {
      if (shape.tone !== 'frame') continue;
      const key = `stand${n}`;
      n += 1;
      if (shape.k === 'box') {
        const [w, h] = [shape.w * UNIT, shape.h * UNIT];
        const c = put(shape.c);
        const top = c[1] + h / 2;
        const bench = shape.h === 2.8;
        if (front) {
          // A bench the upper ankle lies on, the lower leg under it.
          const ankle = b.ankles[0][1] > b.ankles[1][1] ? b.ankles[0] : b.ankles[1];
          const under = ankle[1] - 0.05;
          push(slab(key, 'pad', [ankle[0] + 0.02, under - 0.03, 0], [0.34, 0.06, 0.62]));
          for (const z of [-1, 1]) push(slab(`${key}leg${z}`, 'dark', [ankle[0] + 0.02, (under - 0.06) / 2, z * 0.26], [0.26, under - 0.06, 0.04]));
        } else if (bench) {
          const thick = 0.07;
          const x = way.seat ?? 0;
          push(slab(key, 'pad', [x, top - thick / 2, c[2]], [0.3, thick, w]));
          for (const z of [-1, 1]) {
            push(slab(`${key}leg${z}`, 'dark', [x, (top - thick) / 2, c[2] + z * (w / 2 - 0.12)], [0.06, top - thick, 0.05]));
            push(slab(`${key}foot${z}`, 'dark', [x, 0.02, c[2] + z * (w / 2 - 0.12)], [0.36, 0.04, 0.06]));
          }
        } else if (shape.h > 4 || c[1] - h / 2 < 0.12) push(slab(key, 'pad', [0, top / 2, c[2]], [this.id === 'cable-row' ? 0.36 : 0.5, top, w]));
        else push(slab(key, 'pad', [0, c[1], c[2]], [0.42, h, w]));
      } else if (shape.k === 'line' && shape.w >= 2.8 && !front) {
        // A pad on a slope: a bench's back.
        const [p, q] = [put(shape.pts[0]!), put(shape.pts[shape.pts.length - 1]!)];
        const way_ = normalise(sub(q, p));
        const square: Vec3 = [0, way_[2], -way_[1]];
        push(board(key, middle(p, q), [0.3, 0.07, far(p, q) + 0.06], square, way_));
      } else if (shape.k === 'line' && shape.w > 1.35 && shape.w < 1.8 && !front && way.hold !== 'smith') {
        const [p, q] = [put(shape.pts[0]!), put(shape.pts[shape.pts.length - 1]!)];
        const isBenchLeg = shapes.some((other) => other.k === 'box' && other.h === 2.8);
        if (isBenchLeg) continue;
        const [lowEnd, highEnd] = p[1] < q[1] ? [p, q] : [q, p];
        push(rod(key, 'post', [0, 0, lowEnd[2]], [0, highEnd[1], highEnd[2]], 0.028));
        push(slab(`${key}foot`, 'dark', [0, 0.02, lowEnd[2]], [0.42, 0.04, 0.06]));
      }
    }
  }

  private bike(push: (piece: Piece) => void, b: Bones, stance: Stance, t: number): void {
    const crank = put0([21.5, 35.5], this.down);
    const at = (p: Pt) => put0(p, this.down);
    push({ key: 'fly', kind: 'wheel', own: matrix([1, 0, 0], [0, 1.6, 0], [0, 0, 1.6], at([37, 34])) });
    const seat: Vec3 = [0, stance.hip[1] - 0.13, stance.hip[2] - 0.02];
    push(slab('seat', 'dark', seat, [0.17, 0.06, 0.28]));
    const bars = middle(b.grips[0], b.grips[1]);
    push(rod('bars', 'dark', [-0.25, bars[1], bars[2]], [0.25, bars[1], bars[2]], 0.017));
    const low = at([21.5, 36]);
    push(rod('tube1', 'post', plus(seat, [0, -0.03, 0]), low, 0.024));
    push(rod('tube2', 'post', low, at([37, 34]), 0.022));
    push(rod('tube3', 'post', low, plus(bars, [0, -0.2, 0.08]), 0.026));
    push(rod('tube4', 'post', plus(bars, [0, -0.2, 0.08]), bars, 0.02));
    push(rod('tube5', 'post', plus(bars, [0, -0.2, 0.08]), at([37, 34]), 0.022));
    push(slab('foot1', 'dark', [0, 0.02, low[2] - 0.3], [0.5, 0.04, 0.07]));
    push(slab('foot2', 'dark', [0, 0.02, at([40, 34])[2]], [0.5, 0.04, 0.07]));
    push(rod('stay', 'post', low, [0, 0.03, low[2] - 0.3], 0.022));
    push(rod('stay2', 'post', at([37, 34]), [0, 0.03, at([40, 34])[2]], 0.022));
    void t;
    const drop = (at_: 0 | 1): Vec3 => plus(b.ankles[at_], [0, -0.09, 0.05]);
    const hub = by(plus(drop(0), drop(1)), 0.5);
    void crank;
    push(rod('axle', 'steel', [-0.075, hub[1], hub[2]], [0.075, hub[1], hub[2]], 0.022));
    for (const k of [0, 1] as const) {
      const p = drop(k);
      const x = k === 0 ? 0.07 : -0.07;
      push(rod(`crank${k}`, 'steel', [x, hub[1], hub[2]], [x, p[1], p[2]], 0.012));
      push(slab(`pedal${k}`, 'dark', p, [0.1, 0.022, 0.08]));
    }
  }
}

const put0 = (p: Pt, down: number): Vec3 => {
  const [x, y, z] = side(p);
  return [x, y - down, z];
};

/** Muscles you see from behind. */
const BEHIND: readonly Muscle[] = ['upper-back', 'lower-back', 'gluteal', 'hamstring', 'trapezius', 'calves'];

export interface Framing {
  target: Vec3;
  /** What has to be in the picture through the whole rep. */
  fit: Vec3[];
  yaw: number;
}

/** Where to look at a movement from: all of it in the picture, and the muscles it works on your side. */
export function framing(move: Move, primary: readonly Muscle[]): Framing {
  const points: Vec3[] = [];
  let lying = true;
  for (const t of [0, 0.5, 1]) {
    const { bones: b, kit } = move.at(t);
    const crown = plus(b.head, normalise(sub(b.head, b.chest)), 0.13);
    points.push(...b.toes, ...b.ankles, ...b.knees, ...b.grips, ...b.elbows, ...b.shoulders, b.hip, crown);
    if (Math.abs(normalise(sub(b.chest, b.hip))[1]) > 0.75) lying = false;
    for (const { kind, key, own } of kit) {
      const half = kind === 'plate' || kind === 'plateSmall' ? 0.2 : kind === 'bell' ? 0.1 : key === 'foot' || key === 'fly' || key === 'fan' ? 0.25 : 0;
      const [x, y, z] = [own[12]!, own[13]!, own[14]!];
      if (half) points.push([x, y + half, z + half], [x, Math.max(0, y - half), z - half]);
      if (kind === 'bar') points.push([x + 0.62, y, z], [x - 0.62, y, z]);
    }
  }
  const low = [0, 1, 2].map((k) => Math.min(...points.map((p) => p[k]!)));
  const high = [0, 1, 2].map((k) => Math.max(...points.map((p) => p[k]!)));
  const target = low.map((value, k) => (value + high[k]!) / 2) as unknown as Vec3;
  const behind = !lying && primary.length > 0 && primary.every((muscle) => BEHIND.includes(muscle));
  const yaw = move.way.view ?? (move.front ? (behind ? Math.PI + 0.45 : 0.45) : behind ? -2.05 : -0.95);
  return { target, fit: points, yaw };
}

const known = new Map<string, Move | null>();
/** An exercise's movement in the round, or null for one GymGO doesn't draw. */
export function moveOf(given: string): Move | null {
  const exerciseId = drawnAs(given);
  let move = known.get(exerciseId);
  if (move === undefined) known.set(exerciseId, (move = exerciseRep(exerciseId, 0) ? new Move(exerciseId) : null));
  return move;
}
