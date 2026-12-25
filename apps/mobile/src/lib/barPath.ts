/**
 * The line the weight draws on each rep (GymGO Pro), from where the camera saw
 * your hands, or your shoulders under a squat's bar, while it counted
 * (components/RepCamera.web.tsx).
 *
 * Distances are in metres, from how big you are in the picture. That makes
 * them about right, not exact (mostly within a quarter, against movements
 * whose size is known), and too rough to time a bar's speed by. The camera
 * only sees across and up and down: a phone at your side sees the bar drift
 * forward, one in front of you sees it drift left and right.
 *
 * No React Native here, so it is unit-tested in Node.
 */

import { POINT, SURE, scaleOf, type Body, type Rep } from './repCounter';

/**
 * The lifts it draws, and what to follow on each. The bar of a squat sits on
 * your shoulders, and your hands are behind your head or under your chin where
 * the camera loses them: there it follows the shoulders. Not curls and raises,
 * whose path is meant to be an arc; and on a pull-up or a push-up nothing in
 * your hands moves.
 */
const FOLLOWS: Record<string, 'wrist' | 'shoulder'> = {
  'back-squat': 'shoulder', 'front-squat': 'shoulder', 'goblet-squat': 'shoulder',
  'split-squat': 'wrist', deadlift: 'wrist', 'sumo-deadlift': 'wrist', rdl: 'wrist', ohp: 'wrist', 'db-shoulder': 'wrist', 'arnold-press': 'wrist',
  'bench-press': 'wrist', 'db-bench': 'wrist', 'close-grip': 'wrist', 'incline-bench': 'wrist', 'incline-db': 'wrist', pulldown: 'wrist',
};
export const drawsPath = (exerciseId: string): boolean => Object.hasOwn(FOLLOWS, exerciseId);

interface Hand {
  x: number;
  y: number;
  seen: number;
}
/** Both hands (or shoulders) in one picture: across and down, in its pixels, and how many of those make a metre. */
export interface HandFrame {
  ms: number;
  hands: readonly [Hand, Hand];
  scale: number;
}

export function handsIn(body: Body, ms: number, exerciseId: string): HandFrame {
  const part = POINT[FOLLOWS[exerciseId] ?? 'wrist'];
  const at = (side: 0 | 1): Hand => {
    const { x, y, seen } = body[part[side]]!;
    return { x, y, seen };
  };
  return { ms, hands: [at(0), at(1)], scale: scaleOf(body) };
}

export interface PathPoint {
  /** Metres from where the rep began: across the picture, and up. */
  x: number;
  y: number;
  ms: number;
}
export interface RepPath {
  points: PathPoint[];
  /** Where in `points` it turned round. */
  turn: number;
  /** How far up and down it went, and how far it strayed sideways, in cm. */
  height: number;
  drift: number;
}

const middle = (values: readonly number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;

/** Which to follow for the whole set, so the line never jumps from hand to hand: both, or the one it sees better. */
function followed(frames: readonly HandFrame[]): (frame: HandFrame) => readonly [number, number] | null {
  const clear = ([0, 1] as const).map((side) => frames.filter((frame) => frame.hands[side].seen >= SURE).length / Math.max(1, frames.length)) as [number, number];
  if (Math.min(...clear) >= 0.8)
    return ({ hands: [a, b] }) => (Math.min(a.seen, b.seen) >= SURE ? [(a.x + b.x) / 2, (a.y + b.y) / 2] : null);
  const side = clear[0] >= clear[1] ? 0 : 1;
  return ({ hands }) => (hands[side].seen >= SURE ? [hands[side].x, hands[side].y] : null);
}

/** The path of each rep; null for one it lost sight of your hands in. */
export function repPaths(frames: readonly HandFrame[], reps: readonly Rep[]): Array<RepPath | null> {
  const scale = middle(frames.map((frame) => frame.scale));
  if (!(scale > 0)) return reps.map(() => null);
  const pick = followed(frames);
  const seen = frames.flatMap((frame) => {
    const at = pick(frame);
    return at ? [{ ms: frame.ms, x: at[0] / scale, y: -at[1] / scale }] : [];
  });
  // The model wobbles by a centimetre from one picture to the next: each point is averaged with the ones either side.
  const still = seen.map((point) => {
    // Sideways it moves slowly, so it can be averaged over longer without losing anything.
    const smooth = (reach: number, of: 'x' | 'y') => {
      const near = seen.filter((other) => Math.abs(other.ms - point.ms) <= reach);
      return near.reduce((sum, p) => sum + p[of], 0) / near.length;
    };
    return { ms: point.ms, x: smooth(90, 'x'), y: smooth(45, 'y') };
  });
  return reps.map((rep) => {
    const mine = still.filter((point) => point.ms >= rep.from && point.ms <= rep.to);
    if (mine.length < 6) return null;
    const gaps = mine.slice(1).map((point, k) => point.ms - mine[k]!.ms);
    if (Math.max(...gaps) > Math.max(400, (rep.to - rep.from) * 0.4)) return null;
    const from = mine[0]!;
    const points = mine.map((point) => ({ ms: point.ms, x: point.x - from.x, y: point.y - from.y }));
    const turn = points.reduce((best, point, k) => (Math.abs(point.ms - rep.turn) < Math.abs(points[best]!.ms - rep.turn) ? k : best), 0);
    const [xs, ys] = [points.map((point) => point.x), points.map((point) => point.y)];
    const height = Math.max(...ys) - Math.min(...ys);
    return { points, turn, height: height * 100, drift: (Math.max(...xs) - Math.min(...xs)) * 100 };
  });
}

const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);

/** To 5 cm (or 2 inches), which is about as well as it can tell: "about 45 cm", "under 5 cm". */
export function about(cm: number, inches = false): string {
  const [step, unit, value] = inches ? [2, 'in', cm / 2.54] : [5, 'cm', cm];
  return value < step * 0.8 ? `under ${step} ${unit}` : `about ${Math.max(step, Math.round(value / step) * step)} ${unit}`;
}

/** What the paths say of the set: whether they're alike, and the one that isn't. */
export function pathNote(paths: ReadonlyArray<RepPath | null>, inches = false): string | null {
  const seen = paths.flatMap((path, k) => (path ? [{ ...path, rep: k + 1 }] : []));
  if (seen.length < 3) return null;
  const widest = seen.reduce((most, path) => (path.drift > most.drift ? path : most));
  const rest = mean(seen.filter((path) => path !== widest).map((path) => path.drift));
  // Only when it's well past what the camera's own wobble could be.
  if (widest.drift >= rest * 1.8 && widest.drift - rest >= 6) return `Rep ${widest.rep} strayed furthest, ${about(widest.drift, inches)} across. The others were ${about(rest, inches)}.`;
  return seen.every((path) => Math.abs(path.drift - mean(seen.map((item) => item.drift))) < 6) ? 'Your path stayed much the same from rep to rep.' : null;
}
