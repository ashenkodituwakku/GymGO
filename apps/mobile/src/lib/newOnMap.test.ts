import { expect, it } from 'vitest';
import { isNewOnMap } from './newOnMap';
import { builtInGyms } from './builtInGyms';

const location = builtInGyms()[0]!.location;
const now = Date.parse('2026-12-23T00:00:00Z');

it('calls a gym new on the map for 90 days after it was mapped, and only if the day is known', () => {
  expect(isNewOnMap({ ...location, mappedOn: '2026-11-12' }, now)).toBe(true);
  expect(isNewOnMap({ ...location, mappedOn: '2026-08-01' }, now)).toBe(false);
  expect(isNewOnMap({ ...location, mappedOn: '2027-02-01' }, now)).toBe(false);
  expect(isNewOnMap({ ...location, mappedOn: 'soon' }, now)).toBe(false);
  expect(isNewOnMap(location, now)).toBe(false);
});
