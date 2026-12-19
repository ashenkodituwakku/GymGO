import { describe, expect, it } from 'vitest';
import { keptPlan, planItemFor, planProblem, removeItem, replacePlanItem, withSets, type PlanItem } from './planEdit';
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
