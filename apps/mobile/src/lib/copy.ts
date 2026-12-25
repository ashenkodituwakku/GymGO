/**
 * The app's voice.
 *
 * Friendly, short, a bit of gym-floor energy — but never at the expense of
 * the truth. Every phrase here maps onto exactly one state from the domain
 * rules, and none of them promises more than the evidence supports: "worth a
 * call" is what "needs confirmation" actually means to someone standing on the
 * street, and "not a fit" never pretends a gym is bad, only that it doesn't
 * match what was asked for.
 *
 * Pure functions, so every mapping is unit-tested (copy.test.ts).
 */

import { usesTwentyFourHour, type AccessVerdict, type ResultTier } from '@gymgo/domain';
import { countryInSentence } from './country';
import { KM_PER_MILE, distanceLabel, gymDistanceLabel, milesFor } from './places';
import { THIS_AREA, YOUR_LOCATION } from './query';
import { formatDate } from './dates';

export interface TierCopy {
  label: string;
  line: string;
}

export const TIER: Record<ResultTier, TierCopy> = {
  confirmed: {
    label: 'Good to go',
    line: 'Matches everything you need.',
  },
  needs_confirmation: {
    label: 'Call first',
    line: 'Some details couldn’t be confirmed.',
  },
  ruled_out: {
    label: 'Not a match',
    line: 'Missing something you need.',
  },
};

/**
 * A line of greeting above the results, keyed to when they plan to train —
 * not to the clock, so planning tomorrow's 6 am from the couch at 9 pm still
 * reads "Early one?".
 */
/** A little personality per verdict, as a short chip for the list. */
/**
 * "15 Oct" (or what `options` ask for) for a date as GymGO keeps it: a
 * calendar date (YYYY-MM-DD: the day of a visit, a report, a weigh-in) as
 * written, wherever the phone is; a moment (a full timestamp) on the
 * phone's own clock. `new Date('2026-10-15')` is midnight in London, which
 * is still the 14th everywhere west of it.
 */
export function dateLabel(value: string, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? formatDate(new Date(`${value}T12:00:00Z`), { ...options, timeZone: 'UTC' })
    : formatDate(new Date(value), options);
}

/**
 * "7 pm", "6:30 am", "12 pm". The space is a non-breaking one, so a wrapped
 * line never leaves "7" at the end of one line and "pm" on the next.
 */
export function timeLabel(minuteOfDay: number): string {
  const hour24 = Math.floor(minuteOfDay / 60) % 24;
  const minute = minuteOfDay % 60;
  // 24-hour, if you chose it in Appearance: "19:00".
  if (usesTwentyFourHour()) return `${String(hour24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  const suffix = hour24 < 12 ? 'am' : 'pm';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return minute === 0 ? `${hour12}\u00a0${suffix}` : `${hour12}:${String(minute).padStart(2, '0')}\u00a0${suffix}`;
}

/** The headline for guest entry at the chosen time. */
export function accessLine(verdict: AccessVerdict, minuteOfDay: number): string {
  const at = timeLabel(minuteOfDay);
  switch (verdict) {
    case 'admits_visitor':
      return `Guests welcome at ${at}`;
    case 'needs_confirmation':
      return `Call to check guest entry`;
    case 'not_admitted':
      return `No guests at ${at}`;
    case 'unknown':
      return 'Guest hours unknown';
  }
}

/** The short value in the metric strip. */
export function accessShort(verdict: AccessVerdict): string {
  switch (verdict) {
    case 'admits_visitor':
      return 'Welcome';
    case 'needs_confirmation':
      return 'Check first';
    case 'not_admitted':
      return 'Closed then';
    case 'unknown':
      return 'Unknown';
  }
}

export function ratingShort(average: number | null): string {
  return average === null ? 'New' : `★ ${average.toFixed(1)}`;
}

/** When the visit is: "at 7 am" today, "tomorrow at 7 am" otherwise. */
export function visitWhen(minuteOfDay: number, tomorrow: boolean): string {
  return `${tomorrow ? 'tomorrow ' : ''}at ${timeLabel(minuteOfDay)}`;
}

/**
 * The line under the search field. With `fitting` (the gyms your filters
 * leave, as Filters' button counts them) fewer than all of them, it says
 * both: the button said "Show 69 gyms" and this line "77 gyms nearby".
 */
export function summaryLine(total: number, confirmed: number, minuteOfDay: number, tomorrow = false, fitting = total): string {
  if (total === 0) return 'No gyms here yet';
  const gyms = total === 1 ? '1 gym' : `${total} gyms`;
  if (fitting === 0) return `${gyms} nearby · none fit your filters`;
  const lead = fitting < total ? `${fitting} of ${total} gyms fit` : `${gyms} nearby`;
  if (confirmed === 0) return `${lead} · none confirmed ${visitWhen(minuteOfDay, tomorrow)}`;
  return `${lead} · ${confirmed} good to go ${visitWhen(minuteOfDay, tomorrow)}`;
}

/**
 * The button at the foot of Filters: how many gyms could still work, and how
 * many of those are sure things. Gyms the filters rule out aren't counted.
 */
export function filtersButtonLabel(counts: { confirmed: number; needs_confirmation: number }): string {
  const possible = counts.confirmed + counts.needs_confirmation;
  if (possible === 0) return 'No matches. Remove a filter';
  const gyms = `Show ${possible === 1 ? '1 gym' : `${possible} gyms`}`;
  if (counts.confirmed === possible) return gyms;
  if (counts.confirmed === 0) return `${gyms} · none confirmed`;
  return `${gyms} · ${counts.confirmed} good to go`;
}

/**
 * When the GymGO server can't be reached. A hosted one (serverHosted in
 * api.ts) is most likely out of reach of your connection. One on your own
 * computer comes through the same address as the app itself (see apiBase),
 * so whatever loaded the app can reach it while GymGO is running there.
 */
export function serverOfflineLine(platform: string, hosted = false): string {
  if (hosted) return 'Can’t connect to GymGO. Check your connection and try again.';
  return platform === 'web'
    ? 'Can’t connect to the GymGO server. Start GymGO on this computer and try again.'
    : 'Can’t connect to the GymGO server. Make sure GymGO is running on your computer.';
}

/** What members said about whether a gym is still there, in the last six months. */
export function statusSummaryLine(closed: number, open: number): string {
  if (closed + open === 0) return 'Map data can be out of date, and no members have reported yet.';
  const members = (count: number) => (count === 1 ? '1 member' : `${count} members`);
  if (closed === 0) return `${members(open)} confirmed it’s open in the last 6 months.`;
  if (open === 0) return `${members(closed)} reported it closed in the last 6 months.`;
  return `In the last 6 months, ${members(closed)} reported it closed and ${open} confirmed it’s open.`;
}

export const EMPTY = {
  reviews: 'No reviews yet. Be the first.',
  photos: 'No photo supplied',
  results: 'No gyms match all your filters. Try removing one.',
  /** Filters on and none confirmed, but some could still work (Call first): "no gyms match" sat over a list of them. */
  resultsUnconfirmed: 'None confirmed for all your filters yet. Call first, or try removing one.',
  /** No filters are on: what's missing is information, not a looser search. */
  unconfirmedLine: 'Call before you go. Each gym’s page says what to ask.',
  /** A town GymGO hasn't read the map for: not the same as one with no gyms. */
  notSearched: 'Not searched yet',
  /** When looking a typed place up failed (not when it wasn't found). */
  outOfArea: 'Couldn’t find that place. Try again, or move the map there and tap Search this area.',
  locationApproximate:
    'GymGO only has your approximate location, so distances may be off. Turn on Precise Location in Settings.',
  crowd: 'Live crowd info isn’t available.',
} as const;

/** A place to type, in the words people use at home: suburbs in Australia, ZIP codes in the US. */
export function placeWords(home: string | null): string {
  if (home === 'US') return 'a city or ZIP code';
  if (home === 'AU' || home === 'NZ') return 'a suburb or city';
  return 'a town or city';
}

/** A place you're travelling to, in the words people use at home ("A city or suburb"). */
export function tripPlaceWords(home: string | null): string {
  if (home === 'US') return 'A city or neighborhood';
  if (home === 'AU' || home === 'NZ') return 'A city or suburb';
  return 'A town or city';
}

/** What the search box asks for. */
export function searchPrompt(home: string | null): string {
  if (home === 'US') return 'Search a city, ZIP code or gym';
  if (home === 'AU' || home === 'NZ') return 'Search a suburb, city or gym';
  return 'Search a town, city or gym';
}

/** What to say after finding you, if anything. `home` is the country you chose. */
export function locatedNotice(
  result:
    | { kind: 'here'; fix: { approximate: boolean } }
    | { kind: 'area'; fix: { approximate: boolean } }
    | { kind: 'nearest'; km: number; city: { name: string; country: string } }
    | { kind: 'home'; placeName: string }
    | { kind: 'abroad'; countryCode: string; home: string }
    | { kind: 'denied' }
    | { kind: 'unavailable' }
    | { kind: 'off' },
  home: string | null = null,
): string | null {
  switch (result.kind) {
    case 'off':
      return `Location is turned off in Profile → Settings. Search ${placeWords(home)} instead.`;
    case 'denied':
      return `Location access is off for GymGO. Search ${placeWords(home)} instead.`;
    case 'unavailable':
      return `Couldn’t find your location. Search ${placeWords(home)} instead.`;
    case 'nearest':
      return `Showing ${result.city.name}, the nearest city with GymGO data (${distanceLabel(result.km, result.city.country)} away).`;
    case 'home':
      return `Couldn’t detect your time zone. Showing ${result.placeName}.`;
    case 'abroad':
      return `You’re in ${countryInSentence(result.countryCode)}. Free covers gyms in ${countryInSentence(result.home)}; Pro covers every country. Showing ${countryInSentence(result.home)}.`;
    case 'here':
    case 'area':
      // Outside the built-in cities the lists say what's next (Search this area), so nothing more here.
      return result.fix.approximate ? EMPTY.locationApproximate : null;
  }
}

/**
 * Reading the map around a place GymGO carries no city for: before you tap
 * Search this area (nothing is read until you do), while it looks, when it
 * couldn't, and when the map has nothing there.
 */
export function lookupLine(state: 'ready' | 'searching' | 'failed' | 'none', placeName: string): string {
  const where = placeName === YOUR_LOCATION ? 'you' : placeName;
  switch (state) {
    case 'ready':
      return `No GymGO data around ${where} yet. Search this area to find gyms on OpenStreetMap.`;
    case 'searching':
      return `Searching OpenStreetMap for gyms around ${where}…`;
    case 'failed':
      return `Couldn’t load the map around ${where}. Try again.`;
    case 'none':
      return `No gyms mapped around ${where} on OpenStreetMap yet. Move the map and tap Search this area to look further.`;
  }
}

/**
 * No gym at all within reach of the search (not a filter's doing: the list
 * counts every gym in range, fits or not). "5 km", "3 mi": whole units.
 */
export function noGymsLine(placeName: string, radiusKm: number, country: string): string {
  if (placeName === THIS_AREA) return 'No gyms mapped in this area on OpenStreetMap yet.';
  const reach = milesFor(country) ? `${Math.round(radiusKm / KM_PER_MILE)} mi` : `${Math.round(radiusKm)} km`;
  const where = placeName === YOUR_LOCATION ? 'you' : placeName;
  return `No gyms mapped within ${reach} of ${where} yet. Open the map to search further.`;
}

/** Past this, a distance on a gym's own page says where it's measured from. */
const FAR_KM = 50;

/**
 * How far a gym is, on its own page, where no "Near Fitzroy" heading says
 * from where. Close by, the number alone reads naturally. Further off it
 * names the start: "654 km from Melbourne", "8,153 km from you". Measured
 * from the middle of a map area far away, it means nothing, so it's left off.
 */
export function gymDistanceLine(km: number, country: string, placeName: string): string | null {
  if (km < FAR_KM) return gymDistanceLabel(km, country);
  if (placeName === THIS_AREA) return null;
  return `${distanceLabel(km, country)} from ${placeName === YOUR_LOCATION ? 'you' : placeName}`;
}

/** The map's search box, beside the filters (it shows a magnifying glass, so no "Search"). */
export function mapPrompt(home: string | null): string {
  if (home === 'US') return 'City, ZIP code or gym';
  if (home === 'AU' || home === 'NZ') return 'Suburb, city or gym';
  return 'Town, city or gym';
}
/** The same, for a field too narrow for it (a 320-point phone, beside the filters and your picture). */
export const PLACEHOLDER_SHORT = 'Search';

/** Sources, in plain words. */
export function sourceLabel(status: string): string {
  switch (status) {
    case 'owner_confirmed':
      return 'From the gym';
    case 'independently_checked':
      return 'Checked by us';
    case 'community_reported':
      return 'From a member';
    case 'conflicting':
      return 'Sources disagree';
    default:
      return 'Unconfirmed';
  }
}

/** "Checked today" / "Checked 9 days ago" / "Checked 4 months ago". */
export function checkedAgo(ageDays: number | null): string {
  if (ageDays === null) return 'Not checked yet';
  if (ageDays <= 0) return 'Checked today';
  if (ageDays === 1) return 'Checked yesterday';
  if (ageDays < 31) return `Checked ${ageDays} days ago`;
  const months = Math.round(ageDays / 30);
  return `Checked ${months} month${months === 1 ? '' : 's'} ago`;
}
