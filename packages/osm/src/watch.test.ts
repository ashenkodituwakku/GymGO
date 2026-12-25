import type { GymRecord } from '@gymgo/domain';
import { describe, expect, it } from 'vitest';
import { applyUpdates, mapOnlyRecord } from './index';
import type { OsmElement } from './rules';
import { joinReadings, readPlace, type WatchedPlace } from './watch';

const PLACE: WatchedPlace = { id: 'testville', lat: -37.8, lng: 144.96, km: 5, countryCode: 'AU', timezone: 'Australia/Melbourne' };
const THEN = '2026-09-28T00:00:00Z';
const NOW = new Date('2026-12-23T03:00:00Z');

/** A gym on the map, `east` hundredths of a degree along from the middle (about 880 m each). */
const el = (id: number, name: string, east: number, tags: Record<string, string> = {}, more: object = {}): OsmElement =>
  ({ type: 'node', id, lat: -37.8, lon: 144.96 + east / 100, tags: { leisure: 'fitness_centre', name, ...tags }, version: 3, timestamp: '2025-01-01T00:00:00Z', ...more }) as OsmElement;
const carried = (id: string, ref: number, name: string, east: number, more: object = {}): GymRecord =>
  mapOnlyRecord({ id, osm: `node/${ref}`, name, line1: '', locality: 'Testville', state: 'VIC', postcode: '', lat: -37.8, lng: 144.96 + east / 100, type: 'full_gym', ...more }, { countryCode: 'AU', timezone: 'Australia/Melbourne', fetchedAt: THEN });

const KNOWN = [carried('alpha', 1, 'Alpha Strength', -4), carried('bravo', 2, 'Bravo Barbell', -2, { phone: '+61 3 9000 0002' }), carried('charlie', 3, 'Charlie Iron', 0), carried('delta', 4, 'Delta Lifting', 2), carried('echo', 5, 'Echo Power', 4)];

/** The map: gyms round the place, its suburbs, and what's asked for by number. */
function mapOf(gyms: OsmElement[], byId: OsmElement[] = []) {
  const asked: string[] = [];
  const fetchImpl = (async (_url: string, init: { body: string }) => {
    const query = new URLSearchParams(init.body).get('data')!;
    asked.push(query);
    const elements = query.includes('"place"~') ? [{ type: 'node', id: 900, lat: -37.8, lon: 144.96, tags: { place: 'suburb', name: 'Testville' } }] : query.includes('around:') ? gyms : byId;
    return new Response(JSON.stringify({ elements }), { status: 200 });
  }) as unknown as typeof fetch;
  return { fetchImpl, asked };
}
const read = (map: ReturnType<typeof mapOf>, more = {}) => readPlace(PLACE, KNOWN, { endpoints: ['https://map.test/api'], fetchImpl: map.fetchImpl, now: () => NOW, ...more }).then(({ reading }) => reading);
const same = [el(1, 'Alpha Strength', -4), el(2, 'Bravo Barbell', -2, { phone: '+61 3 9000 0002' }), el(3, 'Charlie Iron', 0), el(4, 'Delta Lifting', 2), el(5, 'Echo Power', 4)];

describe('reading a place again', () => {
  it('finds a gym put on the map since, with its suburb and the day it was added', async () => {
    const reading = await read(mapOf([...same, el(77, 'Foxtrot Fitness Club', 1, { website: 'https://foxtrot.test' }, { version: 1, timestamp: '2026-12-01T09:00:00Z' })]));
    expect(reading.added).toHaveLength(1);
    expect(reading.added[0]).toMatchObject({ gym: { osm: 'node/77', name: 'Foxtrot Fitness Club', locality: 'Testville' }, mapped: '2026-12-01T09:00:00Z' });
    const all = applyUpdates(KNOWN, joinReadings([reading]));
    expect(all).toHaveLength(6);
    expect(all[5]!.location).toMatchObject({ name: 'Foxtrot Fitness Club', mappedOn: '2026-12-01', operatingStatus: 'unknown' });
  });

  it('says nothing is different when nothing is, asks once, and dates what it saw again', async () => {
    const map = mapOf(same);
    const reading = await read(map);
    expect([reading.added, reading.changed, reading.gone]).toEqual([[], [], []]);
    expect(map.asked).toHaveLength(1);
    const [alpha] = applyUpdates(KNOWN, joinReadings([reading]));
    expect(alpha!.location.provenance.sources[0]!.checkedAt).toBe('2026-12-23T03:00:00Z');
    expect(KNOWN[0]!.location.provenance.sources[0]!.checkedAt).toBe(THEN);
  });

  it('takes new details, keeping the gym’s own id', async () => {
    const reading = await read(mapOf([el(1, 'Alpha Strength & Conditioning', -4, { phone: '+61 3 9111 1111', opening_hours: 'Mo-Su 05:00-22:00' }), ...same.slice(1)]));
    expect(reading.changed.map((item) => item.gym.id)).toEqual(['alpha']);
    const alpha = applyUpdates(KNOWN, joinReadings([reading]))[0]!;
    expect(alpha.location).toMatchObject({ id: 'alpha', name: 'Alpha Strength & Conditioning', phone: '+61 3 9111 1111' });
    expect(alpha.schedules[0]).toMatchObject({ audience: 'member', gymId: 'alpha' });
    expect(alpha.schedules[0]!.windows).toHaveLength(7);
  });

  it('knows a gym redrawn as another element, instead of losing one and finding one', async () => {
    const reading = await read(mapOf([...same.slice(1), { type: 'way', id: 501, center: { lat: -37.8001, lon: 144.9201 }, tags: { leisure: 'fitness_centre', name: 'Alpha Strength' } } as OsmElement]));
    expect([reading.added, reading.gone]).toEqual([[], []]);
    expect(applyUpdates(KNOWN, joinReadings([reading]))[0]!.location).toMatchObject({ id: 'alpha', externalRefs: { openStreetMap: 'way/501' } });
  });

  it('marks a gym that’s been taken off, once asked for by number, and keeps it', async () => {
    const reading = await read(mapOf(same.slice(1), [el(1, 'Alpha Strength', -4, { leisure: 'no', 'disused:leisure': 'fitness_centre' })]));
    expect(reading.gone).toEqual([{ id: 'alpha', at: '2026-12-23T03:00:00Z' }]);
    const all = applyUpdates(KNOWN, joinReadings([reading]));
    expect(all).toHaveLength(5);
    expect(all[0]!.location.operatingStatusNote).toMatch(/^It may have closed: it’s no longer on OpenStreetMap \(checked 2026-12-23\)/);
    // Left out of the answer but still a gym on the map: not gone.
    expect((await read(mapOf(same.slice(1), [same[0]!]))).gone).toEqual([]);
  });

  it('doesn’t call a gym gone when it was on the map twice and one of the two was tidied away', async () => {
    const twice = [...KNOWN, carried('alpha-2', 6, 'Alpha Strength Gym', -4.02)];
    const { reading } = await readPlace(PLACE, twice, { endpoints: ['https://map.test/api'], fetchImpl: mapOf(same).fetchImpl, now: () => NOW });
    expect(reading.gone).toEqual([]);
  });

  it('doesn’t count a different apostrophe as a new name', async () => {
    const known = [carried('leo', 1, 'Leo’s Gym', -4), ...KNOWN.slice(1)];
    const { reading } = await readPlace(PLACE, known, { endpoints: ['https://map.test/api'], fetchImpl: mapOf([el(1, "Leo's Gym", -4), ...same.slice(1)]).fetchImpl, now: () => NOW });
    expect(reading.changed).toEqual([]);
  });

  it('refuses half an answer, so a city never loses its gyms to a server’s bad day', async () => {
    await expect(read(mapOf(same.slice(0, 1)))).rejects.toThrow(/1 of 5/);
    await expect(read(mapOf([]))).rejects.toThrow();
  });

  it('goes past a server whose copy of the map is days old', async () => {
    const fresh = mapOf(same);
    const asked: string[] = [];
    const fetchImpl = (async (url: string, init: RequestInit) => {
      asked.push(new URL(url).host);
      if (url.includes('fresh')) return fresh.fetchImpl(url, init);
      return new Response(JSON.stringify({ osm3s: { timestamp_osm_base: '2026-12-01T00:00:00Z' }, elements: same }), { status: 200 });
    }) as unknown as typeof fetch;
    const { endpoint } = await readPlace(PLACE, KNOWN, { endpoints: ['https://old.test/api', 'https://fresh.test/api'], fetchImpl, now: () => NOW });
    expect([endpoint, asked]).toEqual(['https://fresh.test/api', ['old.test', 'fresh.test']]);
  });

  it('where only the nearest gyms are carried, adds just those mapped since, and dates an edited one by its neighbours', async () => {
    const gyms = [
      ...same,
      el(40, 'Old Outer Gym', 1),
      el(101, 'Kilo Kettlebells', 1.2, {}, { version: 1, timestamp: '2026-12-01T00:00:00Z' }),
      el(102, 'Lima Lifts', 1.4, {}, { timestamp: '2026-12-20T00:00:00Z' }),
      el(103, 'Mike Muscle', 1.6, {}, { version: 1, timestamp: '2026-12-05T00:00:00Z' }),
    ];
    const { reading } = await readPlace({ ...PLACE, newerThan: { node: 100, way: 100 } }, KNOWN, { endpoints: ['https://map.test/api'], fetchImpl: mapOf(gyms).fetchImpl, now: () => NOW });
    expect(reading.added.map((item) => [item.gym.name, item.mapped!.slice(0, 10)])).toEqual([
      ['Kilo Kettlebells', '2026-12-01'],
      ['Lima Lifts', '2026-12-03'],
      ['Mike Muscle', '2026-12-05'],
    ]);
  });

  it('leaves alone a gym read from its operator, and gyms left out on purpose', async () => {
    const own = structuredClone(KNOWN[0]!);
    own.location.provenance.sources.push({ ...own.location.provenance.sources[0]!, id: 'site', sourceType: 'operator_website', evidenceRef: 'https://alpha.test' });
    const updates = joinReadings([await read(mapOf([...same.slice(1), el(88, 'Revo Fitness', 1)], []), { leaveOut: (name: string) => name.startsWith('Revo') })]);
    expect(updates.added).toEqual([]);
    expect(applyUpdates([own], updates)[0]).toBe(own);
  });
});
