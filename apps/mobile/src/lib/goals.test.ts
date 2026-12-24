import { describe, expect, it } from 'vitest';
import { alreadyDone, canHaveGoal, cleanGoals, goalState, goalsReached, readySets, suggestedGoal, type LiftGoal } from './goals';
import type { TrainingSession } from './training';

const NOW = new Date(2026, 11, 24, 12);
const DAY = 86_400_000;
const session = (daysAgo: number, exerciseId: string, weight: number | null, reps: number, unit: 'kg' | 'lb' = 'kg'): TrainingSession => {
  const finishedAt = new Date(NOW.getTime() - daysAgo * DAY).toISOString();
  return { id: `${daysAgo}-${exerciseId}`, name: 'W', unit, startedAt: finishedAt, finishedAt, workoutId: null, gymId: null, exercises: [{ exerciseId, sets: [{ weight, reps }] }] };
};
const goal = (over: Partial<LiftGoal> = {}): LiftGoal => ({ id: 'a', exerciseId: 'bench-press', kg: 100, reps: 1, made: new Date(NOW.getTime() - 42 * DAY).toISOString(), ...over });
/** One rep at a weight a kilo a week heavier each week, 90 today. */
const climbing = Array.from({ length: 12 }, (_, week) => session(week * 7, 'bench-press', 90 - week, 1));

describe('lift goals', () => {
  it('puts a date on a steady climb: 10 kg to go at 1 kg a week is 10 weeks', () => {
    const state = goalState(goal(), climbing, NOW);
    expect(state.stage).toBe('moving');
    expect(state.now).toBe(90);
    // 84 when it was set, 6 weeks ago.
    expect(state.start).toBe(84);
    expect(state.share).toBeCloseTo(6 / 16);
    expect(state.pace!.perWeek).toBeCloseTo(1);
    expect((state.pace!.at - NOW.getTime()) / DAY / 7).toBeCloseTo(10, 1);
    expect(state.pace!.late! - state.pace!.early).toBeLessThan(DAY);
  });

  it('gives a range when the line is unsure, and no end to it when it could be flat', () => {
    const wobble = [0, 3, -3, 2, -2, 3, -3, 1, -1, 2, -2, 0];
    const state = goalState(goal(), climbing.map((item, k) => ({ ...item, exercises: [{ exerciseId: 'bench-press', sets: [{ weight: 90 - k + wobble[k]!, reps: 1 }] }] })), NOW);
    expect(state.stage).toBe('moving');
    expect(state.pace!.early).toBeLessThan(state.pace!.at);
    expect(state.pace!.late === null || state.pace!.late > state.pace!.at).toBe(true);
  });

  it('says so when nothing is going up, or there is too little to say', () => {
    expect(goalState(goal(), Array.from({ length: 10 }, (_, k) => session(k * 7, 'bench-press', 80, 1)), NOW).stage).toBe('flat');
    expect(goalState(goal(), climbing.slice(0, 3), NOW).stage).toBe('early');
    expect(goalState(goal(), [], NOW)).toMatchObject({ stage: 'early', now: null, share: 0 });
    // Not done for months: no date from an old line.
    expect(goalState(goal(), climbing.map((item) => ({ ...item, finishedAt: new Date(Date.parse(item.finishedAt) - 90 * DAY).toISOString() })), NOW)).toMatchObject({ stage: 'early', pace: null });
  });

  it('is reached by a set that did it, in either unit, and ready when your sets say you could', () => {
    expect(goalState(goal(), [...climbing, session(1, 'bench-press', 100, 1)], NOW)).toMatchObject({ stage: 'reached', share: 1 });
    expect(goalState(goal(), [...climbing, session(1, 'bench-press', 220, 1, 'lb')], NOW).stage).toBe('reached');
    // 90 for 5 is about 105 for one, but it isn't 100 for one.
    expect(goalState(goal(), [...climbing, session(1, 'bench-press', 90, 5)], NOW).stage).toBe('ready');
    // Done before it was set doesn't count as reaching it, and isn't offered as a goal.
    expect(alreadyDone({ exerciseId: 'bench-press', kg: 85, reps: 1 }, climbing)).not.toBeNull();
    expect(alreadyDone({ exerciseId: 'bench-press', kg: 95, reps: 1 }, climbing)).toBeNull();
  });

  it('counts reps for body weight, and added weight as it is', () => {
    const push = Array.from({ length: 8 }, (_, k) => session(k * 7, 'push-up', null, 30 - k));
    expect(goalState(goal({ exerciseId: 'push-up', kg: null, reps: 40 }), push, NOW)).toMatchObject({ stage: 'moving', metric: 'bestReps', now: 30, need: 40 });
    expect(goalState(goal({ exerciseId: 'pull-up', kg: 20, reps: 1 }), [session(1, 'pull-up', 10, 8)], NOW)).toMatchObject({ metric: 'heaviest', now: 10, need: 20 });
    expect(canHaveGoal('plank')).toBe(false);
    expect(canHaveGoal('assisted-pull-up')).toBe(false);
  });

  it('says which sets mean you’re ready, rounded up to what a bar can hold', () => {
    expect(readySets(goal(), 'kg')).toEqual([
      { reps: 3, weight: 92.5 },
      { reps: 5, weight: 87.5 },
      { reps: 8, weight: 80 },
    ]);
    expect(readySets(goal({ kg: null, reps: 20 }), 'kg')).toEqual([]);
  });

  it('suggests the next round number', () => {
    expect(suggestedGoal('bench-press', climbing, 'kg')).toEqual({ weight: 100, reps: 1 });
    expect(suggestedGoal('push-up', [session(1, 'push-up', null, 22)], 'kg')).toEqual({ weight: null, reps: 25 });
    expect(suggestedGoal('squat', [], 'kg')).toBeNull();
  });

  it('knows which goals a workout reached, once', () => {
    const done = session(0, 'bench-press', 100, 1);
    expect(goalsReached([goal()], done, climbing.slice(1))).toHaveLength(1);
    expect(goalsReached([goal()], { ...done, id: 'again' }, [...climbing, session(3, 'bench-press', 102.5, 1)])).toHaveLength(0);
  });

  it('keeps only goals that make sense', () => {
    expect(cleanGoals([goal(), goal(), goal({ id: 'b', reps: 20 }), goal({ id: 'c', kg: -5 }), goal({ id: 'd', kg: null, reps: 20 }), null, 'x'])).toHaveLength(2);
    expect(cleanGoals('nope')).toEqual([]);
  });
});
