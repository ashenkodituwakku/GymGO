/**
 * The gyms GymGO carries itself, for the limited version and whenever the
 * server can't be reached: real Melbourne first, then the other Australian,
 * US and European cities (map-only), then the Sydney demo.
 *
 * Melbourne and the demo come with the app; the rest, most of a megabyte, by
 * part of the world. The part you're in is fetched before the first list is
 * drawn (app-state.tsx), so a visit no longer waits for gyms an ocean away,
 * and the others follow once the app is up, for a search, a trip or a saved
 * gym there. (In the phone apps they're all in the app already, and only
 * read later.)
 *
 * No React Native here, so it is unit-tested in Node.
 */

import type { GymRecord } from '@gymgo/domain';
import { applyUpdates, joinReadings, readingsIn, type GymUpdates } from '@gymgo/osm';
import { DEMO_GYMS } from '@gymgo/demo-data';
import { EU_CITIES } from '@gymgo/eu-data/places';
import { MELBOURNE_GYMS } from '@gymgo/melbourne-data';
import { WORLD_GYMS } from '@gymgo/world-data';

export type Region = 'au' | 'us' | 'eu';
/** In the order their gyms are listed. */
const REGIONS: readonly Region[] = ['au', 'us', 'eu'];

const FETCH: Record<Region, () => Promise<GymRecord[]>> = {
  au: () => import('@gymgo/au-data/gyms').then((part) => part.AU_GYMS),
  us: () => import('@gymgo/usa-data/gyms').then((part) => part.US_GYMS),
  eu: () => import('@gymgo/eu-data/gyms').then((part) => part.EU_GYMS),
};

const EU_COUNTRIES = new Set(EU_CITIES.map((city) => city.country as string));

/** The part of the world a country's built-in gyms are in, or null when it has none. */
export const regionOf = (country: string): Region | null => (country === 'AU' ? 'au' : country === 'US' ? 'us' : EU_COUNTRIES.has(country) ? 'eu' : null);

const here = new Map<Region, GymRecord[]>();
const fetching = new Map<Region, Promise<void>>();
let joined: GymRecord[] | null = null;
/** What the map has said about them since they were written down, once it's here (fetchUpdates). */
let updates: GymUpdates | null = null;

/** Those here so far: the same list each time until more arrive. */
export function builtInGyms(): GymRecord[] {
  return (joined ??= applyUpdates([...MELBOURNE_GYMS, ...REGIONS.flatMap((region) => here.get(region) ?? []), ...WORLD_GYMS, ...DEMO_GYMS], updates));
}

let asking: Promise<boolean> | null = null;
/**
 * The website's file of what's new on the map (packages/gym-updates), laid
 * over the gyms built in: gyms added since, details that changed, and ones
 * that may have closed. Asked for once; true when it changed anything.
 */
export function fetchUpdates(url: string, fetcher: typeof fetch = fetch): Promise<boolean> {
  asking ??= fetcher(url)
    .then((response) => (response.ok ? (response.json() as Promise<unknown>) : null))
    .then((body) => {
      const readings = readingsIn(body);
      if (!readings || readings.length === 0) return false;
      updates = joinReadings(readings);
      joined = null;
      return true;
    })
    .catch(() => {
      // Offline, say: asked for again next time.
      asking = null;
      return false;
    });
  return asking;
}

export const allBuiltInHere = (): boolean => here.size === REGIONS.length;

/** Fetch these parts of the world (all, unless said). Never throws: a part that didn't come is asked for again next time. */
export async function fetchBuiltIn(regions: readonly Region[] = REGIONS): Promise<GymRecord[]> {
  await Promise.all(
    regions.map((region) => {
      if (here.has(region)) return undefined;
      let one = fetching.get(region);
      if (!one) {
        one = FETCH[region]()
          .then(
            (gyms) => {
              here.set(region, gyms);
              joined = null;
            },
            () => undefined,
          )
          .finally(() => fetching.delete(region));
        fetching.set(region, one);
      }
      return one;
    }),
  );
  return builtInGyms();
}
