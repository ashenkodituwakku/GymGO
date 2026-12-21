import { describe, expect, it } from 'vitest';
import { keptPlan, planItemFor, planProblem, removeItem, replacePlanItem, repsShown, repsSpan, resizePerSet, topOf, weightSpan, withSets, type PlanItem } from './planEdit';
import { exerciseById } from './workout';

const item = (exerciseId: string, group?: string): PlanItem => ({ exerciseId, sets: 3, reps: '8–10', restSeconds: 90, ...(group ? { group } : {}) });

describe('editing a plan of your own', () => {
  it('plans an added exercise as the builder would, in reps a plan can keep', () => {
    expect(planItemFor(exerciseById('bench-press')!)).toEqual({ exerciseId: 'bench-press', sets: 4, reps: '8–10', restSeconds: 90 });
    expect(planItemFor(exerciseById('plank')!).reps).toBe('30–45 s');
    // A finisher's "see cue" becomes something a plan can keep.
    const finisher = planItemFor(exerciseById('row-intervals')!);
    expect(finisher).toEqual({ exerciseId: 'row-intervals', sets: 1, reps: '1', restSeconds: 0 });
    expect(planProblem([finisher], 'Day')).toBeNull();
  });

  it('removes one, and a superset left with one exercise is no superset', () => {
    expect(removeItem([item('a', 'A'), item('b', 'A'), item('c')], 0).map((each) => each.group ?? '-')).toEqual(['-', '-']);
  });

  it('keeps sets from 1 to 10', () => {
    expect(withSets(item('a'), 0).sets).toBe(1);
    expect(withSets(item('a'), 12).sets).toBe(10);
  });

  it('says what’s wrong by the server’s rules, and keeps reps written the usual way', () => {
    expect(planProblem([], 'Push')).toBe('Push: add at least one exercise.');
    expect(planProblem([{ ...item('bench-press'), reps: 'loads' }], 'Push')).toMatch(/Push, exercise 1: reps as a number/);
    expect(keptPlan([{ ...item('bench-press'), reps: '6-8' }], 'Push')[0]!.reps).toBe('6–8');
  });
});

describe('replacing an exercise in the builder', () => {
  const ex = (id: string) => exerciseById(id)!;

  it('keeps the sets, the superset, and the reps and rest when counted the same way', () => {
    const old: PlanItem = { exerciseId: 'bench-press', sets: 5, reps: '5', restSeconds: 180, group: 'A' };
    expect(replacePlanItem(old, ex('incline-db'))).toEqual({ exerciseId: 'incline-db', sets: 5, reps: '5', restSeconds: 180, group: 'A' });
  });

  it('takes its own reps and rest when counted another way', () => {
    const old: PlanItem = { exerciseId: 'bench-press', sets: 4, reps: '8–10', restSeconds: 120 };
    const plank = replacePlanItem(old, ex('plank'));
    expect(plank.sets).toBe(4);
    expect(plank.reps).toBe(planItemFor(ex('plank')).reps);
    expect(plank.reps).not.toBe('8–10');
  });
});

describe('a target for each set', () => {
  const pyramid: PlanItem = { exerciseId: 'bench-press', sets: 3, reps: '8–12', restSeconds: 120, setReps: ['12', '10', '8'] };

  it('follows the number of sets: the last again for a set added, the ones past the end dropped', () => {
    expect(withSets(pyramid, 4).setReps).toEqual(['12', '10', '8', '8']);
    expect(withSets(pyramid, 2).setReps).toEqual(['12', '10']);
    expect(withSets({ ...pyramid, setReps: undefined }, 4).setReps).toBeUndefined();
    expect(resizePerSet(['10–12', '8'], 1, '')).toEqual(['10–12']);
    expect(resizePerSet([60, null], 3, null)).toEqual([60, null, null]);
    expect(withSets({ ...pyramid, setWeights: [50, 55, 60] }, 4).setWeights).toEqual([50, 55, 60, 60]);
  });

  it('shows them in order, and the reps alone without them', () => {
    expect(repsShown(pyramid)).toBe('12, 10, 8');
    expect(repsShown({ reps: '8–10' })).toBe('8–10');
  });

  it('stands for them with their span where one target fits', () => {
    expect(repsSpan(['12', '10', '8'])).toBe('8–12');
    expect(repsSpan(['6-8', '10'])).toBe('6–10');
    expect(repsSpan(['30 s', '45 s'])).toBe('30 s');
    expect(repsSpan(['12', 'lots'])).toBeNull();
  });

  it('holds the heaviest of each set’s weights, and spans them for a line', () => {
    expect(topOf([60, null, 80])).toBe(80);
    expect(topOf([null, null])).toBeUndefined();
    expect(weightSpan({ weight: 80, setWeights: [60, null, 80] })).toEqual({ low: 60, high: 80 });
    expect(weightSpan({ weight: 70 })).toEqual({ low: 70, high: 70 });
    expect(weightSpan({})).toBeNull();
  });

  it('is checked by the server’s rules: one per set, and dropped when they’re all the same', () => {
    expect(planProblem([{ ...pyramid, setReps: ['12', '10'] }], 'Push')).toMatch(/a target for each set/);
    expect(planProblem([{ ...pyramid, setReps: ['12', 'x', '8'] }], 'Push')).toMatch(/a target for each set/);
    expect(keptPlan([{ ...pyramid, setReps: ['12', '10-11', '8'] }], 'Push')[0]!.setReps).toEqual(['12', '10–11', '8']);
    expect(keptPlan([{ ...pyramid, setReps: ['10', '10', '10'] }], 'Push')[0]!.setReps).toBeUndefined();
  });
});
