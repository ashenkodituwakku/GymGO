/** The cities covered and the place names in them, without the gyms (gyms.ts). */

import { PLACE_ROWS } from './placeData';
import type { AuCityId } from './rows';

export { AU_CITIES, MELBOURNE_MAP_AREA, auCity, type AuCity } from './cities';
export type { AuCityId } from './rows';

export interface AuPlace {
  name: string;
  city: AuCityId;
  position: { lat: number; lng: number };
}

/** Suburbs the search box understands, from OpenStreetMap place nodes. */
export const AU_PLACES: AuPlace[] = PLACE_ROWS.map((row) => ({
  name: row.name,
  city: row.city,
  position: { lat: row.lat, lng: row.lng },
}));

/** Required wherever these records are shown: the locations are ODbL data. */
export const AU_ATTRIBUTION = 'Australian gym locations outside Melbourne © OpenStreetMap contributors (ODbL); Revo Fitness and T1 Fitness branches from their own websites';
