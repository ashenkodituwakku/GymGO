import { describe, expect, it } from 'vitest';
import type { ActiveItem } from './activeSession';
import { upNextLine } from './restNext';

const sets = (count: number, done = 0) => Array.from({ length: count }, (_, at) => ({ weight: '', reps: '', done: at < done }));
const item = (exerciseId: string, extra: Partial<ActiveItem> = {}): ActiveItem => ({ exerciseId, planned: 3, reps: '8–10', restSeconds: 90, sets: sets(3), ...extra });

describe('what the rest bar says comes next', () => {
  it('names the exercise and set, with the plan’s weight and reps', () => {
    expect(upNextLine([item('bench-press', { sets: sets(3, 1), weight: 60 })], 'kg')).toBe('Barbell bench press, set 2 · 60\u00a0kg\u00a0×\u00a08–10');
    expect(upNextLine([item('bench-press', { sets: sets(3, 1) })], 'kg')).toBe('Barbell bench press, set 2 · 8–10 reps');
  });

  it('takes what’s typed first, then each set’s own target and weight', () => {
    const typed = item('bench-press', { sets: [{ weight: '60', reps: '8', done: true }, { weight: '62,5', reps: '6', done: false }] });
    expect(upNextLine([typed], 'kg')).toBe('Barbell bench press, set 2 · 62.5\u00a0kg\u00a0×\u00a06');
    const ramp = item('bench-press', { sets: sets(3, 2), weight: 80, setWeights: [60, 70, 80], setReps: ['12', '10', '8'] });
    expect(upNextLine([ramp], 'kg')).toBe('Barbell bench press, set 3 · 80\u00a0kg\u00a0×\u00a08');
    expect(upNextLine([ramp], 'lb')).toBe('Barbell bench press, set 3 · 176.4\u00a0lb\u00a0×\u00a08');
  });

  it('counts sets past warm-ups, and goes round a superset', () => {
    const warm = item('bench-press', { weight: 60, sets: [{ weight: '20', reps: '10', done: true, kind: 'warmup' }, { weight: '40', reps: '5', done: false, kind: 'warmup' }, ...sets(3)] });
    expect(upNextLine([warm], 'kg')).toBe('Barbell bench press, warm-up · 40\u00a0kg\u00a0×\u00a05');
    const pair = [item('bench-press', { group: 'A', sets: sets(3, 1) }), item('db-row', { group: 'A', sets: sets(3) })];
    expect(upNextLine(pair, 'kg')).toMatch(/^One-arm dumbbell row, set 1/);
  });

  it('says only the exercise and set for a hold, and nothing once every set is done', () => {
    expect(upNextLine([item('plank', { reps: '30–45 s' })], 'kg')).toBe('Plank, set 1');
    expect(upNextLine([item('bench-press', { sets: sets(3, 3) })], 'kg')).toBeNull();
  });

  it('adds a weight to body weight as added, and leaves an assisted machine’s help out', () => {
    expect(upNextLine([item('pull-up', { weight: 10 })], 'kg')).toBe('Pull-up, set 1 · +10\u00a0kg\u00a0×\u00a08–10');
    expect(upNextLine([item('assisted-pull-up', { sets: [{ weight: '20', reps: '', done: false }] })], 'kg')).toBe('Assisted pull-up, set 1 · 8–10 reps');
  });
});
