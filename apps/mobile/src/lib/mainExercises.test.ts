import { describe, expect, it } from 'vitest';
import { autoMainExercises, cleanPins, mainExercises, mainSeries, togglePin } from './mainExercises';
import type { LoggedExercise, TrainingSession } from './training';

let next = 0;
const session = (day: number, exercises: LoggedExercise[]): TrainingSession => {
  const finishedAt = new Date(2026, 10, day, 18).toISOString();
  return { id: `s${(next += 1)}`, name: 'Workout', unit: 'kg', startedAt: finishedAt, finishedAt, workoutId: null, gymId: null, exercises };
};
const lift = (exerciseId: string, weight: number | null = 60, reps = 5): LoggedExercise => ({ exerciseId, sets: [{ weight, reps }] });

describe('main exercises', () => {
  const log = [
    session(1, [lift('back-squat'), lift('bench-press'), lift('pull-up', null, 8)]),
    session(3, [lift('back-squat', 70), lift('pull-up', null, 10)]),
    session(5, [lift('deadlift', 100), lift('pull-up', null, 9)]),
    session(7, [lift('back-squat', 75), lift('bench-press', 62.5)]),
  ];

  it('draws each by the figure that suits it', () => {
    expect(mainSeries(log, 'back-squat')!.metric).toBe('e1rm');
    expect(mainSeries(log, 'back-squat')!.points).toHaveLength(3);
    expect(mainSeries(log, 'pull-up')!.metric).toBe('bestReps');
    expect(mainSeries(log, 'leg-press')).toBeNull();
  });

  it('shows the lifts logged most until you choose, those with a weight first', () => {
    expect(autoMainExercises(log)).toEqual(['back-squat', 'bench-press', 'deadlift']);
    expect(mainExercises(log, null)).toEqual({ ids: ['back-squat', 'bench-press', 'deadlift'], chosen: false });
  });

  it('starts your choice from the three shown, adding at the end or taking one off', () => {
    const added = togglePin(log, null, 'pull-up');
    expect(added).toEqual(['back-squat', 'bench-press', 'deadlift', 'pull-up']);
    expect(togglePin(log, added, 'bench-press')).toEqual(['back-squat', 'deadlift', 'pull-up']);
    // Taking them all off leaves none, not the automatic three.
    expect(mainExercises(log, [])).toEqual({ ids: [], chosen: true });
    // A pin with nothing logged to draw isn't shown.
    expect(mainExercises(log, ['leg-press', 'deadlift']).ids).toEqual(['deadlift']);
  });

  it('keeps only a clean list of ids', () => {
    expect(cleanPins(undefined)).toBeNull();
    expect(cleanPins(['a', 'a', 3, '', 'b'])).toEqual(['a', 'b']);
  });
});
