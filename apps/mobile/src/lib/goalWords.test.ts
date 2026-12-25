import { describe, expect, it } from 'vitest';
import { goalState, type LiftGoal } from './goals';
import { aboutWhen, goalTarget, goalWords, paceWords } from './goalWords';
import type { TrainingSession } from './training';

const DAY = 86_400_000;
const NOW = new Date(2026, 5, 15, 12).getTime();
const day = (ago: number) => new Date(NOW - ago * DAY).toISOString();
const did = (ago: number, exerciseId: string, weight: number | null, reps: number, unit: 'kg' | 'lb' = 'kg') =>
  ({ id: `s${ago}`, name: 'W', unit, startedAt: day(ago), finishedAt: day(ago), workoutId: null, gymId: null, gymName: null, exercises: [{ exerciseId, sets: [{ weight, reps }] }] }) as unknown as TrainingSession;
const goal = (over: Partial<LiftGoal>): LiftGoal => ({ id: 'g', exerciseId: 'bench-press', kg: 100, reps: 1, made: day(60), ...over });
const both = (item: LiftGoal, sessions: TrainingSession[], unit: 'kg' | 'lb' = 'kg') => {
  const state = goalState(item, sessions, new Date(NOW));
  return { state, words: goalWords(item, state, unit), pace: paceWords(item, state, unit, NOW) };
};
/** Up a kilo a week for 10 weeks, last done `since` days ago. */
const climbing = (since = 1) => Array.from({ length: 11 }, (_, k) => did(since + k * 7, 'bench-press', 80 - k, 1));

describe('a goal in words', () => {
  it('names what it’s for', () => {
    expect(goalTarget(goal({}), 'kg')).toBe('100\u00a0kg');
    expect(goalTarget(goal({ reps: 5 }), 'kg')).toBe('100\u00a0kg × 5');
    expect(goalTarget(goal({ kg: 102.0583 }), 'lb')).toBe('225\u00a0lb');
    expect(goalTarget(goal({ exerciseId: 'pull-up', kg: null, reps: 1 }), 'kg')).toBe('1 rep');
    expect(goalTarget(goal({ exerciseId: 'pull-up', kg: 20, reps: 3 }), 'kg')).toBe('+20\u00a0kg × 3');
  });

  it('counts what’s left at the goal’s own reps', () => {
    const { words } = both(goal({ kg: 100, reps: 5 }), climbing());
    // 80 for one is about 68.5 for five.
    expect(words.now).toBe('68.5\u00a0kg');
    expect(words.big).toBe('31.5\u00a0kg to go');
  });

  it('says when, and how sure', () => {
    const { state, pace } = both(goal({}), climbing());
    expect(state.stage).toBe('moving');
    expect(pace!.line).toContain('4\u00a0kg every 4 weeks');
    // 20 weeks on.
    expect(pace!.big).toBe('Early November');
  });

  it('gives no date for a lift you’ve left alone', () => {
    const { state, pace, words } = both(goal({}), climbing(26));
    expect(state.stage).toBe('early');
    expect(pace).toEqual({ big: 'No date for now', line: 'You last did it 3 weeks ago. Pick it up again and the date comes back.' });
    expect(words.big).toBe('20\u00a0kg to go');
  });

  it('has something to say with nothing logged, and once it’s done', () => {
    expect(both(goal({}), []).words.line).toBe('Log this exercise and your progress shows here.');
    const done = both(goal({}), [did(2, 'bench-press', 100, 1), ...climbing(9)]);
    expect(done.words.big).toBe('Done');
    expect(done.pace).toBeNull();
  });

  it('is as near as early, mid or late, with the year when it’s another', () => {
    expect(aboutWhen(new Date(2026, 7, 4).getTime(), NOW)).toBe('early August');
    expect(aboutWhen(new Date(2027, 0, 28).getTime(), NOW)).toBe('late January 2027');
  });
});
