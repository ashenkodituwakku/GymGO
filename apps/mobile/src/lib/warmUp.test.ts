import { describe, expect, it } from 'vitest';
import { CHANGE_SECONDS, WARM_UP_MOVES, WORK_SECONDS, startOf, warmUpAt, warmUpFor, warmUpSeconds } from './warmUp';
import { MUSCLES, exerciseById, wayToDo } from './workout';

describe('a guided warm-up', () => {
  it('needs no kit, is as long as it says and repeats nothing, whatever you’re training', () => {
    for (const muscles of [[], ...MUSCLES.map((muscle) => [muscle.id]), MUSCLES.map((muscle) => muscle.id)])
      for (const length of ['short', 'long'] as const)
        for (const jumping of [true, false]) {
          const ids = warmUpFor(muscles, length, jumping).map((step) => step.exerciseId);
          expect(ids).toHaveLength(WARM_UP_MOVES[length]);
          expect(new Set(ids).size).toBe(ids.length);
          expect(ids.includes('jumping-jack')).toBe(jumping);
          for (const id of ids) expect(wayToDo(exerciseById(id)!, new Set()), id).toBeTruthy();
        }
  });

  it('suits the day', () => {
    expect(warmUpFor(['quadriceps', 'gluteal'], 'short').map((step) => step.exerciseId)).toEqual(['jumping-jack', 'air-squat', 'glute-bridge', 'lunge']);
    expect(warmUpFor(['chest', 'triceps', 'upper-back'], 'short').map((step) => step.exerciseId)).toEqual(['jumping-jack', 'push-up', 'bird-dog', 'plank']);
  });

  it('knows where it’s up to', () => {
    const steps = warmUpFor(['chest'], 'short');
    expect(warmUpAt(steps, 0)).toEqual({ kind: 'ready', step: 0, left: CHANGE_SECONDS, total: CHANGE_SECONDS });
    expect(warmUpAt(steps, CHANGE_SECONDS + 5)).toEqual({ kind: 'move', step: 0, left: WORK_SECONDS - 5, total: WORK_SECONDS });
    expect(warmUpAt(steps, startOf(steps, 2))).toMatchObject({ kind: 'ready', step: 2 });
    expect(warmUpAt(steps, warmUpSeconds(steps)).kind).toBe('done');
  });
});
