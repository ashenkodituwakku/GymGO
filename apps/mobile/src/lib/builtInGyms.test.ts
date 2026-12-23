import { expect, it } from 'vitest';
import { allBuiltInHere, builtInGyms, fetchBuiltIn, fetchUpdates, regionOf } from './builtInGyms';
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

it('lays what the website says is new on the map over the gyms built in, and copes with no file or a broken one', async () => {
  const before = (await fetchBuiltIn()).length;
  const answer = (body: unknown, ok = true) => (async () => ({ ok, json: async () => body })) as unknown as typeof fetch;
  // Offline: not remembered, so the next ask goes out again.
  expect(await fetchUpdates('/gym-updates.json', (async () => Promise.reject(new Error('offline'))) as unknown as typeof fetch)).toBe(false);
  await new Promise((done) => setTimeout(done, 0));
  const at = '2026-12-20T00:00:00Z';
  const gym = { id: 'osm-node-99999999991', osm: 'node/99999999991', name: 'Brand New Barbell', lat: -42.88, lng: 147.33 };
  const reading = { place: { id: 'hobart', lat: -42.88, lng: 147.33, km: 14, at }, added: [{ gym, cc: 'AU', tz: 'Australia/Hobart', at, mapped: '2026-11-12T01:19:28Z' }], changed: [], gone: [] };
  expect(await fetchUpdates('/gym-updates.json', answer({ version: 1, readings: [reading, { place: null }, 'nonsense'] }))).toBe(true);
  const now = builtInGyms();
  expect(now.length).toBe(before + 1);
  expect(now.find((record) => record.location.name === 'Brand New Barbell')!.location.mappedOn).toBe('2026-11-12');
});
