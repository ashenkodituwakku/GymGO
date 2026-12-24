import type { GymRecord } from '@gymgo/domain';
import { haversineKm } from '@gymgo/domain';
import { describe, expect, it } from 'vitest';
import { apart, isEven, meetGyms, middleOf } from './meet';

const at = (lat: number, lng: number) => ({ lat, lng });
const gym = (id: string, lat: number, lng: number) => ({ location: { id, position: at(lat, lng) } }) as unknown as GymRecord;
const you = at(-37.8, 144.95);
const them = at(-37.8, 145.05);

describe('meeting in the middle', () => {
  it('puts the gym with the shortest longest trip first', () => {
    const found = meetGyms([gym('yours', -37.8, 144.951), gym('middle', -37.801, 145.0), gym('nearer-them', -37.8, 145.02), gym('beyond', -37.8, 145.2)], [you, them]);
    expect(found.map((each) => each.record.location.id)).toEqual(['middle', 'nearer-them', 'yours']);
    expect(isEven(found[0]!)).toBe(true);
    expect(isEven(found[1]!)).toBe(false);
    expect(found[1]!.km[0]).toBeGreaterThan(found[1]!.km[1]!);
  });

  it('breaks a tie by the travelling in all, and works from the same place', () => {
    const three = [you, them, at(-37.8, 145.0)];
    const found = meetGyms([gym('off', -37.84, 145.0), gym('on', -37.8, 145.0)], three);
    expect(found[0]!.record.location.id).toBe('on');
    expect(meetGyms([gym('close', -37.81, 144.95)], [you, you])).toHaveLength(1);
    expect(meetGyms([gym('close', -37.81, 144.95)], [you])).toEqual([]);
  });

  it('finds the middle of a few people, not their average', () => {
    // Two next door to each other and one a way off: the average leans to the two.
    const people = [at(0, 0), at(0, 0.001), at(0, 0.1)];
    const middle = middleOf(people);
    const far = people.map((p) => haversineKm(middle, p));
    expect(Math.max(...far) - Math.min(far[0]!, far[2]!)).toBeLessThan(0.4);
    expect(apart(people)).toBeCloseTo(11.12, 1);
  });
});
