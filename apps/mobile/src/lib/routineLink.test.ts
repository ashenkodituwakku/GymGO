import { describe, expect, it } from 'vitest';
import { packRoutine, routineLink, unpackRoutine, type SharedRoutine } from './routineLink';

const routine: SharedRoutine = {
  name: 'Push — heavy',
  items: [
    { exerciseId: 'bench-press', sets: 4, reps: '6–8', restSeconds: 150 },
    { exerciseId: 'ohp', sets: 3, reps: '8–10', restSeconds: 90, group: 'A' },
    { exerciseId: 'mine-abcdefghij', sets: 3, reps: '12', restSeconds: 60 },
  ],
  note: 'Seat on 4.\nSlow on the way down, café-style.',
  goal: 'strength',
  muscles: ['chest', 'deltoids'],
};

/** A code as a link would carry it, from anything at all. */
const encode = (value: unknown) => btoa(encodeURIComponent(JSON.stringify(value)).replace(/%([0-9A-F]{2})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

describe('a workout as a link', () => {
  it('packs GymGO’s exercises and reads them back, leaving your own out', () => {
    const packed = packRoutine(routine)!;
    expect(packed.leftOut).toBe(1);
    expect(packed.code).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(unpackRoutine(packed.code)).toEqual({ ...routine, items: routine.items.slice(0, 2) });
    expect(routineLink(packed.code)).toBe(`https://gymgo.site/routine?r=${packed.code}`);
    expect(routineLink('abc', 'http://127.0.0.1:8081')).toBe('http://127.0.0.1:8081/routine?r=abc');
  });

  it('has no link for a workout of only your own exercises', () => {
    expect(packRoutine({ ...routine, items: [routine.items[2]!] })).toBeNull();
  });

  it('reads a link as strictly as the server reads a workout', () => {
    // Junk, a wrong version, nothing it knows.
    expect(unpackRoutine('')).toBeNull();
    expect(unpackRoutine('not a code!')).toBeNull();
    expect(unpackRoutine(encode({ hello: 1 }))).toBeNull();
    expect(unpackRoutine(encode([2, 'x', null, null, [], [['bench-press', 3, '8', 60]]]))).toBeNull();
    expect(unpackRoutine(encode([1, 'x', null, null, [], [['made-up', 3, '8', 60]]]))).toBeNull();
    // Numbers out of bounds spoil it.
    expect(unpackRoutine(encode([1, 'x', null, null, [], [['bench-press', 50, '8', 60]]]))).toBeNull();
    expect(unpackRoutine(encode([1, 'x', null, null, [], [['bench-press', 3, '8', 9999]]]))).toBeNull();
    // An unknown exercise among known ones is left out; odd groups, goals and muscles dropped; text tidied and cut.
    const read = unpackRoutine(encode([1, `  Legs\u0000\u202E ${'x'.repeat(200)}`, 'a\u0007b', 'world-domination', ['quadriceps', 'nose'], [['made-up', 3, '8', 60], ['back-squat', 5, '5', 180, 'Z']]]))!;
    expect(read.items).toEqual([{ exerciseId: 'back-squat', sets: 5, reps: '5', restSeconds: 180 }]);
    expect(read.name.startsWith('Legs x')).toBe(true);
    expect(read.name.length).toBe(80);
    expect(read.note).toBe('ab');
    expect(read.goal).toBeNull();
    expect(read.muscles).toEqual(['quadriceps']);
    // No name is a shared workout.
    expect(unpackRoutine(encode([1, '', null, null, [], [['back-squat', 5, '5', 180]]]))!.name).toBe('A shared workout');
    // Too long to be a real link.
    expect(unpackRoutine('a'.repeat(5000))).toBeNull();
  });
});
