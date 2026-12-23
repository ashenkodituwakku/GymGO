import { expect, it } from 'vitest';
import type { ActiveItem } from './activeSession';
import { nextSetOf, withReps } from './countedSet';

const item = (exerciseId: string, ...done: boolean[]): ActiveItem => ({ exerciseId, planned: done.length, reps: '8', restSeconds: 90, sets: done.map((each) => ({ weight: '60', reps: each ? '8' : '', done: each })) });

it('writes the count into the next unticked set of that exercise, and leaves the rest alone', () => {
  const session = { items: [item('db-curl', true, true), item('back-squat', true, false, false), item('db-curl', false)] };
  expect(nextSetOf(session, 'back-squat')).toEqual({ item: 1, set: 1 });
  expect(nextSetOf(session, 'db-curl')).toEqual({ item: 2, set: 0 });
  expect(nextSetOf(session, 'ohp')).toBeNull();
  expect(nextSetOf(null, 'ohp')).toBeNull();
  const after = withReps(session, { item: 1, set: 1 }, 11);
  expect(after.items[1]!.sets.map((set) => [set.weight, set.reps, set.done])).toEqual([['60', '8', true], ['60', '11', false], ['60', '', false]]);
  expect(after.items[0]).toBe(session.items[0]);
});
