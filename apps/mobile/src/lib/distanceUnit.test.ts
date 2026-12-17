import { afterEach, describe, expect, it } from 'vitest';
import { cardioDistanceLabel, distanceHeading, distanceInput, readDistance, setDistanceUnit, typedDistance } from './distanceUnit';
import { previousSet } from './previous';
import { draftToLogged, pacePer, paceLabel, parseDistance, tidyDistance, timedSetLine } from './training';

afterEach(() => setDistanceUnit('km'));

describe('cardio in kilometres or miles', () => {
  it('reads a bare number in the box’s unit, and a big one as metres', () => {
    expect(readDistance('5.2', 'km')).toBe(5200);
    expect(readDistance('3.1', 'mi')).toBe(4989);
    // A rower's "2000", a sprint's "200": metres, as these boxes used to be.
    expect(readDistance('2000', 'km')).toBe(2000);
    expect(readDistance('200', 'mi')).toBe(200);
    expect(readDistance('49', 'km')).toBe(49_000);
    expect(readDistance('50', 'km')).toBe(50);
    // A unit typed with it counts, whatever the box.
    expect(readDistance('400 m', 'mi')).toBe(400);
    expect(readDistance('3 mi', 'km')).toBe(4828);
    expect(readDistance('1,5 km', 'm')).toBe(1500);
    expect(readDistance('3 miles', 'm')).toBe(4828);
    // A carry's box is metres.
    expect(readDistance('40', 'm')).toBe(40);
    expect(readDistance('0', 'km')).toBeUndefined();
    expect(readDistance('70 mi', 'km')).toBeUndefined();
    expect(readDistance('fast', 'km')).toBeUndefined();
  });

  it('types metres back in the box’s unit', () => {
    expect(typedDistance(5250, 'km')).toBe('5.25');
    expect(typedDistance(5255, 'km')).toBe('5.255');
    expect(typedDistance(4989, 'mi')).toBe('3.1');
    // Every distance reads back to the same metres, as Previous fills boxes with it.
    expect(typedDistance(250, 'mi')).toBe('0.1553');
    for (const input of ['km', 'mi'] as const) {
      for (const metres of [1, 49, 250, 333, 1000, 1609, 4989, 5255, 21_097, 49_999, 60_000, 100_000]) {
        expect(readDistance(typedDistance(metres, input), input), `${metres} m in ${input}`).toBe(metres);
      }
    }
    expect(typedDistance(60_000, 'km')).toBe('60 km');
    expect(typedDistance(40, 'm')).toBe('40');
    expect(tidyDistance('2000', 'km')).toBe('2');
    expect(tidyDistance('1.2 km')).toBe('1200');
    expect(tidyDistance('far', 'mi')).toBe('far');
  });

  it('shows cardio in your unit and a carry in metres', () => {
    expect(cardioDistanceLabel(400, 'km')).toBe('400 m');
    expect(cardioDistanceLabel(5200, 'km')).toBe('5.2 km');
    expect(cardioDistanceLabel(4828, 'mi')).toBe('3 mi');
    setDistanceUnit('mi');
    expect(timedSetLine({ weight: null, reps: 0, seconds: 1800, metres: 4828 }, 'lb')).toBe('3 mi in 30:00');
    expect(timedSetLine({ weight: 24, reps: 0, metres: 40 }, 'kg')).toBe('24 kg × 40 m');
    // A rower's stays in metres, as its screen counts them.
    expect(timedSetLine({ weight: null, reps: 0, seconds: 450, metres: 2000 }, 'lb', false, 'row-intervals')).toBe('2\u00a0km in 7:30');
    expect(timedSetLine({ weight: null, reps: 0, seconds: 1800, metres: 4828 }, 'lb', false, 'incline-walk')).toBe('3\u00a0mi in 30:00');
    expect(distanceHeading(distanceInput('incline-walk', true))).toBe('MI');
    expect(distanceHeading(distanceInput('row-intervals', true))).toBe('METRES');
    expect(distanceHeading(distanceInput('farmer-carry', false))).toBe('METRES');
  });

  it('gives a treadmill’s pace per mile in miles, and keeps a rower’s split per 500 m', () => {
    expect(pacePer('treadmill-sprints')).toBe(1000);
    setDistanceUnit('mi');
    expect(pacePer('treadmill-sprints')).toBeCloseTo(1609.344);
    expect(pacePer('row-intervals')).toBe(500);
    expect(pacePer('bench-press')).toBeNull();
    expect(paceLabel(502, 1609.344)).toBe('8:22 /mi');
  });

  it('logs a treadmill’s typed distance from your unit, and fills Previous in it', () => {
    setDistanceUnit('mi');
    const [run] = draftToLogged([{ exerciseId: 'incline-walk', measure: 'time', sets: [{ weight: '', reps: '', done: true, time: '30:00', distance: '2' }] }]);
    expect(run!.sets[0]).toMatchObject({ seconds: 1800, metres: 3219 });
    const previous = previousSet({ sets: run!.sets, unit: 'lb' }, [{}], 0, 'lb', false, 'incline-walk');
    expect(previous).toMatchObject({ distance: '2', time: '30:00', label: '2\u00a0mi in 30:00' });
    // A rower's typed metres stay metres, and its Previous is metres.
    const [row] = draftToLogged([{ exerciseId: 'row-intervals', measure: 'time', sets: [{ weight: '', reps: '', done: true, time: '0:52', distance: '250' }] }]);
    expect(row!.sets[0]).toMatchObject({ seconds: 52, metres: 250 });
    expect(previousSet({ sets: row!.sets, unit: 'lb' }, [{}], 0, 'lb', false, 'row-intervals')).toMatchObject({ distance: '250', label: '250\u00a0m in 0:52' });
    // A carry stays in metres.
    const [carry] = draftToLogged([{ exerciseId: 'farmer-carry', measure: 'distance', sets: [{ weight: '24', reps: '', done: true, distance: '40' }] }]);
    expect(carry!.sets[0]).toMatchObject({ metres: 40 });
    expect(parseDistance('40')).toBe(40);
  });
});
