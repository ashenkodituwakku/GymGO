import { describe, expect, it } from 'vitest';
import { EQUIPMENT_TYPES } from '@gymgo/domain';
import { MELBOURNE_GYMS } from '@gymgo/melbourne-data';
import { EXERCISES, generateWorkout, type Kit, knownKit, MUSCLES, TYPICAL_KIT, wayToDo, exerciseName, exercisePreview, swapFor, swapInWorkout, doseFor, addsWeight, holdsWeight } from './workout';

describe('the exercise library', () => {
  it('only names equipment GymGO tracks, and every muscle can be trained with typical kit', () => {
    const tracked = new Set(EQUIPMENT_TYPES.map((type) => type.id));
    for (const exercise of EXERCISES) for (const option of exercise.needs) for (const kit of option) expect(tracked.has(kit)).toBe(true);
    const typical = new Set<Kit>(TYPICAL_KIT);
    for (const muscle of MUSCLES) {
      expect(EXERCISES.some((exercise) => exercise.primary.includes(muscle.id) && wayToDo(exercise, typical))).toBe(true);
    }
  });
});

describe('generateWorkout', () => {
  it('never uses kit the gym does not have', () => {
    const available: Kit[] = ['dumbbells', 'bench'];
    const workout = generateWorkout({ muscles: ['chest', 'upper-back', 'quadriceps'], available, confirmed: available, goal: 'muscle', length: 6, seed: 7 });
    expect(workout.items.length).toBe(6);
    for (const item of workout.items) for (const kit of item.uses) expect(available).toContain(kit);
    expect(workout.items.every((item) => item.confirmed)).toBe(true);
  });

  it('covers every picked muscle when it can, big moves first and core last', () => {
    const workout = generateWorkout({ muscles: ['abs', 'chest', 'quadriceps'], available: TYPICAL_KIT, confirmed: [], goal: 'strength', length: 4, seed: 3 });
    const trained = new Set(workout.items.flatMap((item) => item.exercise.primary));
    expect(trained.has('abs') && trained.has('chest') && trained.has('quadriceps')).toBe(true);
    expect(workout.items[0]!.exercise.compound).toBe(true);
    expect(workout.items.at(-1)!.exercise.primary).toContain('abs');
    // Typical kit is never passed off as this gym's.
    expect(workout.items.filter((item) => item.uses.length > 0).every((item) => !item.confirmed)).toBe(true);
  });

  it('falls back to body weight, and says which muscles it could not cover', () => {
    const workout = generateWorkout({ muscles: ['chest', 'biceps'], available: [], confirmed: [], goal: 'endurance', length: 4, seed: 1 });
    expect(workout.items.every((item) => item.uses.length === 0)).toBe(true);
    expect(workout.uncovered).toEqual(['biceps']);
  });

  it('gives a different plan when shuffled, with the same shape', () => {
    const base = { muscles: ['quadriceps', 'gluteal', 'hamstring'] as const, available: TYPICAL_KIT, confirmed: [], goal: 'muscle' as const, length: 6 as const };
    const plans = [1, 2, 3, 4, 5].map((seed) => generateWorkout({ ...base, muscles: [...base.muscles], seed }).items.map((item) => item.exercise.id).join());
    expect(new Set(plans).size).toBeGreaterThan(1);
  });
});

describe('knownKit', () => {
  it('takes the gym’s published kit and member majority, and remembers what members say is missing', () => {
    const asp = MELBOURNE_GYMS.find((record) => record.location.id === 'australian-strength-performance')!;
    const kit = knownKit(asp, [
      { equipmentTypeId: 'dumbbells', yes: 3, no: 1 },
      { equipmentTypeId: 'leg_press', yes: 0, no: 2 },
      { equipmentTypeId: 'rower', yes: 1, no: 1 },
    ]);
    expect(kit.has.sort()).toEqual(['barbells', 'dumbbells', 'lifting_platform']);
    expect(kit.lacks).toEqual(['leg_press']);
  });
});

describe('exerciseName', () => {
  it('uses GymGO\'s name, and makes an unknown id readable rather than showing it raw', () => {
    expect(exerciseName('back-squat')).toBe('Barbell back squat');
    expect(exerciseName('romanian-deadlift')).toBe('Romanian deadlift');
    expect(exerciseName('')).toBe('This exercise');
  });
});

describe('addsWeight', () => {
  it('is true only for moves done with body weight alone, where a weight is added to you', () => {
    expect(addsWeight('pull-up')).toBe(true); // the bar holds you up
    expect(addsWeight('bench-dip')).toBe(true);
    expect(addsWeight('push-up')).toBe(true);
    expect(addsWeight('plank')).toBe(true);
    expect(addsWeight('lunge')).toBe(false); // dumbbells or none: a weight there is the dumbbells'
    expect(addsWeight('bench-press')).toBe(false);
    expect(addsWeight('no-such-move')).toBe(false);
  });
});

describe('swapping one exercise', () => {
  const plan = () => generateWorkout({ muscles: ['chest', 'triceps'], available: TYPICAL_KIT, confirmed: [], goal: 'muscle', length: 4, seed: 2 });

  it('puts in another move for the same muscle, with the kit there and not already in the plan', () => {
    const workout = plan();
    const swapped = swapInWorkout(workout, 0, { available: TYPICAL_KIT, confirmed: [], goal: 'muscle' });
    const before = workout.items[0]!;
    const after = swapped.items[0]!;
    expect(after.exercise.id).not.toBe(before.exercise.id);
    expect(after.exercise.primary).toContain(before.muscle ?? before.exercise.primary[0]);
    for (const kit of after.uses) expect(TYPICAL_KIT).toContain(kit);
    const ids = swapped.items.map((item) => item.exercise.id);
    expect(new Set(ids).size).toBe(ids.length);
    // Only that one changes, and it is dosed for the goal like the rest.
    expect(swapped.items.slice(1)).toEqual(workout.items.slice(1));
    expect(after.reps).toMatch(/8–10|10–15/);
  });

  it('goes through every option for the muscle, one per tap, and comes back round', () => {
    let workout = generateWorkout({ muscles: ['chest'], available: TYPICAL_KIT, confirmed: [], goal: 'muscle', length: 4, seed: 1 });
    const start = workout.items[0]!.exercise.id;
    const seen: string[] = [start];
    for (let tap = 0; tap < 30; tap += 1) {
      workout = swapInWorkout(workout, 0, { available: TYPICAL_KIT, confirmed: [], goal: 'muscle' });
      const id = workout.items[0]!.exercise.id;
      if (id === start) break;
      expect(seen).not.toContain(id);
      seen.push(id);
    }
    expect(workout.items[0]!.exercise.id).toBe(start);
    expect(seen.length).toBeGreaterThan(1);
  });

  it('keeps a hold a hold and a set of reps a set of reps', () => {
    const items = [{ exerciseId: 'plank' }, { exerciseId: 'crunch' }];
    const next = swapFor(items, 0, TYPICAL_KIT);
    // Another hold, timed rather than counted (a hollow hold, a side plank…).
    expect(next).not.toBeNull();
    expect(doseFor(next!, 'muscle').measure).toBe('time');
    // And a set of reps swaps to another set of reps.
    const crunch = swapFor([{ exerciseId: 'cable-crunch' }], 0, TYPICAL_KIT);
    expect(crunch && doseFor(crunch, 'muscle').measure).toBe('reps');
  });

  it('has nothing to offer when no other move for the muscle fits the kit', () => {
    // Body weight only, and the one chest move it allows already in place.
    const bodyWeightChest = EXERCISES.filter((exercise) => exercise.primary.includes('chest') && wayToDo(exercise, new Set()));
    expect(bodyWeightChest.length).toBeGreaterThan(0);
    const only = bodyWeightChest.map((exercise) => ({ exerciseId: exercise.id }));
    expect(swapFor(only, 0, [])).toBeNull();
  });
});

describe('a workout in a line or two', () => {
  it('names every exercise when they fit, and says how many more when they do not', () => {
    expect(exercisePreview(['incline-bench'])).toBe(exerciseName('incline-bench'));
    const ids = EXERCISES.slice(0, 9).map((exercise) => exercise.id);
    const line = exercisePreview(ids);
    const more = /and (\d+) more$/.exec(line);
    expect(more).not.toBeNull();
    const shown = line.replace(/ and \d+ more$/, '').split(', ');
    expect(shown.length + Number(more![1])).toBe(9);
    expect(shown).toEqual(ids.slice(0, shown.length).map(exerciseName));
  });
  it('always shows at least one name, however long', () => {
    expect(exercisePreview(['incline-bench', 'incline-bench'], 1)).toBe(`${exerciseName('incline-bench')} and 1 more`);
    expect(exercisePreview([])).toBe('');
  });
});

describe('holdsWeight', () => {
  it('gives a weight box to holds that can take one, not to cardio, reps or carries', () => {
    expect(['plank', 'side-plank', 'wall-sit', 'hollow-hold'].every(holdsWeight)).toBe(true);
    expect(holdsWeight('mountain-climber')).toBe(false);
    expect(holdsWeight('bench-press')).toBe(false);
    expect(holdsWeight('farmer-carry')).toBe(false);
    expect(holdsWeight('not-an-exercise')).toBe(false);
  });
});

