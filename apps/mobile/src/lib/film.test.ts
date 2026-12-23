import { describe, expect, it } from 'vitest';
import { FILM, filmOf, INTRO, LIFT, linesOf, OUTRO, partAt } from './film';
import type { TrainingSession } from './training';

const session = (ids: string[], weight: number | null = 60): TrainingSession => ({
  id: 'a',
  name: 'Push day',
  unit: 'kg',
  startedAt: '2026-12-23T08:00:00Z',
  finishedAt: '2026-12-23T08:52:00Z',
  workoutId: null,
  gymId: null,
  exercises: ids.map((exerciseId) => ({ exerciseId, sets: [{ weight, reps: 8 }, { weight, reps: 6 }] })) as TrainingSession['exercises'],
});
const EIGHT = ['bench-press', 'incline-db', 'ohp', 'cable-fly', 'pushdown', 'back-squat', 'rdl', 'plank'];

describe('filmOf', () => {
  it('shows each exercise with its sets, then the totals', () => {
    const film = filmOf(session(['bench-press', 'ohp']), [])!;
    expect(film.lifts.map((lift) => lift.exerciseId)).toEqual(['bench-press', 'ohp']);
    expect(film.lifts[0]!.line.replace(/\u00a0/g, ' ')).toBe('2 sets · best 60 kg × 8');
    expect(film.sets).toBe(4);
    expect(film.more).toBe(0);
    expect(film.lifted).toContain('kg');
    expect(film.seconds).toBeCloseTo(INTRO + 2 * LIFT + OUTRO);
  });
  it('keeps the records when there are too many to show, in the order they were done', () => {
    const film = filmOf(session(EIGHT), [{ exerciseId: 'rdl' }] as never)!;
    expect(film.lifts).toHaveLength(6);
    expect(film.lifts.map((lift) => lift.exerciseId)).toEqual([...EIGHT.slice(0, 5), 'rdl']);
    expect(film.lifts.filter((lift) => lift.record)).toHaveLength(1);
    expect(film.more).toBe(2);
    expect(film.records).toBe(1);
  });
  it('says nothing about weight when there was none, and counts what it can’t draw', () => {
    const film = filmOf(session(['push-up', 'my-own-thing'], null), [])!;
    expect(film.lifted).toBeNull();
    expect(film.lifts.length + film.more).toBe(2);
  });
  it('is nothing for a workout with no sets', () => {
    expect(filmOf({ ...session([]), exercises: [] }, [])).toBeNull();
  });
});

describe('partAt', () => {
  const film = filmOf(session(['bench-press', 'ohp']), [])!;
  it('goes through every part, once each and in order', () => {
    const parts: string[] = [];
    for (let k = 0; k <= film.seconds * FILM.fps; k += 1) {
      const part = partAt(film, k / FILM.fps);
      const name = part.kind === 'lift' ? `lift${part.index}` : part.kind;
      if (parts[parts.length - 1] !== name) parts.push(name);
      expect(part.along).toBeGreaterThanOrEqual(0);
      expect(part.along).toBeLessThanOrEqual(1);
    }
    expect(parts).toEqual(['intro', 'lift0', 'lift1', 'outro']);
  });
  it('stays inside the film', () => {
    expect(partAt(film, -3).kind).toBe('intro');
    expect(partAt(film, 99).kind).toBe('outro');
    expect(partAt(film, 99).along).toBeCloseTo(1);
  });
});

describe('linesOf', () => {
  const width = (text: string) => text.length * 10;
  it('breaks between words, and cuts what won’t fit', () => {
    expect(linesOf('Barbell bench press', 200, width)).toEqual(['Barbell bench press']);
    expect(linesOf('Barbell bench press', 140, width)).toEqual(['Barbell bench', 'press']);
    const cut = linesOf('One two three four five six seven', 80, width, 2);
    expect(cut).toHaveLength(2);
    expect(cut[1]!.endsWith('…')).toBe(true);
    expect(cut.every((line) => width(line) <= 80)).toBe(true);
  });
});
