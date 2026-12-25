import { describe, expect, it } from 'vitest';
import { DRAWN_EXERCISES, REP_TIMES, type Tempo } from '../exerciseGlyphs';
import { exerciseById } from '../workout';
import { BODY_STRIDE, BONES, LIMB, LIT, sculpt } from './athlete';
import { ATHLETE_BODY } from './athleteBody';
import { pack, unpack } from './athleteFile';
import { pieceMesh } from './kit';
import { sub, type Vec3 } from './matrix';
import { STRIDE } from './mesh';
import { framing, moveOf } from './moves';
import { momentAt, repLength } from './rep';

const length = (a: Vec3, b: Vec3) => Math.hypot(...sub(a, b));
const TIMES = [0, 0.2, 0.4, 0.6, 0.8, 1];

describe('the athlete’s file', () => {
  const bytes = Uint8Array.from(atob(ATHLETE_BODY), (letter) => letter.charCodeAt(0));
  const body = unpack(bytes);
  const count = body.points.length / BODY_STRIDE;

  it('is the athlete as sculpted now (if not, run scripts/athlete-body.mts)', () => {
    const now = pack(sculpt());
    expect(now.length).toBe(bytes.length);
    expect(now.every((byte, at) => byte === bytes[at])).toBe(true);
  }, 30000);

  it('is a whole body, both sides alike, stood on the floor', () => {
    let [low, high, left, right] = [9, -9, 0, 0];
    for (let p = 0; p < count; p += 1) {
      const [x, y] = [body.points[p * BODY_STRIDE]!, body.points[p * BODY_STRIDE + 1]!];
      low = Math.min(low, y);
      high = Math.max(high, y);
      if (x > 0) left += 1;
      else right += 1;
    }
    expect(left).toBe(right);
    expect(low).toBeGreaterThan(-0.01);
    expect(low).toBeLessThan(0.01);
    expect(high).toBeGreaterThan(1.7);
    expect(high).toBeLessThan(1.9);
  });

  it('has a closed skin, every point carried by its own side’s bones', () => {
    const edges = new Map<string, number>();
    for (let t = 0; t < body.index.length; t += 3)
      for (let k = 0; k < 3; k += 1) {
        const [a, b] = [body.index[t + k]!, body.index[t + ((k + 1) % 3)]!];
        expect(a).toBeLessThan(count);
        edges.set(a < b ? `${a} ${b}` : `${b} ${a}`, (edges.get(a < b ? `${a} ${b}` : `${b} ${a}`) ?? 0) + 1);
      }
    expect([...edges.values()].filter((n) => n !== 2).length).toBe(0);
    for (let p = 0; p < count; p += 1) {
      const at = p * BODY_STRIDE;
      const shares = [11, 12, 13].map((k) => body.points[at + k]!);
      expect(Math.abs(shares[0]! + shares[1]! + shares[2]! - 1)).toBeLessThan(0.02);
      expect(body.points[at + 6]!).toBeLessThanOrEqual(LIT.length);
      [8, 9, 10].forEach((k, n) => {
        const bone = BONES[body.points[at + k]!]!;
        if (shares[n]! > 0.02 && /[LR]$/.test(bone)) expect(bone.endsWith('L')).toBe(body.points[at]! > 0);
      });
    }
  });
});

describe('every exercise in the round', () => {
  for (const id of DRAWN_EXERCISES) {
    it(`${id}: limbs keep their length, nothing goes through the floor, and it holds on`, () => {
      const move = moveOf(id)!;
      const holdsBoth = ['bar', 'smith', 'stick', 'beam'].includes(move.way.hold ?? '') && !move.way.on;
      let first: string[] | null = null;
      for (const t of TIMES) {
        const { bones, kit } = move.at(t);
        for (const at of [0, 1] as const) {
          expect(length(bones.shoulders[at], bones.elbows[at])).toBeCloseTo(LIMB.upper, 3);
          expect(length(bones.knees[at], bones.ankles[at])).toBeCloseTo(LIMB.shin, 3);
          for (const p of [bones.ankles[at], bones.knees[at], bones.elbows[at], bones.grips[at]]) {
            expect(p.every(Number.isFinite)).toBe(true);
            expect(p[1]).toBeGreaterThan(0.02);
          }
          // Its left stays its left: neither leg crosses far over the other.
          if (move.way.over !== true) expect(bones.knees[0][0] - bones.knees[1][0]).toBeGreaterThan(0);
        }
        expect(bones.turn.every(Number.isFinite) && bones.shift.every(Number.isFinite)).toBe(true);
        // Both hands at the same height on a bar.
        if (holdsBoth) expect(Math.abs(bones.grips[0][1] - bones.grips[1][1])).toBeLessThan(0.02);
        const keys = kit.map((piece) => piece.key);
        expect(new Set(keys).size).toBe(keys.length);
        // The same pieces all through the rep, so none blinks in or out.
        first ??= keys;
        expect(keys).toEqual(first);
        for (const piece of kit) {
          expect([...piece.own].every(Number.isFinite)).toBe(true);
          const mesh = pieceMesh(piece, false);
          expect(mesh.length % STRIDE).toBe(0);
          expect(mesh.length).toBeGreaterThan(0);
        }
      }
    });
  }

  it('keeps planted feet and hands exactly still', () => {
    for (const id of ['back-squat', 'bench-press', 'push-up', 'deadlift', 'plank', 'pull-up'] as const) {
      const [a, b] = [moveOf(id)!.at(0).bones, moveOf(id)!.at(1).bones];
      if (id !== 'pull-up') for (const at of [0, 1] as const) expect(length(a.ankles[at], b.ankles[at]), id).toBeLessThan(0.004);
      if (id === 'push-up' || id === 'pull-up') for (const at of [0, 1] as const) expect(length(a.grips[at], b.grips[at])).toBeLessThan(0.06);
    }
  });

  it('lights only muscles the body has, and is framed whole', () => {
    for (const id of DRAWN_EXERCISES) {
      const exercise = exerciseById(id)!;
      for (const muscle of [...exercise.primary, ...exercise.secondary]) expect(LIT).toContain(muscle);
      const { fit, yaw, target } = framing(moveOf(id)!, exercise.primary);
      expect(fit.length).toBeGreaterThan(20);
      expect([...target, yaw].every(Number.isFinite)).toBe(true);
    }
    expect(moveOf('constructor')).toBeNull();
  });
});

describe('a rep in time', () => {
  it('goes there and back without a jump, and works hardest as the muscle shortens', () => {
    for (const tempo of Object.keys(REP_TIMES) as Tempo[]) {
      const all = repLength(tempo);
      let last = momentAt(tempo, 0).t;
      expect(last).toBeCloseTo(0);
      for (let ms = 5; ms <= all; ms += 5) {
        const { t, effort } = momentAt(tempo, ms);
        // A ride's last drawing is its first.
        if (tempo !== 'spin' || ms < all) expect(Math.abs(t - last)).toBeLessThan(0.02);
        expect(effort).toBeGreaterThan(0);
        expect(effort).toBeLessThanOrEqual(1);
        last = t;
      }
    }
    expect(momentAt('lift', 400).effort).toBeGreaterThan(momentAt('lift', 1700).effort);
    expect(momentAt('lower', 1900).effort).toBeGreaterThan(momentAt('lower', 400).effort);
  });
});
