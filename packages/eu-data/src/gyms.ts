/**
 * The gyms themselves, on their own: most of this package's size. The app
 * takes them as "@gymgo/eu-data/gyms" when it needs this part of the world
 * (apps/mobile/src/lib/builtInGyms.ts), and the cities and place names, which
 * its search always needs, as "@gymgo/eu-data/places".
 */

import { euRecord } from './build';
import { FETCHED, GYM_ROWS } from './data';

export const EU_GYMS = GYM_ROWS.map(euRecord);

export const EU_FETCHED = FETCHED;
