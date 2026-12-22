/**
 * The gyms themselves, on their own: most of this package's size. The app
 * takes them as "@gymgo/au-data/gyms" when it needs this part of the world
 * (apps/mobile/src/lib/builtInGyms.ts), and the cities and place names, which
 * its search always needs, as "@gymgo/au-data/places".
 */

import { auRecord } from './build';
import { OPERATOR_GYMS } from './operators';
import { FETCHED, GYM_ROWS } from './data';

/** The map's gyms, and the gyms read from operators' own websites (Revo Fitness, T1 Fitness). */
export const AU_GYMS = [...GYM_ROWS.map(auRecord), ...OPERATOR_GYMS];

export const AU_FETCHED = FETCHED;
