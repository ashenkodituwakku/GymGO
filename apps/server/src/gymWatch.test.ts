import type { GymRecord } from '@gymgo/domain';
import { mapOnlyRecord } from '@gymgo/osm';
import { describe, expect, it } from 'vitest';
import { allGyms, openDb } from './db';
import { GymWatch } from './gymWatch';

const place = (id: string, lng: number) => ({ id, lat: -37.8, lng, km: 5, countryCode: 'AU', timezone: 'Australia/Melbourne' });
const gym = (id: string, ref: number, name: string, lng: number): GymRecord =>
  mapOnlyRecord({ id, osm: `node/${ref}`, name, line1: '', locality: 'Here', state: 'VIC', postcode: '', lat: -37.8, lng, type: 'full_gym' }, { countryCode: 'AU', timezone: 'Australia/Melbourne', fetchedAt: '2026-09-28T00:00:00Z' });
const on = (id: number, name: string, lon: number) => ({ type: 'node', id, lat: -37.8, lon, tags: { leisure: 'fitness_centre', name }, version: 1, timestamp: '2026-12-01T00:00:00Z' });

function setUp() {
  const db = openDb(':memory:');
  const clock = { now: new Date('2026-12-23T00:00:00Z') };
  const map = { up: true, gyms: [on(1, 'Alpha Strength', 144.96), on(2, 'Bravo Barbell', 145.96)] as object[], asked: 0 };
  const log: string[] = [];
  const renewed: string[] = [];
  const watch = new GymWatch(db, {
    records: [gym('alpha', 1, 'Alpha Strength', 144.96), gym('bravo', 2, 'Bravo Barbell', 145.96)],
    places: [place('west', 144.96), place('east', 145.96)],
    endpoints: ['https://map.test/api'],
    retryDelayMs: 0,
    now: () => clock.now,
    log: (line) => log.push(line),
    fetchImpl: (async (_url: string, init: { body: string }) => {
      map.asked += 1;
      if (!map.up) return new Response('busy', { status: 504 });
      const query = new URLSearchParams(init.body).get('data')!;
      const lng = Number(/around:\d+,[-\d.]+,([\d.]+)/.exec(query)?.[1]);
      return new Response(JSON.stringify({ elements: query.includes('"place"~') ? [] : map.gyms.filter((item) => Math.abs((item as { lon: number }).lon - lng) < 0.05) }), { status: 200 });
    }) as unknown as typeof fetch,
    packs: { renewOldest: () => (renewed.push('pack'), null) },
    area: { renewOldest: async () => (renewed.push('area'), null) },
  });
  watch.apply();
  const later = (hours: number) => void (clock.now = new Date(clock.now.getTime() + hours * 3_600_000));
  return { db, map, watch, later, log, renewed, names: () => allGyms(db).map((record) => record.location.name).sort() };
}

describe('the gym watch', () => {
  it('reads each city in turn, then rests until they’re three days old', async () => {
    const { watch, later, renewed } = setUp();
    expect([await watch.step(), await watch.step()]).toEqual(['west', 'east']);
    expect(renewed).toEqual([]);
    expect(await watch.step()).toBeNull();
    // Nothing due in the cities: the packs and searched areas have their turn.
    expect(renewed).toEqual(['pack', 'area']);
    later(73);
    expect(await watch.step()).toBe('west');
    expect(watch.state()).toMatchObject({ places: 2, read: 2 });
  });

  it('begins with what the website’s file already knows, when that’s newer, and ignores anything else', async () => {
    const { watch, names } = setUp();
    const reading = (at: string, name: string) => ({
      place: { id: 'west', lat: -37.8, lng: 144.96, km: 5, at },
      added: [{ gym: { id: 'osm-9', osm: 'node/9', name, line1: '', locality: 'Here', state: 'VIC', postcode: '', lat: -37.8, lng: 144.97, type: 'full_gym' }, cc: 'AU', tz: 'Australia/Melbourne', at }],
      changed: [],
      gone: [],
    });
    expect(watch.begin(undefined)).toBe(0);
    expect(watch.begin({ version: 1, readings: ['no', { place: { id: 'west' } }] })).toBe(0);
    expect(watch.begin({ version: 1, readings: [reading('2026-12-22T00:00:00Z', 'From the File')] })).toBe(1);
    watch.apply();
    expect(names()).toContain('From the File');
    expect(watch.begin({ version: 1, readings: [reading('2026-12-20T00:00:00Z', 'Older')] })).toBe(0);
    // Read yesterday, so the other city goes first.
    expect(await watch.step()).toBe('east');
  });

  it('adds a gym that opened, on its own, and keeps it after a restart', async () => {
    const { db, map, watch, later, names, log } = setUp();
    await watch.step();
    await watch.step();
    expect(names()).toEqual(['Alpha Strength', 'Bravo Barbell']);
    map.gyms.push(on(9, 'Brand New Gym', 144.97));
    later(80);
    await watch.step();
    expect(names()).toEqual(['Alpha Strength', 'Brand New Gym', 'Bravo Barbell']);
    expect(log.at(-1)).toContain('1 new (Brand New Gym)');
    const again = new GymWatch(db, { records: [gym('alpha', 1, 'Alpha Strength', 144.96)], places: [place('west', 144.96)], log: () => undefined });
    again.apply();
    expect(names()).toEqual(['Alpha Strength', 'Brand New Gym']);
  });

  it('leaves the map alone for longer each time it doesn’t answer, and loses nothing', async () => {
    const { map, watch, later, names } = setUp();
    map.up = false;
    expect(await watch.step()).toBeNull();
    const asked = map.asked;
    later(0.1);
    await watch.step();
    expect(map.asked).toBe(asked);
    later(0.2);
    await watch.step();
    expect(map.asked).toBeGreaterThan(asked);
    expect(names()).toEqual(['Alpha Strength', 'Bravo Barbell']);
    map.up = true;
    later(13);
    expect(await watch.step()).not.toBeNull();
  });
});
