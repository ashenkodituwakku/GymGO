/** The cities covered and the place names in them, without the gyms (gyms.ts). */

import { PLACE_ROWS } from './placeData';
import type { UsCityId } from './rows';

export { US_CITIES, usCity, type UsCity } from './cities';
export type { UsCityId } from './rows';

export interface UsPlace {
  name: string;
  city: UsCityId;
  position: { lat: number; lng: number };
}

/** Neighborhoods the search box understands, from OpenStreetMap place nodes. */
export const US_PLACES: UsPlace[] = PLACE_ROWS.map((row) => ({
  name: row.name,
  city: row.city,
  position: { lat: row.lat, lng: row.lng },
}));

/** Required wherever these records are shown: the locations are ODbL data. */
export const US_ATTRIBUTION = 'US gym locations © OpenStreetMap contributors (ODbL)';
