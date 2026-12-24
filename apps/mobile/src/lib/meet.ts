/**
 * Meet in the middle (app/meet.tsx): gyms fair to everyone going, from where
 * each of you sets out. A gym is as good as its longest trip: the one
 * whose furthest person has the least far to go comes first, and between two
 * like that, the one with less travelling in all.
 *
 * Distances are in a straight line: GymGO doesn't know the roads, the
 * trains or the river in between, and the page says so.
 *
 * No React Native here, so it is unit-tested in Node.
 */

import { haversineKm, type GymRecord, type LatLng } from '@gymgo/domain';

export const FREE_PEOPLE = 2;
export const PRO_PEOPLE = 5;
/** Further apart than this and there's no middle worth meeting in. */
export const TOO_FAR_KM = 120;

export interface MeetGym {
  record: GymRecord;
  /** How far each has to go, in the order they were given. */
  km: number[];
  /** The longest of them, and the difference from the shortest. */
  longest: number;
  gap: number;
}

/** The furthest any two of them are apart. */
export function apart(people: readonly LatLng[]): number {
  let most = 0;
  for (const [k, a] of people.entries()) for (const b of people.slice(k + 1)) most = Math.max(most, haversineKm(a, b));
  return most;
}

/** The point that's the same, or as near as can be, from all of them: walked to a little at a time from their average. */
export function middleOf(people: readonly LatLng[]): LatLng {
  const n = people.length;
  let at = { lat: people.reduce((sum, p) => sum + p.lat, 0) / n, lng: people.reduce((sum, p) => sum + p.lng, 0) / n };
  if (n < 3) return at;
  for (let step = 1; step <= 400; step += 1) {
    const far = people.reduce((most, p) => (haversineKm(at, p) > haversineKm(at, most) ? p : most));
    at = { lat: at.lat + (far.lat - at.lat) / (step + 1), lng: at.lng + (far.lng - at.lng) / (step + 1) };
  }
  return at;
}

/**
 * The fairest gyms. One no nearer to anybody than their friend's own doorstep
 * is no use, so nobody goes further than you are apart (with a little to
 * spare, for two people round the corner from each other).
 */
export function meetGyms(records: readonly GymRecord[], people: readonly LatLng[], most = 20): MeetGym[] {
  if (people.length < 2) return [];
  const limit = Math.max(3, apart(people));
  return records
    .map((record) => {
      const km = people.map((from) => haversineKm(from, record.location.position));
      const longest = Math.max(...km);
      return { record, km, longest, gap: longest - Math.min(...km) };
    })
    .filter((gym) => gym.longest <= limit)
    .sort((a, b) => a.longest - b.longest || a.km.reduce((sum, d) => sum + d, 0) - b.km.reduce((sum, d) => sum + d, 0))
    .slice(0, most);
}

/** Half a kilometre is about even; past that, who has further to go. */
export const isEven = (gym: Pick<MeetGym, 'gap' | 'longest'>): boolean => gym.gap <= Math.max(0.5, gym.longest * 0.12);
