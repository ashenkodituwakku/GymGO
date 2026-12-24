import { describe, expect, it } from 'vitest';
import { checkup, liftTrends } from './checkup';
import type { LoggedSet, TrainingSession } from './training';

const NOW = new Date(2026, 11, 24, 12);
const DAY = 86_400_000;
const workout = (daysAgo: number, exercises: Record<string, LoggedSet[]>): TrainingSession => {
  const finishedAt = new Date(NOW.getTime() - daysAgo * DAY).toISOString();
  return { id: String(daysAgo), name: 'W', unit: 'kg', startedAt: finishedAt, finishedAt, workoutId: null, gymId: null, exercises: Object.entries(exercises).map(([exerciseId, sets]) => ({ exerciseId, sets })) };
};
const sets = (weight: number | null, ...reps: number[]): LoggedSet[] => reps.map((n) => ({ weight, reps: n }));
/** Twice a week for 12 weeks: bench climbing, squats stuck since week 5, rows gone from the last 4 weeks. */
const log = Array.from({ length: 24 }, (_, k) => {
  const ago = k * 3.5;
  return workout(ago, {
    'bench-press': sets(80 - ago * 0.15, 8, 7, 5),
    'back-squat': sets(ago > 40 ? 90 : 100, 5, 5, 5),
    ...(ago >= 28 ? { 'bb-row': sets(60, 10, 10, 10) } : {}),
  });
});

describe('the check-up', () => {
  const found = checkup(log, { unit: 'kg', at: NOW })!;
  const get = (id: string) => found.findings.find((item) => item.id === id);

  it('tells a lift that’s moving from one that has levelled off', () => {
    const trends = liftTrends(log, NOW);
    expect(trends.find((lift) => lift.exerciseId === 'bench-press')!.way).toBe('up');
    expect(trends.find((lift) => lift.exerciseId === 'back-squat')).toMatchObject({ way: 'steady', sinceBest: 5 });
    expect(get('moving-bench-press')!.detail).toMatch(/1-rep max went from .* to /);
    expect(get('stalled-back-squat')!.detail).toContain('No new best in 5 weeks');
  });

  it('notices a muscle that dropped out, with the numbers', () => {
    expect(get('muscle-upper-back')!.detail).toMatch(/^0 sets in the last 4 weeks\. It was \d+/);
  });

  it('notices sets that fall away', () => {
    // 8 to 5 on one, 5 to 5 on the other: 1.5 of 6.5 lost.
    expect(get('fade')).toBeUndefined();
    const hard = log.map((session) => ({ ...session, exercises: [{ exerciseId: 'bench-press', sets: sets(80, 10, 7, 5) }] }));
    expect(checkup(hard, { unit: 'kg', at: NOW })!.findings.find((item) => item.id === 'fade')).toMatchObject({ tone: 'look', detail: expect.stringContaining('5 reps') });
  });

  it('puts what to look at first', () => {
    const tones = found.findings.map((item) => item.tone);
    expect(tones.lastIndexOf('look')).toBeLessThan(tones.indexOf('good'));
  });

  it('waits until there’s enough to say anything', () => {
    expect(checkup(log.slice(0, 5), { unit: 'kg', at: NOW })).toBeNull();
    expect(checkup([], { unit: 'kg', at: NOW })).toBeNull();
    expect(checkup(log.map((session) => ({ ...session, finishedAt: new Date(Date.parse(session.finishedAt) - 200 * DAY).toISOString() })), { unit: 'kg', at: NOW })).toBeNull();
  });
});
