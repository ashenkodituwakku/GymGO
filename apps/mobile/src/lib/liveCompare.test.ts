import { describe, expect, it } from 'vitest';
import { againstLast, compareWords } from './liveCompare';
import type { TrainingSession } from './training';

const last = (exercises: Array<{ exerciseId: string; sets: Array<{ weight: number | null; reps: number; kind?: string }> }>, unit: 'kg' | 'lb' = 'kg') =>
  [{ id: 'a', name: 'W', unit, startedAt: '2026-06-01T10:00:00Z', finishedAt: '2026-06-01T11:00:00Z', workoutId: null, gymId: null, gymName: null, exercises }] as unknown as TrainingSession[];
const now = (exerciseId: string, sets: Array<[string, string, boolean?, string?]>) => ({ exerciseId, reps: '8', sets: sets.map(([weight, reps, done = true, kind]) => ({ weight, reps, done, ...(kind ? { kind } : {}) })) }) as never;

describe('against last time', () => {
  it('compares set for set, so it’s fair from the first', () => {
    const history = last([{ exerciseId: 'bench-press', sets: [{ weight: 80, reps: 8 }, { weight: 80, reps: 8 }, { weight: 80, reps: 8 }] }]);
    expect(againstLast([now('bench-press', [['82.5', '8'], ['', '', false]])], history, 'kg')).toEqual({ sets: 1, weight: 20, reps: 0 });
    // A fourth set has nothing to be compared with.
    expect(againstLast([now('bench-press', [['80', '8'], ['80', '8'], ['80', '6'], ['80', '8']])], history, 'kg')).toEqual({ sets: 3, weight: -160, reps: 0 });
  });

  it('leaves warm-ups out, and says nothing with nothing to go on', () => {
    const history = last([{ exerciseId: 'bench-press', sets: [{ weight: 40, reps: 10, kind: 'warmup' }, { weight: 80, reps: 8 }] }]);
    expect(againstLast([now('bench-press', [['40', '10', true, 'warmup'], ['80', '8']])], history, 'kg')).toEqual({ sets: 1, weight: 0, reps: 0 });
    expect(againstLast([now('bench-press', [['40', '10', true, 'warmup']])], history, 'kg')).toBeNull();
    expect(againstLast([now('back-squat', [['100', '5']])], history, 'kg')).toBeNull();
  });

  it('counts reps at body weight, and pounds against kilos', () => {
    expect(againstLast([now('pull-up', [['', '9']])], last([{ exerciseId: 'pull-up', sets: [{ weight: null, reps: 7 }] }]), 'kg')).toEqual({ sets: 1, weight: null, reps: 2 });
    expect(againstLast([now('bench-press', [['185', '5']])], last([{ exerciseId: 'bench-press', sets: [{ weight: 185, reps: 4 }] }], 'lb'), 'lb')).toEqual({ sets: 1, weight: 185, reps: 0 });
  });

  it('says it in words', () => {
    expect(compareWords({ sets: 2, weight: 1250, reps: 0 }, 'kg')).toEqual({ way: 'ahead', text: '1,250\u00a0kg ahead of last time' });
    expect(compareWords({ sets: 2, weight: -40, reps: 3 }, 'kg').text).toBe('40\u00a0kg behind last time');
    expect(compareWords({ sets: 2, weight: null, reps: 1 }, 'kg').text).toBe('1 rep ahead of last time');
    expect(compareWords({ sets: 2, weight: 0, reps: 0 }, 'kg')).toEqual({ way: 'level', text: 'Level with last time' });
  });
});
