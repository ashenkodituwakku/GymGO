import { describe, expect, it } from 'vitest';
import { FOCUS_MUSCLES, HOME_KIT, buildLocally, kitFor, lengthFor, planName, readKeptFirstWorkout, starterAnswers, starterCatalogue, type SetupAnswers } from './firstWorkout';
import { TYPICAL_KIT, exerciseById, wayToDo } from './workout';

const NONE: SetupAnswers = { goal: null, level: null, place: null, kit: [], minutes: null, focus: null, days: null };

describe('the welcome tour’s first workout', () => {
  it('uses your kit at home (body weight always), else a typical gym’s', () => {
    expect(kitFor({ place: 'home', kit: ['dumbbells', 'bench'], level: null })).toEqual(['dumbbells', 'bench']);
    expect(kitFor({ place: 'home', kit: [], level: 'new' })).toEqual([]);
    expect(kitFor({ place: 'gym', kit: ['dumbbells'], level: null })).toEqual(TYPICAL_KIT);
    // Skipped: a gym, as most people using GymGO have one.
    expect(kitFor({ place: null, kit: [], level: null })).toEqual(TYPICAL_KIT);
    // New to lifting at a gym: no barbell or squat rack yet; your own barbell at home stays.
    expect(kitFor({ place: 'gym', kit: [], level: 'new' })).not.toContain('barbells');
    expect(kitFor({ place: 'gym', kit: [], level: 'new' })).not.toContain('squat_rack');
    expect(kitFor({ place: 'home', kit: ['barbells'], level: 'new' })).toEqual(['barbells']);
  });

  it('fits the number of exercises to the time', () => {
    expect([30, 45, 60, 90].map((minutes) => lengthFor(minutes as 30 | 45 | 60 | 90))).toEqual([4, 6, 8, 8]);
    expect(lengthFor(null)).toBe(6);
  });

  it('offers GymPal only exercises the kit allows', () => {
    const atHome = starterCatalogue({ place: 'home', kit: [], level: null });
    expect(atHome.length).toBeGreaterThan(5);
    for (const entry of atHome) expect(wayToDo(exerciseById(entry.id)!, new Set())).toEqual([]);
    expect(atHome.find((entry) => entry.id === 'plank')).toEqual({ id: 'plank', name: 'Plank', measure: 'time' });
    const withDumbbells = starterCatalogue({ place: 'home', kit: ['dumbbells'], level: null }).map((entry) => entry.id);
    expect(withDumbbells).toContain('goblet-squat');
    expect(withDumbbells).not.toContain('bench-press');
    expect(starterCatalogue({ place: 'gym', kit: [], level: 'new' }).map((entry) => entry.id)).not.toContain('back-squat');
  });

  it('builds one itself from the answers: the focus’s muscles, at home with what you have', () => {
    const answers: SetupAnswers = { ...NONE, goal: 'strength', place: 'home', kit: ['dumbbells', 'bench'], minutes: 30, focus: 'lower' };
    const plan = buildLocally(answers, 7);
    expect(plan.by).toBe('gymgo');
    expect(plan.name).toBe('Lower body at home');
    expect(plan.items.length).toBeGreaterThanOrEqual(3);
    expect(plan.items.length).toBeLessThanOrEqual(5);
    const kit = new Set(kitFor(answers));
    for (const item of plan.items) {
      const exercise = exerciseById(item.exerciseId)!;
      expect(wayToDo(exercise, kit)).not.toBeNull();
      if (!exercise.cardio) expect(exercise.primary.some((muscle) => FOCUS_MUSCLES.lower.includes(muscle))).toBe(true);
    }
  });

  it('gives someone new a set fewer of each, two at least', () => {
    const steady = buildLocally({ ...NONE, level: 'some', minutes: 45 }, 3);
    const fresh = buildLocally({ ...NONE, level: 'new', minutes: 45 }, 3);
    expect(fresh.items.every((item) => item.sets >= 2)).toBe(true);
    const setsOf = (plan: typeof steady) => plan.items.reduce((sum, item) => sum + item.sets, 0);
    expect(setsOf(fresh)).toBeLessThan(setsOf(steady));
  });

  it('is named for what it works, and where when it’s home', () => {
    expect(planName({ focus: null, place: null })).toBe('Full body');
    expect(planName({ focus: 'upper', place: 'gym' })).toBe('Upper body');
    expect(planName({ focus: 'core', place: 'home' })).toBe('Core at home');
  });

  it('sends the server only the answers’ choices, and kit only for home', () => {
    expect(starterAnswers({ ...NONE, goal: 'muscle', place: 'gym', kit: ['dumbbells'], minutes: 45, days: 3 })).toEqual({
      goal: 'muscle',
      level: null,
      place: 'gym',
      kit: [],
      minutes: 45,
      focus: null,
      days: 3,
    });
    // The kit offered is kit the server knows.
    expect(HOME_KIT).toEqual(['dumbbells', 'barbells', 'bench', 'power_rack', 'treadmill', 'rower', 'assault_bike']);
  });

  it('reads back only a first workout that was kept whole', () => {
    const kept = { name: 'Full body', note: null, by: 'gympal', items: [{ exerciseId: 'push-up', sets: 3, reps: '8–12', restSeconds: 60 }], accountId: 'a1', madeAt: '2026-12-13T10:00:00.000Z' };
    expect(readKeptFirstWorkout(kept)).toEqual(kept);
    expect(readKeptFirstWorkout({ ...kept, note: '  ' })?.note).toBeNull();
    expect(readKeptFirstWorkout(null)).toBeNull();
    expect(readKeptFirstWorkout({ ...kept, by: 'someone' })).toBeNull();
    expect(readKeptFirstWorkout({ ...kept, items: [] })).toBeNull();
    expect(readKeptFirstWorkout({ ...kept, items: [{ exerciseId: 'push-up', sets: 0, reps: '8', restSeconds: 60 }] })).toBeNull();
    expect(readKeptFirstWorkout({ ...kept, madeAt: 'yesterday' })).toBeNull();
  });
});
