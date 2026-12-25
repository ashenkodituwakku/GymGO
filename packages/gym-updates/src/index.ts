/**
 * Every place GymGO carries the gyms of, as circles on the map to keep
 * reading again: the Australian cities (Melbourne's whole area among them),
 * the US's, Europe's and the rest of the world's. And the gyms themselves,
 * as they were last written down.
 */

import { AU_CITIES, AU_GYMS, MELBOURNE_MAP_AREA } from '@gymgo/au-data';
import type { GymRecord } from '@gymgo/domain';
import { EU_CITIES, EU_GYMS } from '@gymgo/eu-data';
import { MELBOURNE_GYMS } from '@gymgo/melbourne-data';
import type { WatchedPlace } from '@gymgo/osm/watch';
import { US_CITIES, US_GYMS } from '@gymgo/usa-data';
import { WORLD_CITIES_BUILT, WORLD_GYMS } from '@gymgo/world-data';

/**
 * Outside Australia GymGO carries the 40 gyms nearest the middle of each
 * city, to keep the app quick, and finds the rest by Search this area. There,
 * only gyms mapped since those were written down (25 Sep 2026) are new.
 */
const SINCE = { newerThan: { node: 14_205_000_000, way: 1_560_000_000 } };

interface City {
  id: string;
  timezone: string;
  centre: { lat: number; lng: number };
  radiusKm: number;
}
const placeOf = (city: City, countryCode: string, only: Pick<WatchedPlace, 'newerThan'> = {}): WatchedPlace => ({ ...only, id: city.id, lat: city.centre.lat, lng: city.centre.lng, km: city.radiusKm, countryCode, timezone: city.timezone });

export const WATCHED_PLACES: readonly WatchedPlace[] = [
  ...[MELBOURNE_MAP_AREA, ...AU_CITIES].map((city) => placeOf(city, 'AU')),
  ...US_CITIES.map((city) => placeOf(city, 'US', SINCE)),
  ...EU_CITIES.map((city) => placeOf(city, city.country, SINCE)),
  ...WORLD_CITIES_BUILT.map((city) => placeOf(city, city.country, SINCE)),
];

/** The gyms GymGO carries, as written down in code (no demo gyms). */
export const CARRIED_GYMS: readonly GymRecord[] = [...MELBOURNE_GYMS, ...AU_GYMS, ...US_GYMS, ...EU_GYMS, ...WORLD_GYMS];

/**
 * Map gyms left out on purpose, as when the cities were first written down
 * (packages/au-data/scripts/generate.ts): Revo lists every gym it runs on
 * its own site, and runs every Crunch there was in Victoria, so a map pin
 * for either that its list doesn't have has moved or shut.
 */
export const leaveOut = (name: string, place: WatchedPlace): boolean =>
  place.countryCode === 'AU' && (/^revo( fitness)?\b/i.test(name) || (place.id === 'melbourne' && /^crunch( fitness)?\b/i.test(name)));
