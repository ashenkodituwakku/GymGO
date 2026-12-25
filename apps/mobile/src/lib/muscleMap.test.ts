import { describe, expect, it } from 'vitest';
import { restLevel, restLevels, setLevels, trainsIt, weekFrames } from './muscleMap';
import { LIT } from './solid/athlete';
import { AT_EASE, blend, POSES } from './solid/poses';
import { stand } from './solid/skeleton';
import type { TrainingSession } from './training';
import { EXERCISES, MUSCLES } from './workout';

const now = new Date(2026, 11, 23, 12);
const session = (exerciseId: string, daysAgo: number, sets: number): TrainingSession => {
  const at = new Date(now.getTime() - daysAgo * 864e5).toISOString();
  return { id: `${exerciseId}${daysAgo}`, name: 'W', unit: 'kg', startedAt: at, finishedAt: at, workoutId: null, gymId: null, gymName: null, exercises: [{ exerciseId, sets: Array.from({ length: sets }, () => ({ weight: 50, reps: 8 })) }] } as TrainingSession;
};

describe('the muscle map', () => {
  it('lights what you trained lately most, and nothing you haven’t', () => {
    expect(restLevel(0)).toBeGreaterThan(restLevel(1));
    expect(restLevel(3)).toBeGreaterThan(restLevel(10));
    expect(restLevel(400)).toBeGreaterThan(0);
    expect(restLevel(null)).toBe(0);
    const levels = restLevels([session('bench-press', 0, 3), session('back-squat', 5, 3)], now);
    expect(levels.get('chest')!).toBeGreaterThan(levels.get('quadriceps')!);
    expect(levels.get('calves')).toBe(0);
    expect(levels.size).toBe(MUSCLES.length);
  });

  it('lights by sets against your most-trained muscle, main muscles over helpers', () => {
    const levels = setLevels([session('bench-press', 2, 10), session('back-squat', 3, 4)], 28, now);
    expect(levels.get('chest')).toBeCloseTo(0.85);
    expect(levels.get('triceps')!).toBeLessThan(levels.get('chest')!);
    expect(levels.get('quadriceps')!).toBeGreaterThan(0.1);
    expect([...setLevels([], 28, now).values()].every((level) => level === 0)).toBe(true);
  });

  it('plays your weeks oldest first, a big week brighter than a small one', () => {
    const frames = weekFrames([session('bench-press', 1, 10), session('bench-press', 15, 3)], 12, now);
    expect(frames).toHaveLength(12);
    expect(frames[0]!.start).toBeLessThan(frames[11]!.start);
    const chest = frames.map((frame) => frame.levels.get('chest')!);
    const lit = chest.filter((level) => level > 0);
    expect(lit).toHaveLength(2);
    expect(lit[1]!).toBeGreaterThan(lit[0]!);
  });

  it('has something for every muscle, yours first', () => {
    for (const { id } of MUSCLES) expect(trainsIt(id, new Map()).length).toBeGreaterThan(1);
    expect(trainsIt('chest', new Map([['cable-fly', { sessions: 4 }]]))[0]!.id).toBe('cable-fly');
    expect(EXERCISES.find((exercise) => exercise.id === trainsIt('chest', new Map())[0]!.id)!.compound).toBe(true);
  });
});

describe('the athlete’s poses', () => {
  it('has one for every muscle, its feet on the floor and its hands within reach, all the way into it', () => {
    expect(Object.keys(POSES).sort()).toEqual([...LIT].sort());
    for (const pose of [AT_EASE, ...Object.values(POSES)])
      for (const t of [0, 0.3, 0.7, 1]) {
        const stance = blend(AT_EASE.stance, pose.stance, t);
        const bones = stand(stance);
        expect([...bones.turn, ...bones.shift].every(Number.isFinite)).toBe(true);
        for (const at of [0, 1] as const) {
          expect(bones.ankles[at][1]).toBeGreaterThan(0.07);
          expect(Math.hypot(...[0, 1, 2].map((k) => bones.ankles[at][k]! - stance.feet[at][k]!))).toBeLessThan(0.02);
          // Its left hand stays on its left.
          expect(bones.grips[0][0]).toBeGreaterThan(bones.grips[1][0]);
        }
      }
  });
});
