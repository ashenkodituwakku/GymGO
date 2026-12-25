/**
 * The athlete as a map of its muscles, on a canvas: each one lit as much as
 * it's told, the one picked posed for and turned to. Loaded only when a page
 * shows it (Body3D.web.tsx).
 */

import { BODY_STRIDE, LIT } from '@/lib/solid/athlete';
import type { Vec3 } from '@/lib/solid/matrix';
import { linear } from '@/lib/solid/mesh';
import { AT_EASE, blend, POSES } from '@/lib/solid/poses';
import { stand, type Stance } from '@/lib/solid/skeleton';
import type { Muscle } from '@/lib/workout';
import { bodyOf, PAINT } from './athleteStage';
import { AthleteView } from './athleteView';
import { SolidView } from './view';

const PITCH = 0.06;
const FIT: Vec3[] = [[-0.5, 1.2, 0], [0.5, 1.2, 0], [0, 1.86, 0], [0, -0.03, 0.2], [0, -0.03, -0.2]];
const TARGET: Vec3 = [0, 0.93, 0];

/** The point in the middle of each muscle on each side, by its place in the body's points: where its name goes. */
let middles: Map<number, [number, number]> | null = null;
function middlesOf(points: Float32Array): Map<number, [number, number]> {
  if (middles) return middles;
  middles = new Map();
  const count = points.length / BODY_STRIDE;
  for (let muscle = 1; muscle <= LIT.length; muscle += 1) {
    const pair = [1, -1].map((side) => {
      const mine: number[] = [];
      for (let p = 0; p < count; p += 1) if (points[p * BODY_STRIDE + 6] === muscle && points[p * BODY_STRIDE + 7]! > 0.6 && points[p * BODY_STRIDE]! * side > 0) mine.push(p);
      const mean = [0, 1, 2].map((k) => mine.reduce((sum, p) => sum + points[p * BODY_STRIDE + k]!, 0) / Math.max(1, mine.length));
      let [best, near] = [mine[0] ?? 0, Infinity];
      for (const p of mine) {
        const far = Math.hypot(...[0, 1, 2].map((k) => points[p * BODY_STRIDE + k]! - mean[k]!));
        if (far < near) [best, near] = [p, far];
      }
      return best;
    }) as [number, number];
    middles.set(muscle, pair);
  }
  return middles;
}

export function bodyStage(canvas: HTMLCanvasElement, { calm, dark, proud = false }: { calm: () => boolean; dark: boolean; proud?: boolean }) {
  // How it stands with nothing picked: at ease, or arms up after a workout.
  const home = proud ? { ...POSES.biceps, yaw: AT_EASE.yaw } : AT_EASE;
  const view = new SolidView(canvas, { target: TARGET, fit: FIT, yaw: AT_EASE.yaw, pitch: PITCH, fov: 0.36, pitchMin: -0.25, pitchMax: 0.9 }, { middle: TARGET, reach: 1.2, ground: 0 }, calm);
  const body = bodyOf();
  const athlete = new AthleteView(view.context(), body, PAINT.light);
  view.guest = athlete;
  athlete.fades = 'pixels' in canvas;

  let from: Stance = AT_EASE.stance;
  let to: Stance = home.stance;
  let now: Stance = AT_EASE.stance;
  let along = proud ? 0 : 1;
  /** Turning by itself, a full turn in this many seconds; 0 when it isn't. */
  let turning = 0;
  let levels = new Float32Array(LIT.length + 1);
  let picked: readonly Muscle[] = [];
  let hover = -1;
  /** How bright each muscle should be, all told. */
  const wanted = (at: number) => {
    const muscle = LIT[at - 1]!;
    if (picked.includes(muscle)) return 0.96;
    // With one picked the rest step back, so it's plain which.
    const level = levels[at]! * (picked.length ? 0.4 : 1);
    return hover === at - 1 ? Math.min(0.9, level + 0.34) : level;
  };

  const settle = () => {
    const { turn, shift, bends } = stand(now);
    athlete.flex = bends;
    athlete.turn = turn;
    athlete.shift = shift;
  };
  const move = () =>
    view.animate((seconds) => {
      const all = !Number.isFinite(seconds);
      along = all ? 1 : Math.min(1, along + seconds / 0.62);
      const eased = along < 0.5 ? 4 * along ** 3 : 1 - (-2 * along + 2) ** 3 / 2;
      now = blend(from, to, eased);
      settle();
      let more = along < 1;
      if (turning && !all) {
        view.pose({ by: (seconds * Math.PI * 2) / turning });
        more = true;
      }
      const step = all ? 1 : 1 - Math.exp(-seconds * 8);
      for (let at = 1; at <= LIT.length; at += 1) {
        const goal = wanted(at);
        athlete.glow[at] = athlete.glow[at]! + (goal - athlete.glow[at]!) * step;
        if (Math.abs(goal - athlete.glow[at]!) > 0.004) more = true;
        else athlete.glow[at] = goal;
      }
      return more;
    });

  const paint = (now_: boolean) => {
    const theme = now_ ? 'dark' : 'light';
    athlete.paint = PAINT[theme];
    view.setLook(
      now_
        ? { sky: [0.6, 0.6, 0.72], bounce: [0.3, 0.3, 0.38], shadow: 0.6, key: 1, beside: 0.7 }
        : { sky: [0.6, 0.6, 0.7], bounce: [0.3, 0.3, 0.36], shadow: 0.2, key: 1, beside: 0.7 },
    );
  };
  paint(dark);
  settle();
  view.setParts([]);
  view.turnTo(AT_EASE.yaw, PITCH, { yaw: AT_EASE.yaw - 1.1, pitch: PITCH + 0.08 });

  /** Where a point of the skin is, with the body posed as it is. */
  const skinned = (p: number): Vec3 => {
    const at = p * BODY_STRIDE;
    const [x, y, z] = [body.points[at]!, body.points[at + 1]!, body.points[at + 2]!];
    const out = [0, 0, 0];
    for (let n = 0; n < 3; n += 1) {
      const share = body.points[at + 11 + n]!;
      if (share < 0.01) continue;
      const bone = body.points[at + 8 + n]! * 4;
      const [a, b, c, w] = [0, 1, 2, 3].map((k) => athlete.turn[bone + k]!) as [number, number, number, number];
      const [d, e, f, g] = [0, 1, 2, 3].map((k) => athlete.shift[bone + k]!) as [number, number, number, number];
      const cross = (u: number[], v: number[]) => [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
      const q = [a, b, c];
      const inner = cross(q, [x, y, z]);
      const spun = cross(q, [inner[0]! + w * x, inner[1]! + w * y, inner[2]! + w * z]);
      const moved = cross(q, [d, e, f]);
      [x, y, z].forEach((value, k) => {
        out[k] = out[k]! + share * (value + 2 * spun[k]! + 2 * (w * [d, e, f][k]! - g * q[k]! + moved[k]!));
      });
    }
    return out as unknown as Vec3;
  };

  return {
    /** How brightly each muscle is lit, 0 to 1, and its colour if it has one of its own. */
    light: (of: (muscle: Muscle) => number, hue?: (muscle: Muscle) => string | undefined) => {
      levels = new Float32Array([0, ...LIT.map(of)]);
      athlete.hues = new Map(LIT.flatMap((muscle, at) => {
        const own = hue?.(muscle);
        return own ? [[at + 1, linear(own)] as const] : [];
      }));
      move();
    },
    /** One picked: posed for, faced and named. Or several (to train), with no pose. Or none. */
    choose: (muscles: readonly Muscle[], pose: boolean) => {
      const was = picked;
      picked = muscles;
      const one = pose && muscles.length === 1 ? POSES[muscles[0]!] : null;
      const next = (one ?? home).stance;
      if (next !== to) {
        from = now;
        to = next;
        along = 0;
      }
      if (one) {
        view.face(one.yaw, PITCH);
        view.goTo([0, one.at, 0], one.near ?? 0.74);
      } else if (was.length && pose) {
        view.goTo(null);
        view.face(home.yaw, PITCH);
      }
      move();
    },
    /** Turn slowly round, a full turn in this many seconds; null stops, facing you. */
    spin: (seconds: number | null) => {
      const was = turning;
      turning = seconds ?? 0;
      if (was && !turning) view.face(home.yaw, PITCH);
      move();
    },
    hover: (x: number, y: number) => {
      const { seen, w, h } = view.seeing();
      const at = x < 0 ? -1 : athlete.pick(seen, w, h, x, y, 4);
      if (at === hover) return at >= 0;
      hover = at;
      move();
      return at >= 0;
    },
    under: (x: number, y: number): Muscle | null => {
      const { seen, w, h } = view.seeing();
      return LIT[athlete.pick(seen, w, h, x, y)] ?? null;
    },
    /** Where to write a muscle's name: the middle of it on whichever side is nearer you. */
    label: (muscle: Muscle): { x: number; y: number } | null => {
      const eye = view.eye();
      const near = middlesOf(body.points)
        .get(LIT.indexOf(muscle) + 1)!
        .map(skinned)
        .sort((a, b) => Math.hypot(a[0] - eye[0], a[1] - eye[1], a[2] - eye[2]) - Math.hypot(b[0] - eye[0], b[1] - eye[1], b[2] - eye[2]))[0]!;
      return view.spot(near);
    },
    set onTap(tap: (x: number, y: number) => void) {
      view.onTap = (_from, _way, at) => tap(at.x, at.y);
    },
    set onDrawn(done: () => void) {
      view.onDrawn = done;
    },
    paint,
    picture: () => view.picture(),
    held: () => view.held(),
    destroy: () => view.destroy(),
  };
}

export type BodyStage = ReturnType<typeof bodyStage>;
