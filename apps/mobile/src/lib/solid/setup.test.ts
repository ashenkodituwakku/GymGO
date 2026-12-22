import { describe, expect, it } from 'vitest';
import { GOALS } from '../workout';
import { readPromise } from '../promise';
import { promiseMedal } from '../medals';
import { angleBetween } from './globe';
import { normalise, orbit, sub } from './matrix';
import { STRIDE } from './mesh';
import { dayX, dumbbellMesh, GOAL_REPS, LEVEL_PLATES, matMesh, middleOf, repAt, sparksMesh, towerFor, weekDayAt, weekMesh } from './setup';

describe('the welcome’s stage', () => {
  it('does a goal’s reps at its weight: fewer and heavier for strength, more and lighter for endurance', () => {
    expect(GOALS.every((goal) => GOAL_REPS[goal.id].count > 0)).toBe(true);
    const total = (plates: number[]) => plates.reduce((sum, plate) => sum + plate, 0);
    for (const unit of ['kg', 'lb'] as const) {
      expect(total(GOAL_REPS.strength.plates[unit])).toBeGreaterThan(total(GOAL_REPS.muscle.plates[unit]));
      expect(total(GOAL_REPS.muscle.plates[unit])).toBeGreaterThan(total(GOAL_REPS.endurance.plates[unit]));
      expect(total(LEVEL_PLATES.lots[unit])).toBeGreaterThan(total(LEVEL_PLATES.new[unit]));
    }
    expect(GOAL_REPS.strength.count).toBeLessThan(GOAL_REPS.muscle.count);
    expect(GOAL_REPS.muscle.count).toBeLessThan(GOAL_REPS.endurance.count);
  });

  it('counts each rep once, up and back down, and stops', () => {
    const reps = { count: 5, seconds: 1 };
    expect(repAt(0, reps)).toEqual({ height: 0, rep: 1, done: false });
    expect(repAt(0.45, reps).height).toBeCloseTo(1);
    expect(repAt(2.5, reps).rep).toBe(3);
    expect(repAt(0.999, reps).height).toBeLessThan(0.01);
    expect(repAt(5, reps)).toEqual({ height: 0, rep: 5, done: true });
  });

  it('raises a day’s tower with its minutes, and finds the day under a tap', () => {
    expect(towerFor(90)).toBeGreaterThan(towerFor(30));
    expect(towerFor(null)).toBe(towerFor(45));
    const heights = [towerFor(60), 0, 0, 0, 0, 0, 0];
    const eye = orbit([0, 1, 0], 14, 0.3, 0.45);
    const tap = (x: number, y: number) => weekDayAt(heights, eye, normalise(sub([x, y, 0], eye)));
    expect(tap(dayX(0), 1)).toBe(0);
    expect(tap(dayX(4), 0.25)).toBe(4);
    expect(tap(0, 9)).toBeNull();
  });

  it('is whole triangles, whatever is on it', () => {
    const colours = { ground: '#ffffff', tile: '#eeeeee', low: '#aaaaff', high: '#4444cc' };
    for (const mesh of [dumbbellMesh(), matMesh(), weekMesh([1, 0, 2, 0, 0, 0, 0], colours), sparksMesh(0.3, '#ffcc00')]) {
      expect(mesh.length).toBeGreaterThan(0);
      expect(mesh.length % (STRIDE * 3)).toBe(0);
      expect(mesh.every(Number.isFinite)).toBe(true);
    }
    expect(sparksMesh(1, '#ffcc00')).toHaveLength(0);
  });

  it('faces the middle of a country, across the date line too', () => {
    const middle = middleOf([{ lat: 0, lng: 170 }, { lat: 0, lng: -170 }], null)!;
    expect(angleBetween(middle, { lat: 0, lng: 180 })).toBeLessThan(0.001);
    expect(middleOf([], { lat: 1, lng: 2 })).toEqual({ lat: 1, lng: 2 });
    expect(middleOf([], null)).toBeNull();
  });
});

describe('the promise', () => {
  it('reads back what was kept, and nothing that isn’t one', () => {
    const kept = { days: 3, at: '2026-12-22T09:00:00.000Z', accountId: 'a' };
    expect(readPromise(JSON.parse(JSON.stringify(kept)))).toEqual(kept);
    for (const bad of [null, 'x', {}, { ...kept, days: 0 }, { ...kept, days: 2.5 }, { ...kept, at: 'soon' }]) expect(readPromise(bad)).toBeNull();
  });

  it('is a medal of its own, earned by no workout', () => {
    expect(promiseMedal({ days: 1, at: '2026-12-22T09:00:00.000Z' })).toMatchObject({ name: '1 day a week', word: 'DAY A WEEK', earned: { sessionId: null } });
    expect(promiseMedal({ days: 4, at: '2026-12-22T09:00:00.000Z' }).name).toBe('4 days a week');
  });
});
