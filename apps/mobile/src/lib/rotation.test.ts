import { describe, expect, it } from 'vitest';
import { upNextFromLog } from './rotation';
import type { TrainingSession } from './training';

const now = new Date(2026, 11, 25, 9);
/** Workouts by name, the last of them `ago` days before now and each `gap` days before the next. */
const log = (names: string, ago = 1, gap = 2, minutes = 60): TrainingSession[] => {
  const list = names.split(' ');
  return list
    .map((name, index) => {
      const started = new Date(now.getTime() - (ago + (list.length - 1 - index) * gap) * 86_400_000);
      return {
        id: String(index),
        name: name.replace(/_/g, ' '),
        unit: 'kg',
        startedAt: started.toISOString(),
        finishedAt: new Date(started.getTime() + minutes * 60_000).toISOString(),
        workoutId: null,
        gymId: null,
        exercises: [{ exerciseId: 'bench-press', sets: [{ weight: 80, reps: 8 }] }],
      } as TrainingSession;
    })
    .reverse();
};
const next = (...args: Parameters<typeof log>) => upNextFromLog(log(...args), now)?.name ?? null;

describe('what comes next in your rotation', () => {
  it('follows a split round', () => {
    expect(next('Push Pull Legs Push Pull Legs Push Pull')).toBe('Legs');
    expect(next('Push Pull Legs Push Pull Legs Push Pull Legs')).toBe('Push');
    expect(next('Upper Lower Upper Lower Upper')).toBe('Lower');
    expect(next('Full_body Full_body Full_body Full_body')).toBe('Full body');
  });

  it('starts from the last time it was done, with how long it takes', () => {
    const up = upNextFromLog(log('Push Pull Push Pull Push', 0, 2, 50), now)!;
    expect(up).toMatchObject({ name: 'Pull', minutes: 50, trainedToday: true });
    expect(up.session.id).toBe('3');
    expect(upNextFromLog(log('Push Pull Push Pull Push', 1), now)!.trainedToday).toBe(false);
  });

  it('takes one skipped day in its stride, and a new split over an old one', () => {
    expect(next('Push Pull Legs Push Pull Legs Push Legs Push Pull Legs Push Pull')).toBe('Legs');
    expect(next('Push Pull Push Pull Push Pull Push Legs Push Legs Push Legs Push', 1, 5)).toBe('Legs');
  });

  it('says nothing when the log doesn’t', () => {
    expect(next('Push Pull Legs')).toBeNull();
    expect(next('Push Pull Push Legs Push Arms Push')).toBeNull();
    expect(next('A B C D E F G H')).toBeNull();
    expect(next('Push Pull Legs Push Pull Legs Push Pull', 30)).toBeNull();
    expect(next('Morning_workout Evening_workout Morning_workout Evening_workout Morning_workout')).toBeNull();
    expect(upNextFromLog([], now)).toBeNull();
  });
});
