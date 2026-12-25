/**
 * The exercises the camera can count (lib/repCounter.ts): what to watch in
 * each, which way it goes first, and where to put the phone. Only movements
 * big enough to see: no calf raises, shrugs or holds.
 *
 * Each was tried through the real pose model on GymGO's own 3D athlete, from
 * three sides, five reps at uneven speeds and depths, and had to come out
 * right from at least two.
 */

import type { Measure } from './repCounter';

export interface Filmed {
  measure: Measure;
  /** 1 when the measure grows first in a rep (hands going up), -1 when it shrinks (hips going down). */
  bends: 1 | -1;
  /** Which half is the hard one: lifting comes first in a curl, second in a squat. */
  lift: 'first' | 'second';
  /** On the floor or a bench, so the phone goes low. */
  low?: true;
}

const way = (measure: Measure, bends: 1 | -1, lift: Filmed['lift'], low?: true): Filmed => ({ measure, bends, lift, ...(low ? { low } : {}) });

const SQUAT = way(['hip', 'ankle'], -1, 'second');
const CURL = way(['wrist', 'elbow'], 1, 'first');
const PRESS = way(['wrist', 'shoulder'], 1, 'first');
const RAISE = way(['wrist', 'hip'], 1, 'first');
/** The hips open and close: seen even when plates hide your feet. */
const HINGE = way('hip', -1, 'second');
const BENCH = way(['elbow', 'shoulder'], -1, 'second', true);
const PULL = way(['shoulder', 'wrist'], 1, 'first');

export const FILMED: Record<string, Filmed> = {
  'air-squat': SQUAT,
  'back-squat': SQUAT,
  'front-squat': SQUAT,
  'goblet-squat': SQUAT,
  'split-squat': SQUAT,
  deadlift: { ...HINGE, bends: 1, lift: 'first' },
  'sumo-deadlift': { ...HINGE, bends: 1, lift: 'first' },
  rdl: HINGE,
  'good-morning': HINGE,
  'push-up': way(['shoulder', 'wrist'], -1, 'second', true),
  'bench-dip': way(['shoulder', 'wrist'], -1, 'second', true),
  'db-curl': CURL,
  'bb-curl': CURL,
  'hammer-curl': CURL,
  'cable-curl': CURL,
  'incline-curl': CURL,
  'concentration-curl': CURL,
  ohp: PRESS,
  'db-shoulder': PRESS,
  'arnold-press': PRESS,
  'overhead-ext': PRESS,
  'lateral-raise': RAISE,
  'front-raise': RAISE,
  'upright-row': RAISE,
  'jumping-jack': RAISE,
  'db-swing': RAISE,
  'pull-up': PULL,
  'chin-up': PULL,
  'inverted-row': way(['shoulder', 'wrist'], 1, 'first', true),
  pulldown: way(['wrist', 'shoulder'], -1, 'first'),
  'straight-arm-pulldown': way(['wrist', 'shoulder'], -1, 'first'),
  pushdown: way(['wrist', 'elbow'], -1, 'first'),
  'db-row': PRESS,
  'bench-press': BENCH,
  'db-bench': BENCH,
  'close-grip': way(['wrist', 'shoulder'], -1, 'second', true),
  'incline-db': BENCH,
  'incline-bench': BENCH,
  'glute-bridge': way(['hip', 'ankle'], 1, 'first', true),
  'hip-thrust': way(['hip', 'ankle'], 1, 'first', true),
  'hanging-knee': way(['knee', 'hip'], 1, 'first'),
  'cable-row': way('shoulder', -1, 'first'),
};

/** Own exercises that borrow a drawing don't count: theirs may move another way. */
export const filmed = (exerciseId: string): Filmed | null => (Object.prototype.hasOwnProperty.call(FILMED, exerciseId) ? FILMED[exerciseId]! : null);
