/**
 * Gyms put on OpenStreetMap lately. That's when somebody mapped it, which
 * may be long after it opened, so GymGO says "New on the map" and never
 * "newly opened".
 */

import type { GymRecord } from '@gymgo/domain';

export const NEW_FOR_DAYS = 90;
export const NEW_ON_MAP = 'New on the map';

export function isNewOnMap(location: GymRecord['location'], now = Date.now()): boolean {
  const mapped = location.mappedOn ? Date.parse(location.mappedOn) : NaN;
  return mapped <= now && now - mapped <= NEW_FOR_DAYS * 86_400_000;
}
