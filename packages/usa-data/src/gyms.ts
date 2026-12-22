/**
 * The gyms themselves, on their own: most of this package's size. The app
 * takes them as "@gymgo/usa-data/gyms" when it needs this part of the world
 * (apps/mobile/src/lib/builtInGyms.ts), and the cities and place names, which
 * its search always needs, as "@gymgo/usa-data/places".
 */

import { usRecord } from './build';
import { FETCHED, GYM_ROWS } from './data';

export const US_GYMS = GYM_ROWS.map(usRecord);

export const US_FETCHED = FETCHED;
