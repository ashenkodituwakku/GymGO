import { describe, expect, it } from 'vitest';
import { dragTo, groupName, groupOf, leaveGroup, linkWithNext, nextUp, restAfter, supersetCandidates, supersetWith, tidyGroups, unlink } from './supersets';

type Item = { id: string; group?: string; restSeconds: number; sets: Array<{ done: boolean; kind?: string }> };
const item = (id: string, sets: number, restSeconds = 60, group?: string, done = 0): Item => ({
  id,
  restSeconds,
  ...(group ? { group } : {}),
  sets: Array.from({ length: sets }, (_, at) => ({ done: at < done })),
});
const groups = (items: ReadonlyArray<{ group?: string }>) => items.map((each) => each.group ?? '-').join('');

describe('grouping', () => {
  it('pairs an exercise with the next, and a third joins the same group', () => {
    const plan = [item('a', 3), item('b', 3), item('c', 3), item('d', 3)];
    const two = linkWithNext(plan, 1);
    expect(groups(two)).toBe('-AA-');
    const three = linkWithNext(two, 2);
    expect(groups(three)).toBe('-AAA');
    expect(groupOf(three, 3)).toMatchObject({ letter: 'A', kind: 'circuit', members: [1, 2, 3], position: 3 });
    expect(groupName(groupOf(two, 1)!)).toBe('Superset A');
  });

  it('merges two groups that meet, and keeps letters in order', () => {
    let plan = [item('a', 3), item('b', 3), item('c', 3), item('d', 3)];
    plan = linkWithNext(plan, 2); // c+d
    expect(groups(plan)).toBe('--AA');
    plan = linkWithNext(plan, 0); // a+b, before them: A
    expect(groups(plan)).toBe('AABB');
    plan = linkWithNext(plan, 1); // b with c: one group
    expect(groups(plan)).toBe('AAAA');
  });

  it('unlinks an exercise, leaving what stays two or more grouped', () => {
    const plan = tidyGroups([item('a', 3, 60, 'A'), item('b', 3, 60, 'A'), item('c', 3, 60, 'A'), item('d', 3, 60, 'A')]);
    expect(groups(unlink(plan, 1))).toBe('--AA');
    expect(groups(unlink(plan, 0))).toBe('-AAA');
    expect(groups(unlink(plan, 3))).toBe('AAA-');
    const pair = tidyGroups([item('a', 3, 60, 'A'), item('b', 3, 60, 'A')]);
    expect(groups(unlink(pair, 0))).toBe('--');
  });

  it('never leaves a group of one, or a group apart', () => {
    expect(groups(tidyGroups([item('a', 3, 60, 'Q'), item('b', 3), item('c', 3, 60, 'Q'), item('d', 3, 60, 'Q')]))).toBe('--AA');
    expect(groups(tidyGroups([item('a', 3, 60, 'Z'), item('b', 3, 60, 'Z'), item('c', 3, 60, 'Y'), item('d', 3, 60, 'Y')]))).toBe('AABB');
  });

  it('pairs an exercise with any other, which moves to sit beside it', () => {
    const ids = (items: ReadonlyArray<{ id: string }>) => items.map((each) => each.id).join('');
    const plan = [item('a', 3), item('b', 3), item('c', 3), item('d', 3)];
    // a with c: c comes up beside a.
    const ac = supersetWith(plan, 0, 2);
    expect(`${ids(ac)} ${groups(ac)}`).toBe('acbd AA--');
    // d with a, from a's menu: d joins the group after c, making a circuit.
    const acd = supersetWith(ac, 0, 3);
    expect(`${ids(acd)} ${groups(acd)}`).toBe('acdb AAA-');
    // From the last one's menu, an earlier one comes down to it.
    const db = supersetWith(plan, 3, 0);
    expect(`${ids(db)} ${groups(db)}`).toBe('bcda --AA');
    // One already in a group leaves it, and what it leaves stays a group if it can.
    const circuit = tidyGroups([item('a', 3, 60, 'A'), item('b', 3, 60, 'A'), item('c', 3, 60, 'A'), item('d', 3)]);
    const moved = supersetWith(circuit, 3, 1);
    expect(`${ids(moved)} ${groups(moved)}`).toBe('acdb AABB');
    // Its sets go with it.
    const started = [item('a', 3, 60, undefined, 2), item('b', 3), item('c', 2, 90, undefined, 1)];
    expect(supersetWith(started, 1, 2)[2]).toEqual({ ...started[2], group: 'A' });
  });

  it('takes one out of its group, keeping the rest together', () => {
    const ids = (items: ReadonlyArray<{ id: string }>) => items.map((each) => each.id).join('');
    const circuit = tidyGroups([item('a', 3, 60, 'A'), item('b', 3, 60, 'A'), item('c', 3, 60, 'A'), item('d', 3)]);
    // The middle one steps out to just after the group: a and c stay a superset.
    const middle = leaveGroup(circuit, 1);
    expect(`${ids(middle)} ${groups(middle)}`).toBe('acbd AA--');
    // The first or last stays where it is.
    expect(`${ids(leaveGroup(circuit, 0))} ${groups(leaveGroup(circuit, 0))}`).toBe('abcd -AA-');
    expect(`${ids(leaveGroup(circuit, 2))} ${groups(leaveGroup(circuit, 2))}`).toBe('abcd AA--');
    // A superset left by either one is no group at all; one on its own is untouched.
    expect(groups(leaveGroup(tidyGroups([item('a', 3, 60, 'A'), item('b', 3, 60, 'A')]), 1))).toBe('--');
    expect(leaveGroup(circuit, 3)).toEqual(circuit);
  });

  it('offers every other exercise not already in its group', () => {
    const plan = tidyGroups([item('a', 3, 60, 'A'), item('b', 3, 60, 'A'), item('c', 3), item('d', 3)]);
    expect(supersetCandidates(plan, 0)).toEqual([2, 3]);
    expect(supersetCandidates(plan, 2)).toEqual([0, 1, 3]);
    expect(supersetCandidates([item('a', 3)], 0)).toEqual([]);
    // Nothing changes for one that can't join.
    expect(groups(supersetWith(plan, 0, 1))).toBe('AA--');
    expect(groups(supersetWith(plan, 0, 0))).toBe('AA--');
  });

  it('has no group info for an exercise on its own', () => {
    expect(groupOf([item('a', 3), item('b', 3)], 0)).toBeNull();
  });
});

describe('rest', () => {
  it('on its own: after every set but the last', () => {
    const plan = [item('a', 3, 90, undefined, 1)];
    expect(restAfter(plan, 0, 0)).toBe(90);
    expect(restAfter(plan, 0, 2)).toBe(0);
  });

  it('in a superset: none until both have done the round, then the longer rest', () => {
    const halfway = [item('a', 3, 60, 'A', 1), item('b', 3, 90, 'A', 0)];
    expect(restAfter(halfway, 0, 0)).toBe(0);
    const round = [item('a', 3, 60, 'A', 1), item('b', 3, 90, 'A', 1)];
    expect(restAfter(round, 1, 0)).toBe(90);
  });

  it('never before a drop set: it follows straight on', () => {
    const plan = [{ ...item('a', 3, 90, undefined, 1), sets: [{ done: true }, { done: false, kind: 'drop' }, { done: false }] }];
    expect(restAfter(plan, 0, 0)).toBe(0);
    expect(restAfter(plan, 0, 1)).toBe(90);
  });

  it('a minute at most after a warm-up', () => {
    const plan = [{ ...item('a', 3, 180, undefined, 1), sets: [{ done: true, kind: 'warmup' }, { done: false }, { done: false }] }];
    expect(restAfter(plan, 0, 0)).toBe(60);
    const short = [{ ...item('a', 2, 45, undefined, 1), sets: [{ done: true, kind: 'warmup' }, { done: false }] }];
    expect(restAfter(short, 0, 0)).toBe(45);
  });

  it('none after the last round, even with uneven sets', () => {
    const last = [item('a', 3, 60, 'A', 3), item('b', 2, 60, 'A', 2)];
    // b has only 2 sets: round 3 is a's alone, and it's the last.
    expect(restAfter(last, 0, 2)).toBe(0);
    const second = [item('a', 3, 60, 'A', 2), item('b', 2, 60, 'A', 2)];
    expect(restAfter(second, 1, 1)).toBe(60);
  });
});

describe('dragging into a new order', () => {
  const order = (items: Item[]) => `${items.map((each) => each.id).join('')} ${groups(items)}`;

  it('moves one exercise, the others closing up', () => {
    const plan = [item('a', 3), item('b', 3), item('c', 3), item('d', 3)];
    expect(order(dragTo(plan, 0, 2))).toBe('bcad ----');
    expect(order(dragTo(plan, 3, 0))).toBe('dabc ----');
    expect(order(dragTo(plan, 1, 1))).toBe('abcd ----');
  });

  it('joins a group when dropped between two of it', () => {
    const plan = [item('a', 3), item('b', 3, 60, 'A'), item('c', 3, 60, 'A'), item('d', 3)];
    expect(order(dragTo(plan, 0, 1))).toBe('bacd AAA-');
    expect(order(dragTo(plan, 3, 2))).toBe('abdc -AAA');
  });

  it('leaves its group when dragged away, and a pair left with one is undone', () => {
    const pair = [item('a', 3, 60, 'A'), item('b', 3, 60, 'A'), item('c', 3), item('d', 3)];
    expect(order(dragTo(pair, 0, 3))).toBe('bcda ----');
    const circuit = [item('a', 3, 60, 'A'), item('b', 3, 60, 'A'), item('c', 3, 60, 'A'), item('d', 3)];
    // The middle one out: the other two close up and stay together.
    expect(order(dragTo(circuit, 1, 3))).toBe('acdb AA--');
  });

  it('stays in its group when it only changes places inside it, or lands at its edge', () => {
    const circuit = [item('a', 3, 60, 'A'), item('b', 3, 60, 'A'), item('c', 3, 60, 'A'), item('d', 3)];
    expect(order(dragTo(circuit, 0, 2))).toBe('bcad AAA-');
    const pair = [item('a', 3), item('b', 3, 60, 'A'), item('c', 3, 60, 'A')];
    expect(order(dragTo(pair, 1, 2))).toBe('acb -AA');
  });

  it('joins the group it lands inside, leaving its own', () => {
    const two = [item('a', 3, 60, 'A'), item('b', 3, 60, 'A'), item('c', 3, 60, 'B'), item('d', 3, 60, 'B')];
    expect(order(dragTo(two, 0, 2))).toBe('bcad -AAA');
  });
});

describe('next up', () => {
  it('goes round the group before the next set of the first', () => {
    expect(nextUp([item('a', 3, 60, 'A', 1), item('b', 3, 60, 'A', 0), item('c', 3)])).toBe(1);
    expect(nextUp([item('a', 3, 60, 'A', 1), item('b', 3, 60, 'A', 1), item('c', 3)])).toBe(0);
    expect(nextUp([item('a', 3, 60, 'A', 3), item('b', 3, 60, 'A', 3), item('c', 3)])).toBe(2);
    expect(nextUp([item('a', 1, 60, undefined, 1)])).toBe(-1);
  });

  it('is the first with a set left when there are no groups', () => {
    expect(nextUp([item('a', 2, 60, undefined, 2), item('b', 2)])).toBe(1);
  });
});

describe('adding several as one group', () => {
  it('makes the new ones a superset or circuit after the rest, and leaves one alone', async () => {
    const { addAsGroup } = await import('./supersets');
    const items = [{ exerciseId: 'a', group: 'A' }, { exerciseId: 'b', group: 'A' }, { exerciseId: 'c' }];
    expect(addAsGroup(items, [{ exerciseId: 'x' }, { exerciseId: 'y' }]).map((item) => `${item.exerciseId}${item.group ?? ''}`)).toEqual(['aA', 'bA', 'c', 'xB', 'yB']);
    expect(addAsGroup<{ exerciseId: string; group?: string }>([], [{ exerciseId: 'x' }, { exerciseId: 'y' }, { exerciseId: 'z' }]).map((item) => item.group)).toEqual(['A', 'A', 'A']);
    expect(addAsGroup(items, [{ exerciseId: 'x' }]).map((item) => item.group ?? '')).toEqual(['A', 'A', '', '']);
  });
});
