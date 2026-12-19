import { afterEach, describe, expect, it } from 'vitest';
import { lengthUnitFor, setLengthUnit } from './bodyMeasures';
import { calendarMonth, calendarYear, sessionsByDay } from './calendar';
import { setWeightUnit, unitFor, type TrainingSession } from './training';
import { daysIntoWeek, setFirstWeekday, weekStartOf, weekdayInitials } from './weekStart';

afterEach(() => {
  setFirstWeekday(1);
  setWeightUnit(null);
  setLengthUnit(null);
});

const session = (startedAt: string): TrainingSession => ({ id: startedAt, name: 'Push', unit: 'kg', startedAt, finishedAt: startedAt, workoutId: null, gymId: null, exercises: [{ exerciseId: 'bench-press', sets: [{ weight: 60, reps: 8 }] }] });
const day = (date: Date) => `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;

describe('the first day of the week', () => {
  it('starts weeks on Monday, Sunday or Saturday', () => {
    const wednesday = new Date(2026, 11, 16, 15);
    expect(day(weekStartOf(wednesday, 1))).toBe('2026-12-14');
    expect(day(weekStartOf(wednesday, 0))).toBe('2026-12-13');
    expect(day(weekStartOf(wednesday, 6))).toBe('2026-12-12');
    expect(daysIntoWeek(new Date(2026, 11, 13), 0)).toBe(0);
    expect(weekdayInitials(1).join('')).toBe('MTWTFSS');
    expect(weekdayInitials(0).join('')).toBe('SMTWTFS');
    expect(weekdayInitials(6).join('')).toBe('SSMTWTF');
  });

  it('lays out the calendar and counts weeks from it', () => {
    // 1 December 2026 is a Tuesday.
    const byDay = sessionsByDay([]);
    expect(calendarMonth(2026, 11, byDay).weeks[0]!.findIndex((cell) => cell.inMonth)).toBe(1);
    setFirstWeekday(0);
    expect(calendarMonth(2026, 11, byDay).weeks[0]!.findIndex((cell) => cell.inMonth)).toBe(2);
    setFirstWeekday(6);
    expect(calendarMonth(2026, 11, byDay).weeks[0]!.findIndex((cell) => cell.inMonth)).toBe(3);
    // A Sunday and the Monday after: two weeks from Monday, one from Sunday.
    const log = [session(new Date(2026, 11, 13, 10).toISOString()), session(new Date(2026, 11, 14, 10).toISOString())];
    setFirstWeekday(1);
    expect(calendarYear(2026, log).weeks).toBe(2);
    setFirstWeekday(0);
    expect(calendarYear(2026, log).weeks).toBe(1);
  });
});

describe('units you choose', () => {
  it('weighs in your choice, else your country’s', () => {
    expect(unitFor('AU')).toBe('kg');
    expect(unitFor('US')).toBe('lb');
    setWeightUnit('lb');
    expect(unitFor('AU')).toBe('lb');
    setWeightUnit('kg');
    expect(unitFor('US')).toBe('kg');
  });

  it('measures in your choice, else what goes with your weight unit', () => {
    expect(lengthUnitFor('kg')).toBe('cm');
    expect(lengthUnitFor('lb')).toBe('in');
    setLengthUnit('in');
    expect(lengthUnitFor('kg')).toBe('in');
  });
});

describe('how much warming up', () => {
  it('ramps a barbell in fewer or more steps', async () => {
    const { warmUpSets, stepWarmUps } = await import('./training');
    const ramp = (style: 'quick' | 'standard' | 'thorough') => warmUpSets(100, 'kg', 20, undefined, style).map((set) => `${set.weight}×${set.reps}`);
    expect(ramp('quick')).toEqual(['20×10', '60×3']);
    expect(ramp('standard')).toEqual(['20×10', '40×5', '60×3', '80×2']);
    expect(ramp('thorough')).toEqual(['20×10', '30×8', '50×5', '70×3', '85×1']);
    expect(stepWarmUps(30, 'kg', 'dumbbell', 'quick')).toEqual([{ weight: 17.5, reps: 5 }]);
    expect(stepWarmUps(30, 'kg', 'dumbbell', 'thorough')).toEqual([{ weight: 10, reps: 10 }, { weight: 17.5, reps: 6 }, { weight: 22.5, reps: 3 }]);
  });
});
