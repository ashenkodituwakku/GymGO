import { describe, expect, it } from 'vitest';
import type { Rep } from './repCounter';
import { repNotes, timedReps } from './repSummary';

/** Reps by how long each half took (seconds) and how far it went. */
const set = (...reps: Array<[number, number, number]>): Rep[] => {
  let at = 1000;
  return reps.map(([first, second, range]) => {
    const from = at;
    const turn = from + first * 1000;
    at = turn + second * 1000;
    return { from, turn, to: at, range };
  });
};

describe('what a counted set was like', () => {
  it('knows which half was the lift', () => {
    expect(timedReps(set([1, 2, 50]), 'first')[0]).toMatchObject({ lift: 1, lower: 2, total: 3 });
    expect(timedReps(set([1, 2, 50]), 'second')[0]).toMatchObject({ lift: 2, lower: 1 });
  });
  it('says you slowed down, and by how much', () => {
    const reps = timedReps(set([1, 1, 60], [1, 1, 60], [1, 1, 60], [1, 1.5, 60], [1, 1.5, 60], [1, 1.5, 60]), 'second');
    expect(repNotes(reps)[0]).toBe('Your last 3 lifts took 50% longer than your first 3.');
  });
  it('says which reps were short, and nothing it can’t tell', () => {
    expect(repNotes(timedReps(set([1, 1, 60], [1, 1, 30], [1, 1, 60], [1, 1, 60]), 'first'))).toEqual(['You lifted at the same speed from start to finish.', 'Rep 2 went 50% as far as your biggest.', 'On average, 1.0 s to lift and 1.0 s to lower.']);
    expect(repNotes(timedReps(set([1, 1, 60]), 'first'))).toEqual([]);
  });
});
