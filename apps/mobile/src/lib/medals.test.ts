import { describe, expect, it } from 'vitest';
import { milestones } from './insights';
import { firstMedal, medalShelves, medalsFrom } from './medals';
import { medalMesh, METAL_COLOURS } from './solid/medal';
import { LOGO_HEIGHT, LOGO_OUTLINE } from './solid/logoOutline';
import { flat, STRIDE, type Point } from './solid/mesh';
import type { TrainingSession } from './training';

const session = (at: Date, weight = 60, sets = 3): TrainingSession =>
  ({
    id: `s${at.getTime()}`,
    name: 'Workout',
    unit: 'kg',
    startedAt: new Date(at.getTime() - 60 * 60_000).toISOString(),
    finishedAt: at.toISOString(),
    workoutId: null,
    gymId: null,
    exercises: [{ exerciseId: 'bench-press', sets: Array.from({ length: sets }, () => ({ weight, reps: 5 })) }],
  }) as TrainingSession;

describe('medals', () => {
  // Every Wednesday from 7 January, eleven of them, then a gap and one more.
  const log = [...Array.from({ length: 11 }, (_, week) => session(new Date(2026, 0, 7 + week * 7, 18), 60 + week * 2.5, 10)), session(new Date(2026, 5, 3, 18), 50, 1)];
  const shelves = medalShelves([...log].reverse());
  const medal = (id: string) => shelves.flatMap((shelf) => shelf.medals).find((each) => each.id === id)!;

  it('are earned exactly where the milestones say', () => {
    for (const ladder of milestones(log)) expect(shelves.find((shelf) => shelf.kind === ladder.kind)!.medals.filter((each) => each.earned).map((each) => each.step), ladder.kind).toEqual(ladder.reached);
  });

  it('say which workout earned them', () => {
    expect(medal('workouts-1').earned?.sessionId).toBe(log[0]!.id);
    expect(medal('workouts-10').earned?.sessionId).toBe(log[9]!.id);
    expect(medal('streak-4').earned?.sessionId).toBe(log[3]!.id);
    expect(medal('streak-8').earned?.sessionId).toBe(log[7]!.id);
    // Ten sets each: the hundredth is in the tenth workout.
    expect(medal('sets-100').earned?.sessionId).toBe(log[9]!.id);
    // The first record is the second workout's.
    expect(medal('records-1').earned?.sessionId).toBe(log[1]!.id);
    expect(medal('workouts-25').earned).toBeNull();
    expect(medal('workouts-25').have).toBe(12);
    expect(medal('workouts-1').name).toBe('1 workout');
    expect(medal('sets-1000').name).toBe('1,000 sets');
  });

  it('come with the workout that earned them, rarest first', () => {
    expect(medalsFrom(log, log[9]!.id).map((each) => each.id)).toEqual(['workouts-10', 'sets-100']);
    expect(medalsFrom(log, log.at(-1)!.id)).toEqual([]);
  });

  it('show the latest first, or the nearest when there are none yet', () => {
    expect(firstMedal(shelves).id).toBe('records-10');
    expect(firstMedal(medalShelves([])).earned).toBeNull();
  });

  it('have the whole logo cut out of them, no more and no less', () => {
    const area = (points: readonly Point[]) => points.reduce((sum, [x, y], at) => sum + x * points[(at + 1) % points.length]![1] - points[(at + 1) % points.length]![0] * y, 0) / 2;
    const covered = (triangles: Point[]) => Array.from({ length: triangles.length / 3 }, (_, at) => area(triangles.slice(at * 3, at * 3 + 3))).reduce((sum, one) => sum + one, 0);
    expect(area(LOGO_OUTLINE)).toBeGreaterThan(0.4);
    expect(LOGO_HEIGHT).toBeCloseTo(0.866, 2);
    expect(covered(flat(LOGO_OUTLINE))).toBeCloseTo(area(LOGO_OUTLINE), 5);
    const plate: Point[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    expect(covered(flat(plate, LOGO_OUTLINE))).toBeCloseTo(4 - area(LOGO_OUTLINE), 5);
  });

  it('are struck as whole triangles', () => {
    const mesh = medalMesh(METAL_COLOURS.gold);
    expect(mesh.length % (STRIDE * 3)).toBe(0);
    for (let at = 0; at < mesh.length; at += STRIDE) {
      expect(Math.hypot(mesh[at + 3]!, mesh[at + 4]!, mesh[at + 5]!)).toBeCloseTo(1, 1);
      expect(Math.hypot(mesh[at + 1]!, mesh[at + 2]!)).toBeLessThanOrEqual(1);
    }
  });
});
