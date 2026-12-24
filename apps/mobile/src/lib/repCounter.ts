/**
 * Counts reps from where the camera sees your joints (components/RepCamera):
 * the angle of the joint that does the most in an exercise, watched as it
 * bends and straightens. There and back again is one rep.
 *
 * It learns the size of your reps as you go, so a short rep and a deep one
 * both count, and a fidget doesn't. Walking up to the bar and away from it
 * bends your knees too, so nothing counts until you've stood still, and a
 * "rep" that carried you across the picture isn't one.
 *
 * No React Native here, so it is unit-tested in Node.
 */

export type Joint = 'elbow' | 'knee' | 'hip' | 'shoulder';
type Part = keyof typeof POINT;
/**
 * What's watched: how far a joint is bent, or how high one part is above
 * another. Heights are what a camera sees best, so they're used where the
 * movement goes up and down; angles where it doesn't.
 */
export type Measure = Joint | readonly [above: Part, below: Part];

/** A joint as the camera has it: across and down the picture (in the same unit), in metres round the hips, and how sure it is. */
export interface Spot {
  x: number;
  y: number;
  /** Metres from the middle of the hips; what the model makes of the depth. */
  at: readonly [number, number, number];
  seen: number;
}
/** The points used, numbered as the pose model numbers them, minus 11 (its first eleven are the face). */
export const POINT = { shoulder: [0, 1], elbow: [2, 3], wrist: [4, 5], hip: [12, 13], knee: [14, 15], ankle: [16, 17] } as const;
export type Body = readonly Spot[];

const PARTS: Record<Joint, readonly [keyof typeof POINT, keyof typeof POINT, keyof typeof POINT]> = {
  elbow: ['shoulder', 'elbow', 'wrist'],
  knee: ['hip', 'knee', 'ankle'],
  hip: ['shoulder', 'hip', 'knee'],
  shoulder: ['hip', 'shoulder', 'elbow'],
};

/** The angle at `b`, in degrees. */
function angle(a: readonly number[], b: readonly number[], c: readonly number[]): number {
  let dot = 0;
  let one = 0;
  let two = 0;
  for (let k = 0; k < b.length; k += 1) {
    const u = a[k]! - b[k]!;
    const v = c[k]! - b[k]!;
    dot += u * v;
    one += u * u;
    two += v * v;
  }
  return (Math.acos(Math.max(-1, Math.min(1, dot / Math.sqrt(one * two || 1e-9)))) * 180) / Math.PI;
}

/** Below this the camera is guessing where a joint is: it takes this to start. */
export const SURE = 0.5;
/** Without you for this long, it looks for you again: long enough for a bar or a rack to be in the way at the top of a lift. */
const LOST_MS = 4000;

/** A joint's angle now, from the side it sees best (or both, when it sees both), and how sure it is. */
export function jointAngle(body: Body, joint: Joint): { degrees: number; seen: number } {
  const sides = ([0, 1] as const).map((side) => {
    const [a, b, c] = PARTS[joint].map((part) => body[POINT[part][side]]!) as [Spot, Spot, Spot];
    return { degrees: angle(a.at, b.at, c.at), seen: Math.min(a.seen, b.seen, c.seen) };
  }) as [{ degrees: number; seen: number }, { degrees: number; seen: number }];
  return either(sides);
}

interface Place {
  x: number;
  y: number;
  torso: number;
}

/** A fifth of a metre up or down counts like 40 degrees. */
const PER_METRE = 200;

/** Pixels (or whatever `x` and `y` are in) to a metre, from how big the body is in the picture and in the model's metres. */
export function scaleOf(body: Body): number {
  let [px, m] = [0, 0];
  const n = body.length;
  const mean = [0, 0, 0, 0];
  for (const spot of body) [spot.x, spot.y, spot.at[0], spot.at[1]].forEach((value, k) => (mean[k]! += value / n));
  for (const spot of body) {
    px += (spot.x - mean[0]!) ** 2 + (spot.y - mean[1]!) ** 2;
    m += (spot.at[0] - mean[2]!) ** 2 + (spot.at[1] - mean[3]!) ** 2;
  }
  return Math.sqrt(px / (m || 1e-9));
}

/** A measure now, in degrees or as good as, and how sure the camera is of it. */
export function reading(body: Body, measure: Measure): { degrees: number; seen: number } {
  if (typeof measure === 'string') return jointAngle(body, measure);
  const scale = scaleOf(body);
  const sides = ([0, 1] as const).map((side) => {
    const [a, b] = measure.map((part) => body[POINT[part][side]]!) as [Spot, Spot];
    return { degrees: ((b.y - a.y) / scale) * PER_METRE, seen: Math.min(a.seen, b.seen) };
  }) as [{ degrees: number; seen: number }, { degrees: number; seen: number }];
  return either(sides);
}

/** Both sides as one, leaning to the one it sees better. */
function either([left, right]: readonly [{ degrees: number; seen: number }, { degrees: number; seen: number }]) {
  const [w, v] = [left.seen ** 4, right.seen ** 4];
  return { degrees: (left.degrees * w + right.degrees * v) / (w + v || 1e-9), seen: Math.max(left.seen, right.seen) };
}

export interface Rep {
  /** Milliseconds: when it set off, when it turned round, when it was back. */
  from: number;
  turn: number;
  to: number;
  /** How far the joint moved, in degrees. */
  range: number;
}

export type Watching =
  /** Not all of what it needs is in the picture. */
  | 'looking'
  /** It can see you; waiting for you to be still. */
  | 'settling'
  | 'counting';

export interface CounterState {
  watching: Watching;
  reps: Rep[];
  /** How far into a rep you are, 0 to 1. */
  depth: number;
  /** When you last moved. */
  movedAt: number;
}

/** The least a joint moves in a rep, in degrees, whatever your reps are like. */
const LEAST = 24;
/** Of your usual rep, the least that counts as one. */
const SHARE = 0.45;
/** Still for this long, and it starts. */
const STILL_MS = 700;
const STILL_DEGREES = 12;
/** Of your height from shoulders to hips: moving further than this across the picture in a rep is walking. */
const WALKED = 0.75;
/** And this much in the time it takes to be still is on the move, whatever your knees are doing. */
const DRIFT = 0.3;
/** Within this of where it started, in degrees, a rep hasn't set off. */
const NEAR = 7;
/** Quicker than this, there and back, is a flicker. */
const QUICKEST_MS = 380;

export class RepCounter {
  readonly reps: Rep[] = [];
  watching: Watching = 'looking';
  movedAt = 0;
  private smooth: number | null = null;
  private last = 0;
  private lost = 0;
  /** The last second or so of angles, to tell when you're still. */
  private recent: Array<{ ms: number; degrees: number; place: Place }> = [];
  /** Where a rep starts from and the furthest it's gone, each with when; `out` while you're on one. */
  private home = 0;
  private homeAt = 0;
  private far = 0;
  private farAt = 0;
  private out = false;
  private spot: Place | null = null;

  /** `bends`: the way the joint goes first, 1 as a rep opens it and -1 as it closes it (a squat, a curl). */
  constructor(
    private readonly measure: Measure,
    private readonly bends: 1 | -1,
  ) {}

  /** The size of a rep so far: the middle one of the last few. */
  private usual(): number {
    const sizes = this.reps.slice(-5).map((rep) => rep.range).sort((a, b) => a - b);
    return sizes[Math.floor(sizes.length / 2)] ?? 0;
  }
  private get least(): number {
    return Math.max(LEAST, this.usual() * SHARE);
  }

  /**
   * What the camera sees now. True when that finished a rep. A guess at a joint it can't see is never followed (they
   * wobble enough to look like reps): it holds its place until it can see again.
   */
  see(body: Body | null, ms: number): boolean {
    const now = body ? reading(body, this.measure) : null;
    if (!body || !now || now.seen < SURE) {
      if (this.watching !== 'looking' && ms - this.lost > LOST_MS) this.reset('looking');
      if (this.watching === 'looking') this.lost = ms;
      return false;
    }
    this.lost = ms;
    if (this.watching === 'looking') this.reset('settling');
    // Settles a jittery reading without lagging a quick rep: about a tenth of a second.
    const gap = Math.max(1, ms - this.last);
    this.last = ms;
    this.smooth = this.smooth === null ? now.degrees : this.smooth + (now.degrees - this.smooth) * (1 - Math.exp(-gap / 90));
    const at = this.smooth;
    this.recent.push({ ms, degrees: at, place: where(body) });
    while (this.recent.length > 2 && ms - this.recent[0]!.ms > STILL_MS) this.recent.shift();
    const values = this.recent.map((item) => item.degrees);
    const moving = Math.max(...values) - Math.min(...values) > STILL_DEGREES;
    if (moving) this.movedAt = ms;

    if (this.watching === 'settling') {
      if (moving || ms - this.recent[0]!.ms < STILL_MS * 0.8 || apart(this.recent[0]!.place, where(body)) > DRIFT) return false;
      this.watching = 'counting';
      this.movedAt = ms;
      this.start(at, ms, body);
      return false;
    }
    return this.follow(at, ms, body);
  }

  private reset(to: Watching): void {
    this.watching = to;
    this.recent = [];
    this.out = false;
    this.smooth = to === 'looking' ? null : this.smooth;
  }

  private start(now: number, ms: number, body: Body): void {
    this.home = now;
    this.homeAt = ms;
    this.out = false;
    this.spot = where(body);
  }

  private follow(now: number, ms: number, body: Body): boolean {
    if (!this.out) {
      const gone = (now - this.home) * this.bends;
      // Further back than it started: that's where the next one starts from.
      if (gone < 0) this.home = now;
      if (gone < NEAR) {
        this.homeAt = ms;
        this.spot = where(body);
      }
      if (gone < this.least) return false;
      this.out = true;
      this.far = now;
      this.farAt = ms;
      return false;
    }
    if ((now - this.far) * this.bends > 0) {
      this.far = now;
      this.farAt = ms;
      return false;
    }
    const range = Math.abs(this.far - this.home);
    // Most of the way back is a rep done: counted there, so the number changes as you finish it.
    if (Math.abs(this.far - now) < range * 0.7) return false;
    const rep: Rep = { from: this.homeAt, turn: this.farAt, to: ms, range };
    const walked = this.walked(where(body));
    this.start(now, ms, body);
    if (walked || rep.to - rep.from < QUICKEST_MS) return false;
    this.reps.push(rep);
    return true;
  }

  private walked(now: Place): boolean {
    const was = this.spot;
    return was !== null && (apart(was, now) > WALKED || Math.abs(now.torso / (was.torso || 1) - 1) > 0.45);
  }

  get state(): CounterState {
    const usual = this.usual() || 70;
    return { watching: this.watching, reps: this.reps, depth: this.watching !== 'counting' || this.smooth === null ? 0 : Math.max(0, Math.min(1, ((this.smooth - this.home) * this.bends) / usual)), movedAt: this.movedAt };
  }
}

/** How far across the picture from one place to another, in lengths of your trunk. */
const apart = (from: Place, to: Place) => Math.hypot(to.x - from.x, to.y - from.y) / (from.torso || 1);

/** Where you are in the picture, and how big. */
function where(body: Body): Place {
  const [a, b, c, d] = [POINT.shoulder[0], POINT.shoulder[1], POINT.hip[0], POINT.hip[1]].map((at) => body[at]!) as [Spot, Spot, Spot, Spot];
  const shoulders = [(a.x + b.x) / 2, (a.y + b.y) / 2] as const;
  const hips = [(c.x + d.x) / 2, (c.y + d.y) / 2] as const;
  return { x: hips[0], y: hips[1], torso: Math.hypot(shoulders[0] - hips[0], shoulders[1] - hips[1]) };
}
