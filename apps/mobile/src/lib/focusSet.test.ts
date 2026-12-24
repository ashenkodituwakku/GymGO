import { describe, expect, it } from 'vitest';
import type { ActiveItem } from './activeSession';
import { focusSet, neighbour, setDone, undone } from './focusSet';
import type { TrainingSession } from './training';

const blank = (n: number) => Array.from({ length: n }, () => ({ weight: '', reps: '', done: false }));
const item = (exerciseId: string, over: Partial<ActiveItem> = {}): ActiveItem => ({ exerciseId, planned: 3, reps: '8–10', restSeconds: 90, sets: blank(3), ...over });
const did = (exerciseId: string, sets: Array<Record<string, unknown>>, unit: 'kg' | 'lb' = 'kg') =>
  ({ id: 'a', name: 'W', unit, startedAt: '2026-06-01T10:00:00Z', finishedAt: '2026-06-01T11:00:00Z', workoutId: null, gymId: null, gymName: null, exercises: [{ exerciseId, sets }] }) as unknown as TrainingSession;
const free = { history: [] as TrainingSession[], workoutId: null, isPro: false, easier: false };
const session = (items: ActiveItem[]) => ({ items, unit: 'kg' as const, restEndsAt: null as number | null, restTotal: 0 });

describe('the set Focus mode shows', () => {
  it('stands for last time’s weight and the plan’s reps until you change it', () => {
    const history = [did('bench-press', [{ weight: 80, reps: 9 }, { weight: 80, reps: 8 }, { weight: 80, reps: 7 }])];
    const focus = focusSet(session([item('bench-press')]), { ...free, history })!;
    expect(focus).toMatchObject({ item: 0, set: 0, measure: 'reps', place: 'Set 1 of 3', weighs: 'Weight', step: 2.5, last: '80 × 9' });
    expect(focus.values).toMatchObject({ weight: 80, reps: 8 });
  });

  it('has Pro’s aim, as the list does', () => {
    const history = [did('bench-press', [{ weight: 80, reps: 10 }, { weight: 80, reps: 10 }, { weight: 80, reps: 10 }])];
    expect(focusSet(session([item('bench-press')]), { ...free, history, isPro: true })!.values.weight).toBe(82.5);
    expect(focusSet(session([item('bench-press')]), { ...free, history, isPro: true, easier: true })!.values.weight).toBe(72.5);
  });

  it('carries on from what you’ve typed, but not a warm-up’s weight', () => {
    const sets = [{ weight: '40', reps: '10', done: true, kind: 'warmup' as const }, { weight: '85', reps: '6', done: true }, { weight: '', reps: '', done: false }];
    const focus = focusSet(session([item('bench-press', { sets })]), free)!;
    expect(focus.place).toBe('Set 2 of 2');
    expect(focus.values.weight).toBe(85);
    expect(focusSet(session([item('bench-press', { sets: [sets[0]!, { weight: '', reps: '', done: false }] })]), free)!.values.weight).toBeNull();
  });

  it('has a saved workout’s own weights and reps, set by set', () => {
    const pyramid = item('bench-press', { setReps: ['12', '10', '8'], setWeights: [60, 70, 80], sets: [{ weight: '60', reps: '12', done: true }, ...blank(2)] });
    expect(focusSet(session([pyramid]), free)!.values).toMatchObject({ weight: 70, reps: 10 });
  });

  it('adds nothing to a body-weight move unless you do, and has a hold’s time and a carry’s distance', () => {
    const history = [did('pull-up', [{ weight: null, reps: 7 }])];
    expect(focusSet(session([item('pull-up', { reps: '5–8' })]), { ...free, history })).toMatchObject({ weighs: 'Added weight', values: { weight: null, reps: 5 } });
    expect(focusSet(session([item('plank', { reps: '30–45 s' })]), free)).toMatchObject({ measure: 'time', values: { seconds: 30 } });
    expect(focusSet(session([item('farmer-carry', { reps: '30–40 m' })]), free)).toMatchObject({ measure: 'distance', values: { metres: 30 } });
  });

  it('goes round a superset, to the one you choose, and ends', () => {
    const one = (done: boolean) => ({ weight: '', reps: '', done });
    const items = [item('bench-press', { group: 'A', sets: [one(true), one(false)] }), item('bb-row', { group: 'A', sets: [one(false), one(false)] }), item('db-curl')];
    expect(focusSet(session(items), free)).toMatchObject({ item: 1, set: 0, group: 'Superset A' });
    expect(focusSet(session(items), free, 2)).toMatchObject({ item: 2 });
    expect(neighbour(items, 1, 1)).toBe(2);
    expect(neighbour(items, 0, -1)).toBeNull();
    expect(focusSet(session([item('bench-press', { sets: [one(true)] })]), free)).toBeNull();
  });
});

describe('a set done in Focus mode', () => {
  it('is logged as the list logs it, with its rest', () => {
    const start = session([item('bench-press'), item('plank', { reps: '30 s', sets: blank(1) })]);
    const focus = focusSet(start, free)!;
    const after = setDone(start, focus, { ...focus.values, weight: 60, reps: 9 }, { rest: true, now: 1000 });
    expect(after.items[0]!.sets[0]).toEqual({ weight: '60', reps: '9', done: true });
    expect([after.restEndsAt, after.restTotal]).toEqual([91_000, 90]);
    expect(start.items[0]!.sets[0]!.done).toBe(false);
    const hold = focusSet(after, free, 1)!;
    expect(setDone(after, hold, { ...hold.values, seconds: 75 }, { rest: false, now: 0 }).items[1]!.sets[0]).toEqual({ weight: '', reps: '', time: '1:15', done: true });
    const back = undone(after, 0, 0);
    expect(back.restEndsAt).toBeNull();
    // What was logged stays in its boxes, to put right.
    expect(focusSet(back, free)!.values).toMatchObject({ weight: 60, reps: 9 });
  });
});
