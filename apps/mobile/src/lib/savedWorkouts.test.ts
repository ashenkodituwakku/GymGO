import { describe, expect, it, vi } from 'vitest';

vi.mock('@react-native-async-storage/async-storage', () => ({ default: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined } }));

import type { SavedWorkout } from './api';
import { libraryDetails, libraryTitle, planSignature, doneLine, workoutFromSaved, workoutUse } from './savedWorkouts';

const item = (exerciseId: string, reps = '8–10') => ({ exerciseId, sets: 4, reps, restSeconds: 90, uses: [], confirmed: false });
const saved = (id: string, name: string, createdAt: string, items = [item('bench'), item('fly')]): SavedWorkout => ({
  id,
  name,
  gymId: 'equinox-new-york',
  createdAt,
  plan: { version: 1, muscles: ['chest'], goal: 'muscle', gymName: 'Equinox', items, uncovered: [] },
});

describe('the workout library', () => {
  it('knows the same plan saved twice, and a changed one', () => {
    const a = planSignature('gym', [item('bench'), item('fly')]);
    expect(planSignature('gym', [item('bench'), item('fly')])).toBe(a);
    expect(planSignature('gym', [item('fly'), item('bench')])).not.toBe(a);
    expect(planSignature('gym', [item('bench', '5'), item('fly')])).not.toBe(a);
    expect(planSignature(null, [item('bench'), item('fly')])).not.toBe(a);
  });

  it('drops the gym from a title the line underneath already names', () => {
    expect(libraryTitle('Chest · Equinox', 'Equinox')).toBe('Chest');
    expect(libraryTitle('Equinox', 'Equinox')).toBe('Equinox');
    expect(libraryTitle('Chest', null)).toBe('Chest');
  });

  it('tells apart two with the same title saved the same day by their time', () => {
    const lines = libraryDetails(
      [
        saved('1', 'Chest · Equinox', '2026-09-25T15:40:00'),
        saved('2', 'Chest · Equinox', '2026-09-25T09:05:00'),
        saved('3', 'Chest · Equinox', '2026-09-20T09:05:00', [item('bench')]),
      ],
      'en-US',
    );
    // Each says roughly how long it takes: 4 sets of 40 s with 90 s rests, and 90 s between exercises.
    expect(lines.get('1')).toBe('Muscle · 2 exercises · about 15 min · Equinox · Sep 25, 3:40\u00a0PM');
    expect(lines.get('2')).toBe('Muscle · 2 exercises · about 15 min · Equinox · Sep 25, 9:05\u00a0AM');
    expect(lines.get('3')).toBe('Muscle · 1 exercise · about 5 min · Equinox · Sep 20');
  });
});

describe('how often a saved workout is done', () => {
  const done = (workoutId: string | null, finishedAt: string) => ({ id: finishedAt, name: 'Push', unit: 'kg' as const, startedAt: finishedAt, finishedAt, workoutId, gymId: null, exercises: [] });

  it('counts the workouts started from each, and the latest', () => {
    const use = workoutUse([done('a', '2026-11-03T10:00:00Z'), done('a', '2026-11-24T10:00:00Z'), done('a', '2026-11-10T10:00:00Z'), done('b', '2026-11-20T10:00:00Z'), done(null, '2026-11-25T10:00:00Z')]);
    expect(use.get('a')).toEqual({ count: 3, last: '2026-11-24T10:00:00Z' });
    expect(use.get('b')).toEqual({ count: 1, last: '2026-11-20T10:00:00Z' });
    expect(use.size).toBe(2);
  });

  it('says it plainly, with the year only when it isn’t this one', () => {
    // From local clock times, so the day is the same in every time zone (10:00 UTC is the next day east of +14).
    const now = new Date(2026, 10, 27, 10);
    const last = new Date(2026, 10, 24, 10).toISOString();
    expect(doneLine({ count: 1, last }, now, 'en-AU')).toBe('Done once, on 24 Nov');
    expect(doneLine({ count: 3, last }, now, 'en-AU')).toBe('Done 3 times, last on 24 Nov');
    expect(doneLine({ count: 2, last: new Date(2025, 2, 2, 10).toISOString() }, now, 'en-AU')).toBe('Done 2 times, last on 2 Mar 2025');
    // Done twice or more: how long it usually takes you.
    expect(doneLine({ count: 3, last, minutes: 52 }, now, 'en-AU')).toBe('Done 3 times, last on 24 Nov · usually 52 min');
    expect(doneLine({ count: 3, last, minutes: 65 }, now, 'en-AU')).toBe('Done 3 times, last on 24 Nov · usually 1 h 5 min');
    expect(doneLine({ count: 1, last, minutes: 52 }, now, 'en-AU')).toBe('Done once, on 24 Nov');
  });

  it('takes the middle of your last 5 times as how long it usually takes', () => {
    const timed = (finishedAt: string, minutes: number) => ({ ...done('a', finishedAt), startedAt: new Date(Date.parse(finishedAt) - minutes * 60_000).toISOString() });
    const use = workoutUse([
      timed('2026-10-01T10:00:00Z', 90),
      timed('2026-11-01T10:00:00Z', 40),
      timed('2026-11-08T10:00:00Z', 50),
      timed('2026-11-15T10:00:00Z', 45),
      timed('2026-11-22T10:00:00Z', 70),
      timed('2026-11-29T10:00:00Z', 48),
    ]);
    // The oldest (90) is past the last 5; of 40, 50, 45, 70 and 48 the middle is 48.
    expect(use.get('a')).toEqual({ count: 6, last: '2026-11-29T10:00:00Z', minutes: 48 });
  });
});

describe('a saved workout read back', () => {
  const plan = (items: ReturnType<typeof item>[]) => ({ version: 1 as const, muscles: [], goal: null, gymName: null, items, uncovered: [] });

  it('shows an exercise kept without its kit with its usual kit, not as body weight', () => {
    const { workout } = workoutFromSaved(plan([item('db-row'), { ...item('bench-press'), uses: ['smith_machine'] as never[] }, item('push-up'), item('lunge')]) as never);
    expect(workout.items.map((each) => each.uses)).toEqual([['dumbbells', 'bench'], ['smith_machine'], [], []]);
  });

  it('keeps each set’s target and weight, and tells a plan with them from one without', () => {
    const { workout } = workoutFromSaved(plan([{ ...item('db-row'), setReps: ['12', '10', '8', '6'], weight: 27.5, setWeights: [20, 22.5, 25, 27.5] } as never]) as never);
    expect(workout.items[0]).toMatchObject({ setReps: ['12', '10', '8', '6'], weight: 27.5, setWeights: [20, 22.5, 25, 27.5] });
    expect(planSignature(null, [{ ...item('db-row'), setWeights: [20, 25, 25, 25] }])).not.toBe(planSignature(null, [{ ...item('db-row'), setWeights: [20, 22.5, 25, 27.5] }]));
  });
});
