import { describe, expect, it } from 'vitest';
import { FILMED, filmed } from './filmable';
import { RepCounter, reading, type Spot } from './repCounter';
import { moveOf } from './solid/moves';
import type { Vec3 } from './solid/matrix';
import { EXERCISES } from './workout';

/** GymGO's athlete at a point in a rep, as a camera `yaw` round from its front would have it: 200 pixels to a metre. */
function seenAt(id: string, t: number, yaw: number, { x = 0, size = 1, seen = 0.95 } = {}): Spot[] {
  const { bones: b } = moveOf(id)!.at(t);
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  // The points counting doesn't use (fingers, toes) are left at the hips.
  const spots: Spot[] = Array.from({ length: 22 }, () => ({ x: 180 + x + (b.hip[0] * c + b.hip[2] * s) * 200 * size, y: 400 - b.hip[1] * 200 * size, at: [0, 0, 0] as const, seen: 0 }));
  const hipAt = (side: 0 | 1): Vec3 => [b.hip[0] + (side === 0 ? 0.09 : -0.09), b.hip[1], b.hip[2]];
  const put = (index: number, [px, py, pz]: Vec3) => {
    const [across, deep] = [px - b.hip[0], pz - b.hip[2]];
    const at: Vec3 = [across * c + deep * s, -(py - b.hip[1]), deep * c - across * s];
    // The picture has the body where it stands; the model's metres are always round the hips.
    spots[index] = { x: 180 + x + (px * c + pz * s) * 200 * size, y: 400 - py * 200 * size, at, seen };
  };
  for (const side of [0, 1] as const) {
    put(side, b.shoulders[side]);
    put(2 + side, b.elbows[side]);
    put(4 + side, b.grips[side]);
    put(12 + side, hipAt(side));
    put(14 + side, b.knees[side]);
    put(16 + side, b.ankles[side]);
  }
  return spots;
}

const ease = (k: number) => k * k * (3 - 2 * k);
/** Which end of the drawing a set starts from: where the measure is as far back as it goes. */
const startOf = (id: string): 0 | 1 => {
  const { measure, bends } = FILMED[id]!;
  const [a, b] = [reading(seenAt(id, 0, 0.6), measure).degrees, reading(seenAt(id, 1, 0.6), measure).degrees];
  return (b - a) * bends > 0 ? 0 : 1;
};

/** A set, 20 pictures a second: still, then reps each as deep as said, then still. */
function* aSet(id: string, depths: number[], yaw = 0.6, more: (ms: number) => object = () => ({})): Generator<[Spot[], number]> {
  const from = startOf(id);
  const parts: Array<[number, number, number]> = [[1500, 0, 0]];
  depths.forEach((deep, k) => parts.push([700 + k * 60, 0, deep], [150, deep, deep], [600 + k * 90, deep, 0], [200, 0, 0]));
  parts.push([1000, 0, 0]);
  let ms = 0;
  for (const [length, a, b] of parts)
    for (let at = 0; at < length; at += 50, ms += 50) {
      const out = a + (b - a) * ease(at / length);
      // A camera's reading is never quite steady.
      const body = seenAt(id, from === 0 ? out : 1 - out, yaw, more(ms)).map((spot, k) => ({ ...spot, x: spot.x + Math.sin(ms * 0.9 + k) * 1.2, y: spot.y + Math.cos(ms * 0.7 + k * 2) * 1.2 }));
      yield [body, ms];
    }
}
const counted = (id: string, set: Iterable<[Spot[] | null, number]>) => {
  const { measure, bends } = FILMED[id]!;
  const counter = new RepCounter(measure, bends);
  for (const [body, ms] of set) counter.see(body, ms);
  return counter;
};

describe('counting reps from what a camera sees', () => {
  it('counts every exercise it offers, from the front, the side and between, reps of uneven depth', () => {
    const wrong: string[] = [];
    for (const id of Object.keys(FILMED)) for (const yaw of [0.1, 0.8, 1.5]) if (counted(id, aSet(id, [1, 0.85, 1, 0.8, 0.95, 1], yaw)).reps.length !== 6) wrong.push(`${id} ${yaw}`);
    expect(wrong).toEqual([]);
    // Two hundred sets of pictures: over five seconds on a computer that's busy with something else.
  }, 30_000);

  it('offers only exercises GymGO has', () => {
    for (const id of Object.keys(FILMED)) expect(EXERCISES.some((exercise) => exercise.id === id), id).toBe(true);
    expect(filmed('toString')).toBeNull();
    expect(filmed('plank')).toBeNull();
  });

  it('times each half of a rep', () => {
    const { reps } = counted('air-squat', aSet('air-squat', [1, 1, 1, 1]));
    expect(reps).toHaveLength(4);
    // Later ones are slower, as they're made to be.
    expect(reps[3]!.to - reps[3]!.turn).toBeGreaterThan(reps[0]!.to - reps[0]!.turn);
    for (const rep of reps) {
      expect(rep.turn).toBeGreaterThan(rep.from);
      expect((rep.turn - rep.from) / 1000).toBeGreaterThan(0.4);
      expect((rep.turn - rep.from) / 1000).toBeLessThan(1.4);
    }
  });

  it('doesn’t count a fidget, or a twitch of the reading', () => {
    expect(counted('air-squat', aSet('air-squat', [0.12, 0.1, 0.14])).reps).toHaveLength(0);
    expect(counted('air-squat', aSet('air-squat', [1, 1, 0.15, 1])).reps).toHaveLength(3);
  });

  it('doesn’t count walking up to the bar, which bends your knees too', () => {
    // Across the picture and towards the camera, knees going as it goes.
    const walk = aSet('air-squat', [0.5, 0.5, 0.5, 0.5], 0.6, (ms) => ({ x: ms * 0.09, size: 1 + ms * 0.00012 }));
    expect(counted('air-squat', walk).reps).toHaveLength(0);
  });

  it('waits until you’re still, and starts again if it loses you', () => {
    const counter = new RepCounter('knee', -1);
    expect(counter.see(null, 0)).toBe(false);
    expect(counter.watching).toBe('looking');
    let ms = 0;
    for (const [body, at] of aSet('air-squat', [1, 1])) counter.see(body, (ms = at));
    expect(counter.watching).toBe('counting');
    expect(counter.reps).toHaveLength(2);
    // Hidden for a moment: still counting. Gone for a while: looking for you, with the count kept.
    counter.see(null, ms + 500);
    expect(counter.watching).toBe('counting');
    counter.see(null, ms + 4500);
    expect(counter.watching).toBe('looking');
    expect(counter.reps).toHaveLength(2);
  });
});
