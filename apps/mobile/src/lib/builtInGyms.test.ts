import { expect, it } from 'vitest';
import { allBuiltInHere, builtInGyms, fetchBuiltIn, regionOf } from './builtInGyms';
import { CITY_LIST } from './places';

it('starts with Melbourne and the demo, then takes in a part of the world at a time, in the same order whichever comes first', async () => {
  const start = builtInGyms();
  expect(builtInGyms()).toBe(start);
  expect(start[0]!.location.address.state).toBe('VIC');
  expect(start.at(-1)!.location.isDemoData).toBe(true);
  expect(start.some((record) => record.location.address.countryCode === 'US')).toBe(false);

  const withUs = await fetchBuiltIn(['us']);
  expect(withUs.length).toBeGreaterThan(start.length + 500);
  expect(allBuiltInHere()).toBe(false);

  const all = await fetchBuiltIn();
  expect(allBuiltInHere()).toBe(true);
  expect(await fetchBuiltIn(['au'])).toBe(all);
  const first = (country: string, state?: string) => all.findIndex((record) => !record.location.isDemoData && record.location.address.countryCode === country && (!state || record.location.address.state === state));
  expect(first('AU', 'NSW')).toBeLessThan(first('US'));
  expect(first('US')).toBeLessThan(first('GB'));
  expect(new Set(all.map((record) => record.location.id)).size).toBe(all.length);
});

it('knows which part every city with gyms is in, so none waits for the wrong one', () => {
  for (const city of CITY_LIST) if (!city.demo) expect(regionOf(city.country), city.name).not.toBeNull();
  expect(regionOf('JP')).toBeNull();
});
