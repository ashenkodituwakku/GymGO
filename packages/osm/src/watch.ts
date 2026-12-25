/**
 * Reads one place on the map again and compares it with the gyms GymGO
 * carries there: which are new, which have changed and which are gone.
 * Used by the server's gym watch, all the time, and by the script that
 * brings the website's built-in gyms up to date.
 */

import type { GymRecord } from '@gymgo/domain';
import { candidate, osmRef } from './fields';
import { AreaError, askOverpass, mapOnlyInput, splitElements } from './read';
import { km, position, type OsmElement } from './rules';
import { sameGym } from './same';
import { changeOf, type GymUpdates, type PlaceReading, type UpdatedGym } from './updates';

export { joinReadings, readingsIn, type PlaceReading } from './updates';

/** A circle on the map GymGO carries the gyms of. */
export interface WatchedPlace {
  id: string;
  lat: number;
  lng: number;
  km: number;
  countryCode: string;
  timezone: string;
  /**
   * For a city GymGO carries only its nearest gyms of: count as new only
   * what's been mapped since they were written down, which the map's own
   * numbers tell (each new node or way gets the next one).
   */
  newerThan?: { node: number; way: number };
}

export interface AskOptions {
  endpoints: string[];
  preferred?: string | null;
  fetchImpl?: typeof fetch;
  log?: (line: string) => void;
  retryDelayMs?: number;
  perServerMs?: number;
  /** A map gym that GymGO leaves out on purpose there (a chain that lists every gym it runs itself). */
  leaveOut?: (name: string, place: WatchedPlace) => boolean;
  now?: () => Date;
}

type Stamped = OsmElement & { version?: number; timestamp?: string };

const SELECT = (around: string) =>
  `(nwr["leisure"="fitness_centre"]["name"]${around};` +
  `nwr["amenity"="gym"]["name"]${around};` +
  `nwr["leisure"="sports_centre"]["sport"~"fitness|weightlifting|crossfit"]["name"]${around};);`;

/** Fewer than this share of the gyms GymGO has there coming back is a broken answer, not a city that lost its gyms. */
const LEAST_SEEN = 0.6;
/** Map servers keep copies of the map, minutes old at best. One further behind than this would undo newer changes. */
const COPY_DAYS = 2;

/**
 * About when an element was first put on the map: the date of its first
 * version, or, once it's been edited, between those of the elements
 * numbered either side of it, when they're within a fortnight.
 */
function firstMapped(el: Stamped, all: readonly Stamped[]): string | null {
  if (!el.timestamp) return null;
  if (el.version === 1) return el.timestamp;
  let after = '';
  let before = el.timestamp;
  for (const other of all) {
    if (other.type !== el.type || other.version !== 1 || !other.timestamp) continue;
    if (other.id < el.id && other.timestamp > after) after = other.timestamp;
    if (other.id > el.id && other.timestamp < before) before = other.timestamp;
  }
  const [from, to] = [Date.parse(after), Date.parse(before)];
  return to >= from && to - from <= 14 * 86_400_000 ? new Date((from + to) / 2).toISOString().replace(/\.\d{3}Z$/, 'Z') : null;
}

/** Read a place, and say what's different there from `known` (every gym GymGO carries, anywhere). */
export async function readPlace(place: WatchedPlace, known: readonly GymRecord[], options: AskOptions): Promise<{ reading: PlaceReading; endpoint: string }> {
  const at = (options.now?.() ?? new Date()).toISOString().replace(/\.\d{3}Z$/, 'Z');
  const copyFrom = new Date(Date.parse(at) - COPY_DAYS * 86_400_000);
  const ask = (query: string, preferred: string | null) =>
    askOverpass(query, {
      endpoints: options.endpoints,
      preferred,
      fetchImpl: options.fetchImpl ?? fetch,
      log: options.log ?? (() => undefined),
      retryDelayMs: options.retryDelayMs ?? 5000,
      perServerMs: options.perServerMs ?? 120_000,
      tag: `watch ${place.id}`,
      copyFrom,
    });
  const around = `(around:${Math.round(place.km * 1000)},${place.lat},${place.lng})`;
  const answer = await ask(`[out:json][timeout:110];${SELECT(around)}out center meta;`, options.preferred ?? null);
  const elements = answer.elements as Stamped[];

  const here: [number, number] = [place.lat, place.lng];
  const inside = (record: GymRecord, slack = 0) => km(here, [record.location.position.lat, record.location.position.lng]) <= place.km + slack;
  // A little past the circle too: a gym on its edge has its copy just outside.
  const near = known.filter((record) => !record.location.isDemoData && inside(record, 0.5));
  const byRef = new Map(near.flatMap((record) => (record.location.externalRefs.openStreetMap ? [[record.location.externalRefs.openStreetMap, record] as const] : [])));
  const refs = new Set(elements.map((el) => osmRef(el)));

  const carried = near.filter((record) => inside(record, -0.05) && record.location.externalRefs.openStreetMap);
  const missing = carried.filter((record) => !refs.has(record.location.externalRefs.openStreetMap!));
  if (carried.length >= 5 && missing.length > carried.length * (1 - LEAST_SEEN)) {
    throw new AreaError(502, `${place.id}: only ${carried.length - missing.length} of ${carried.length} known gyms came back, so the answer isn't used`, 'upstream');
  }

  const matched = new Set<string>();
  const changed: UpdatedGym[] = [];
  const fresh: Array<{ el: Stamped; name: string; tags: Record<string, string>; pos: [number, number] }> = [];
  for (const el of elements) {
    const found = candidate(el);
    if (!found) continue;
    const pos: [number, number] = [found.pos[0], found.pos[1]];
    const own = byRef.get(osmRef(el));
    // The same gym under another element (a point redrawn as its building) keeps GymGO's id.
    const record = own ?? missing.find((gone) => !matched.has(gone.location.id) && sameGym(found.name, pos, gone));
    if (record) {
      matched.add(record.location.id);
      const change = changeOf(record, { gym: mapOnlyInput(found.name, found.tags, el, pos, place, []), cc: place.countryCode, tz: place.timezone, at });
      if (change) changed.push(change);
      continue;
    }
    if (options.leaveOut?.(found.name, place)) continue;
    if (place.newerThan && !(el.type !== 'relation' && el.id > place.newerThan[el.type])) continue;
    if (near.some((other) => sameGym(found.name, pos, other))) continue;
    fresh.push({ el, name: found.name, tags: found.tags, pos });
  }

  // Suburbs only when there's something new to say the suburb of.
  let endpoint = answer.endpoint;
  const added: UpdatedGym[] = [];
  if (fresh.length > 0) {
    const named = await ask(`[out:json][timeout:60];node["place"~"^(city|town|suburb|village|neighbourhood|quarter)$"]["name"]${around};out;`, endpoint);
    endpoint = named.endpoint;
    const { places } = splitElements(named.elements);
    for (const { el, name, tags, pos } of fresh) {
      const mapped = firstMapped(el, elements);
      added.push({
        gym: mapOnlyInput(name, tags, el, pos, place, places),
        cc: place.countryCode,
        tz: place.timezone,
        at,
        ...(mapped ? { mapped } : {}),
      });
    }
  }

  // A gym mapped twice and since tidied to one is still there: its other half is.
  const seen = near.filter((record) => record.location.externalRefs.openStreetMap && refs.has(record.location.externalRefs.openStreetMap));
  const halved = ({ location: { name, position: p } }: GymRecord) => seen.some((other) => sameGym(name, [p.lat, p.lng], other));

  // Not among the gyms any more: asked for by number, to tell one that's gone from one the answer left out.
  const lost = missing.filter((record) => !matched.has(record.location.id) && !halved(record));
  const gone: GymUpdates['gone'] = [];
  if (lost.length > 0) {
    const one = (ref: string) => {
      const [type, id] = ref.split('/');
      return `${type}(${id});`;
    };
    const asked = await ask(`[out:json][timeout:60];(${lost.map((record) => one(record.location.externalRefs.openStreetMap!)).join('')});out center tags;`, endpoint);
    endpoint = asked.endpoint;
    const still = new Map(asked.elements.map((el) => [osmRef(el), el]));
    for (const record of lost) {
      const el = still.get(record.location.externalRefs.openStreetMap!);
      if (el && splitElements([el]).gyms.length > 0 && el.tags?.name) {
        // Still a gym on the map. Moved out of the circle, then, or missed: leave it be.
        if (position(el)) continue;
      }
      gone.push({ id: record.location.id, at });
    }
  }
  return { reading: { place: { id: place.id, lat: place.lat, lng: place.lng, km: place.km, at }, added, changed, gone }, endpoint };
}
