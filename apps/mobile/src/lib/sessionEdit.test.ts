import { describe, expect, it } from 'vitest';
import { aimHint, checkEdits, clockText, draftsOf, fillBlanks, finishFor, minutesOf, parseClock, pastWorkoutName, pastWorkoutWhen, whenFor } from './sessionEdit';
import type { TrainingSession } from './training';

const session: TrainingSession = {
  id: 's1',
  name: 'Push',
  unit: 'kg',
  startedAt: '2026-10-01T07:00:00.000Z',
  finishedAt: '2026-10-01T07:52:00.000Z',
  workoutId: null,
  gymId: null,
  exercises: [
    { exerciseId: 'bench-press', sets: [{ weight: 60, reps: 10, kind: 'warmup' }, { weight: 100, reps: 5, rpe: 8 }, { weight: 100, reps: 0 }] },
    { exerciseId: 'push-up', sets: [{ weight: null, reps: 20 }] },
  ],
};

describe('editing a logged workout', () => {
  it('turns its sets into rows and back unchanged, leaving out sets never done', () => {
    const drafts = draftsOf(session);
    expect(drafts[0]!.sets).toEqual([
      { weight: '60', reps: '10', done: true, kind: 'warmup' },
      { weight: '100', reps: '5', done: true, rpe: 8 },
    ]);
    expect(drafts[1]!.sets).toEqual([{ weight: '', reps: '20', done: true }]);
    const back = checkEdits(drafts, 'kg');
    expect(back).toEqual({ ok: true, exercises: [{ exerciseId: 'bench-press', sets: [{ weight: 60, reps: 10, kind: 'warmup' }, { weight: 100, reps: 5, rpe: 8 }] }, { exerciseId: 'push-up', sets: [{ weight: null, reps: 20 }] }] });
    // A rated set made a warm-up keeps no RPE.
    const warmed = draftsOf(session);
    warmed[0]!.sets[1] = { ...warmed[0]!.sets[1]!, kind: 'warmup' };
    warmed[0]!.sets.push({ weight: '100', reps: '5', done: true });
    const saved = checkEdits(warmed, 'kg');
    expect(saved.ok && saved.exercises[0]!.sets[1]).toEqual({ weight: 100, reps: 5, kind: 'warmup' });
  });

  it('says what’s wrong, naming the exercise and set, rather than dropping it', () => {
    const drafts = draftsOf(session);
    drafts[0]!.sets[1]!.reps = '';
    // Named as the screen names it: the warm-up isn't counted among the sets.
    expect(checkEdits(drafts, 'kg')).toEqual({ ok: false, problem: 'Barbell bench press, set 1: type how many reps, or remove the set.' });
    drafts[0]!.sets[1]!.reps = '5';
    drafts[1]!.sets[0]!.weight = 'ten';
    expect(checkEdits(drafts, 'kg')).toEqual({ ok: false, problem: 'Push-up, set 1: that weight doesn’t read as a number of kg.' });
  });

  it('leaves out an exercise with no sets left, but keeps a set that isn’t a warm-up', () => {
    const drafts = draftsOf(session);
    drafts[1]!.sets = [];
    const back = checkEdits(drafts, 'kg');
    expect(back.ok && back.exercises.map((logged) => logged.exerciseId)).toEqual(['bench-press']);
    drafts[0]!.sets = drafts[0]!.sets.slice(0, 1);
    expect(checkEdits(drafts, 'kg')).toEqual({ ok: false, problem: 'Keep at least one set that isn’t a warm-up, or delete the workout instead.' });
  });

  it('works out when it finished from how many minutes it took', () => {
    expect(minutesOf(session)).toBe(52);
    expect(finishFor(session.startedAt, '75')).toBe('2026-10-01T08:15:00.000Z');
    expect(finishFor(session.startedAt, '0')).toBeNull();
    expect(finishFor(session.startedAt, '1441')).toBeNull();
    expect(finishFor(session.startedAt, '45.5')).toBeNull();
  });
});

describe('when a workout was', () => {
  it('reads a start time typed the usual ways', () => {
    expect(parseClock('6:30 pm')).toEqual({ hours: 18, minutes: 30 });
    expect(parseClock('6.30pm')).toEqual({ hours: 18, minutes: 30 });
    expect(parseClock('6 PM')).toEqual({ hours: 18, minutes: 0 });
    expect(parseClock('6:30 p.m.')).toEqual({ hours: 18, minutes: 30 });
    expect(parseClock('12:05 am')).toEqual({ hours: 0, minutes: 5 });
    expect(parseClock('12 pm')).toEqual({ hours: 12, minutes: 0 });
    expect(parseClock('18:30')).toEqual({ hours: 18, minutes: 30 });
    expect(parseClock('0630')).toEqual({ hours: 6, minutes: 30 });
    expect(parseClock('7')).toEqual({ hours: 7, minutes: 0 });
    for (const bad of ['', '25:00', '6:75', '13 pm', '0 am', 'soon', '6:3']) expect(parseClock(bad)).toBeNull();
  });

  it('writes a time of day the way GymGO does', () => {
    expect(clockText(new Date(2026, 10, 24, 18, 5))).toBe('6:05 pm');
    expect(clockText(new Date(2026, 10, 24, 0, 30))).toBe('12:30 am');
    expect(clockText(new Date(2026, 10, 24, 12, 0))).toBe('12:00 pm');
  });

  it('moves a workout to the day and time picked', () => {
    const now = new Date(2026, 10, 25, 9, 0);
    const original = { startedAt: new Date(2026, 10, 25, 7, 0, 41).toISOString() };
    const moved = whenFor({ day: '2026-11-23', start: '6:30 pm', minutes: '50' }, original, now);
    expect(moved).toEqual({ ok: true, startedAt: new Date(2026, 10, 23, 18, 30).toISOString(), finishedAt: new Date(2026, 10, 23, 19, 20).toISOString() });
    // Left as it was: the start keeps its seconds.
    const kept = whenFor({ day: '2026-11-25', start: '7:00 am', minutes: '45' }, original, now);
    expect(kept).toEqual({ ok: true, startedAt: original.startedAt, finishedAt: new Date(Date.parse(original.startedAt) + 45 * 60_000).toISOString() });
  });

  it('says what’s wrong with a time that can’t be', () => {
    const now = new Date(2026, 10, 25, 9, 0);
    const original = { startedAt: new Date(2026, 10, 25, 7, 0).toISOString() };
    expect(whenFor({ day: '2026-11-25', start: '8:30 am', minutes: '60' }, original, now)).toEqual({ ok: false, problem: 'That would finish in the future. Pick an earlier day or time.' });
    expect(whenFor({ day: '2026-11-25', start: 'later', minutes: '60' }, original, now)).toMatchObject({ ok: false, problem: 'Type the start time like 6:30 pm or 18:30.' });
    expect(whenFor({ day: '2026-11-24', start: '7 pm', minutes: '0' }, original, now)).toMatchObject({ ok: false });
  });
});

describe('logging a workout afterwards', () => {
  const at = (day: number, hour: number, minute: number, minutes: number) => {
    const started = new Date(2026, 11, day, hour, minute);
    return { startedAt: started.toISOString(), finishedAt: new Date(started.getTime() + minutes * 60_000).toISOString() };
  };

  it('starts at your usual time, for your usual length, on the day picked', () => {
    const now = new Date(2026, 11, 8, 12, 0);
    const log = [at(7, 18, 2, 52), at(5, 17, 40, 61), at(3, 18, 31, 47), at(1, 6, 0, 75), at(6, 18, 10, 58)];
    // The middle start of 6:00, 5:40, 6:02, 6:10 and 6:31 pm is 6:02, to the nearest 5 minutes 6:00; the middle length 58, so 60.
    expect(pastWorkoutWhen(log, '2026-12-07', now)).toEqual({ day: '2026-12-07', start: '6:00 pm', minutes: '60' });
    // With nothing logged yet: 6 pm, for an hour.
    expect(pastWorkoutWhen([], '2026-12-02', now)).toEqual({ day: '2026-12-02', start: '6:00 pm', minutes: '60' });
  });

  it('never starts on a day still to come, or ends in the future today', () => {
    const now = new Date(2026, 11, 8, 12, 0);
    expect(pastWorkoutWhen([], '2026-12-09', now).day).toBe('2026-12-08');
    expect(pastWorkoutWhen([], 'soon', now).day).toBe('2026-12-08');
    expect(pastWorkoutWhen([], undefined, now).day).toBe('2026-12-08');
    // 6 pm hasn't come today: it finishes by noon instead.
    expect(pastWorkoutWhen([], '2026-12-08', now)).toEqual({ day: '2026-12-08', start: '11:00 am', minutes: '60' });
    const when = pastWorkoutWhen([], '2026-12-08', now);
    expect(whenFor(when, null, now)).toMatchObject({ ok: true, finishedAt: new Date(2026, 11, 8, 12, 0).toISOString() });
    // Twenty past midnight: from midnight, for twenty minutes.
    const early = new Date(2026, 11, 8, 0, 20);
    expect(pastWorkoutWhen([], undefined, early)).toEqual({ day: '2026-12-08', start: '12:00 am', minutes: '20' });
    expect(whenFor(pastWorkoutWhen([], undefined, early), null, early)).toMatchObject({ ok: true });
  });

  it('asks for what a new workout still needs', () => {
    expect(checkEdits([], 'kg', { fresh: true })).toEqual({ ok: false, problem: 'Add an exercise and the sets you did.' });
    const warmUpOnly = [{ exerciseId: 'barbell-bench-press', measure: 'reps' as const, sets: [{ weight: '40', reps: '10', done: true, kind: 'warmup' as const }] }];
    expect(checkEdits(warmUpOnly, 'kg', { fresh: true })).toEqual({ ok: false, problem: 'Add at least one set that isn’t a warm-up.' });
    expect(checkEdits(warmUpOnly, 'kg')).toMatchObject({ ok: false, problem: 'Keep at least one set that isn’t a warm-up, or delete the workout instead.' });
  });

  it('counts a blank box as its grey number, and keeps what was typed', () => {
    const drafts = [
      { exerciseId: 'bench-press', measure: 'reps' as const, sets: [{ weight: '', reps: '', done: true }, { weight: '62.5', reps: '', done: true }] },
      { exerciseId: 'plank', measure: 'time' as const, sets: [{ weight: '', reps: '', done: true }] },
      { exerciseId: 'pull-up', measure: 'reps' as const, sets: [{ weight: '', reps: '7', done: true }] },
    ];
    const hints = [
      [{ weight: '60', reps: '8' }, { weight: '60', reps: '6' }],
      [{ weight: '', reps: '', time: '1:00' }],
      [{ weight: '', reps: '9' }],
    ];
    const filled = fillBlanks(drafts, (exercise, set) => hints[exercise]?.[set] ?? null);
    expect(filled[0]!.sets).toEqual([{ weight: '60', reps: '8', done: true }, { weight: '62.5', reps: '6', done: true }]);
    expect(filled[1]!.sets[0]).toEqual({ weight: '', reps: '', done: true, time: '1:00' });
    // Body weight stays body weight; the reps typed stay.
    expect(filled[2]!.sets[0]).toEqual({ weight: '', reps: '7', done: true });
    expect(checkEdits(filled, 'kg', { fresh: true })).toMatchObject({ ok: true, exercises: [{ exerciseId: 'bench-press', sets: [{ weight: 60, reps: 8 }, { weight: 62.5, reps: 6 }] }, { exerciseId: 'plank', sets: [{ weight: null, reps: 0, seconds: 60 }] }, { exerciseId: 'pull-up', sets: [{ weight: null, reps: 7 }] }] });
  });

  it('names it for its time of day, as a workout started empty', () => {
    expect(pastWorkoutName('6:00 pm')).toBe('Evening workout');
    expect(pastWorkoutName('7:15 am')).toBe('Morning workout');
    expect(pastWorkoutName('13:30')).toBe('Afternoon workout');
    expect(pastWorkoutName('11 pm')).toBe('Night workout');
    expect(pastWorkoutName('soon')).toBe('Workout');
  });

  it('stands a planned range for its lower end when there’s no last time', () => {
    expect(aimHint('8–12')).toEqual({ weight: '', reps: '8' });
    expect(aimHint('5')).toEqual({ weight: '', reps: '5' });
    expect(aimHint('30–45 s')).toBeNull();
    expect(aimHint(undefined)).toBeNull();
  });
});
