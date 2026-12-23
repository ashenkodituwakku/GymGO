/**
 * Reading OpenStreetMap through the free Overpass servers, and turning what
 * they answer into map-only gyms: shared by the server's area searches,
 * country packs and gym watch, and by the script that brings the website's
 * built-in gyms up to date.
 */

import { branchOf, brandOf, contactOf, extrasOf, line1Of, osmRef } from './fields';
import type { MapOnlyGym } from './record';
import { km, position, slug, trainingType, type OsmElement } from './rules';

type Fetch = typeof fetch;

export class AreaError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: string,
  ) {
    super(message);
  }
}

/**
 * The public Overpass servers, tried in turn: the main one first, then the
 * public instances listed on the OpenStreetMap wiki. Any one of them is
 * often slow or refusing a given network at a given moment.
 */
export const DEFAULT_OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  // The main service's second instance: often answers when the first refuses a network.
  'https://lz4.overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];
const USER_AGENT = 'GymGO/0.1 (gym finder; https://github.com/ashenkodituwakku/GymGO)';

/** Australia's time zones and the state each one means (Sydney's is also Canberra's, so it's settled by postcode). */
const AU_ZONE_STATE: Record<string, string> = {
  'Australia/Melbourne': 'VIC', 'Australia/Brisbane': 'QLD', 'Australia/Lindeman': 'QLD', 'Australia/Adelaide': 'SA',
  'Australia/Perth': 'WA', 'Australia/Eucla': 'WA', 'Australia/Hobart': 'TAS', 'Australia/Darwin': 'NT',
  'Australia/Broken_Hill': 'NSW', 'Australia/Lord_Howe': 'NSW', 'Australia/Sydney': '',
};

const AU_STATES = new Set(['ACT', 'NSW', 'NT', 'QLD', 'SA', 'TAS', 'VIC', 'WA']);
const AU_STATE_NAMES: Record<string, string> = {
  QUEENSLAND: 'QLD', 'WESTERN AUSTRALIA': 'WA', 'SOUTH AUSTRALIA': 'SA', TASMANIA: 'TAS',
  'AUSTRALIAN CAPITAL TERRITORY': 'ACT', 'NEW SOUTH WALES': 'NSW', VICTORIA: 'VIC', 'NORTHERN TERRITORY': 'NT',
};

/** The Australian state a postcode belongs to (Australia Post's ranges). */
export function auStateForPostcode(postcode: string): string {
  if (!/^\d{4}$/.test(postcode)) return '';
  const n = Number(postcode);
  if ((n >= 200 && n <= 299) || (n >= 2600 && n <= 2618) || (n >= 2900 && n <= 2920)) return 'ACT';
  if (n >= 800 && n <= 999) return 'NT';
  if (n >= 1000 && n <= 2999) return 'NSW';
  if ((n >= 3000 && n <= 3999) || (n >= 8000 && n <= 8999)) return 'VIC';
  if ((n >= 4000 && n <= 4999) || (n >= 9000 && n <= 9999)) return 'QLD';
  if (n >= 5000 && n <= 5999) return 'SA';
  if (n >= 6000 && n <= 6999) return 'WA';
  if (n >= 7000 && n <= 7999) return 'TAS';
  return '';
}

/** Where a gym is, as its record needs it. */
export interface GymWhere {
  /** ISO 3166-1 alpha-2: "AU", "US", "GB", "JP". Territories count as their country (Puerto Rico is US). */
  countryCode: string;
  /** IANA time zone: "Australia/Melbourne", "Europe/London". */
  timezone: string;
}

/**
 * Ask the Overpass servers in turn; the first that answers properly wins. A
 * slow, busy or odd one passes to the next. `preferred` (the one that
 * answered last time) is asked first, so a server that's down, or refuses
 * this network, costs one wait rather than one per question. A server that
 * says it's busy (429, 504) gets one more try after a pause: a busy mirror
 * often answers the second time, and it may be the only one that answers.
 */
export async function askOverpass(
  query: string,
  options: {
    endpoints: string[];
    preferred?: string | null;
    fetchImpl: Fetch;
    log: (line: string) => void;
    retryDelayMs: number;
    perServerMs: number;
    tag: string;
    /** Refuse a server whose copy of the map is older than this: it would bring back what's since been changed. */
    copyFrom?: Date;
  },
): Promise<{ elements: OsmElement[]; endpoint: string }> {
  let busy = false;
  const { endpoints, preferred } = options;
  const order = preferred ? [preferred, ...endpoints.filter((endpoint) => endpoint !== preferred)] : endpoints;
  for (const endpoint of order) {
    const host = new URL(endpoint).host;
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      try {
        const response = await options.fetchImpl(endpoint, {
          method: 'POST',
          headers: { 'User-Agent': USER_AGENT, 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
          body: new URLSearchParams({ data: query }).toString(),
          signal: AbortSignal.timeout(options.perServerMs),
        });
        const saysBusy = response.status === 429 || response.status === 504;
        if (saysBusy) busy = true;
        const body = (await response.json().catch(() => null)) as { elements?: OsmElement[]; remark?: string; osm3s?: { timestamp_osm_base?: string } } | null;
        // A runtime error comes back as 200 with a remark and no data: not an answer.
        if (response.ok && body && Array.isArray(body.elements) && !/error/i.test(body.remark ?? '')) {
          const copied = Date.parse(body.osm3s?.timestamp_osm_base ?? '');
          if (!options.copyFrom || !(copied < options.copyFrom.getTime())) return { elements: body.elements, endpoint };
          options.log(`[${options.tag}] ${host} has the map as it was on ${new Date(copied).toISOString().slice(0, 10)}; trying the next`);
          break;
        }
        const again = saysBusy && attempt === 1;
        options.log(`[${options.tag}] ${host} answered ${response.status}${body?.remark ? `: ${body.remark.slice(0, 120)}` : ''}; ${again ? 'trying it again' : 'trying the next'}`);
        if (!again) break;
        await new Promise((resolve) => setTimeout(resolve, options.retryDelayMs));
      } catch (error) {
        // Timed out or unreachable: try the next.
        options.log(`[${options.tag}] ${host} didn't answer (${error instanceof Error ? error.name : 'error'}); trying the next`);
        break;
      }
    }
  }
  throw busy
    ? new AreaError(503, 'The map service is busy. Try again in a minute.', 'upstream')
    : new AreaError(502, 'The map service didn’t answer. Try again in a minute.', 'upstream');
}

export interface Place {
  name: string;
  pos: [number, number];
  /** Its place tag: suburb, town, city, neighbourhood… */
  kind?: string;
}

/** Places an Australian address names: a neighbourhood ("Greek Precinct") isn't one. */
const ADDRESS_PLACES = new Set(['suburb', 'town', 'village', 'city']);
/** A suburb further from a gym than this says nothing about where it is. */
const SUBURB_REACH_KM = 3;

/**
 * A mapped gym's fields for a map-only record: its address worked out for
 * its country (Australia's and the US's states checked), and a suburb or
 * town from the nearest named place when the map gives none.
 */
export function mapOnlyInput(
  name: string,
  tags: Record<string, string>,
  el: OsmElement,
  pos: [number, number],
  where: GymWhere,
  places: Place[],
): MapOnlyGym {
  const nearestWithin = (reach: number, only?: Set<string>) =>
    places
      .filter((place) => !only || only.has(place.kind ?? ''))
      .map((place) => ({ place, d: km(pos, place.pos) }))
      .filter((item) => item.d <= reach)
      .sort((a, b) => a.d - b.d)[0]?.place.name;
  const nearest = nearestWithin(8);
  // Australian addresses name the suburb, and most gyms there are mapped
  // without one; their address city is the whole metro ("Melbourne"), so
  // the nearest suburb says more than it does.
  const locality =
    tags['addr:suburb'] ||
    (where.countryCode === 'AU' ? nearestWithin(SUBURB_REACH_KM, ADDRESS_PLACES) : undefined) ||
    tags['addr:city'] ||
    nearest ||
    '';
  const rawPostcode = (tags['addr:postcode'] ?? '').trim();
  let state: string;
  let postcode: string;
  if (where.countryCode === 'AU') {
    postcode = /^\d{4}$/.test(rawPostcode) ? rawPostcode : '';
    let named = (tags['addr:state'] ?? '').trim().toUpperCase();
    named = AU_STATE_NAMES[named] ?? named;
    state = AU_STATES.has(named) ? named : auStateForPostcode(postcode) || AU_ZONE_STATE[where.timezone] || '';
  } else if (where.countryCode === 'US') {
    postcode = /^\d{5}/.test(rawPostcode) ? rawPostcode.slice(0, 5) : '';
    const named = (tags['addr:state'] ?? '').trim().toUpperCase();
    state = /^[A-Z]{2}$/.test(named) ? named : '';
  } else {
    // Elsewhere, as mapped: postcodes and regions take too many shapes to check.
    postcode = rawPostcode.slice(0, 12);
    state = (tags['addr:state'] || tags['addr:province'] || '').trim().slice(0, 40);
  }
  const branch = branchOf(tags);
  const { hoursUnreadable: _unreadable, ...extras } = extrasOf(tags);
  return {
    id: `${slug(name) || 'gym'}-${el.type[0]}${el.id}`,
    osm: osmRef(el),
    name,
    ...brandOf(tags),
    ...(branch ? { branch } : {}),
    line1: line1Of(tags, where.countryCode),
    locality,
    state,
    postcode,
    lat: Number(pos[0].toFixed(6)),
    lng: Number(pos[1].toFixed(6)),
    type: trainingType(name, tags),
    ...contactOf(tags),
    ...extras,
  };
}

/** The places and gyms in an Overpass answer. */
export function splitElements(elements: OsmElement[]): { gyms: OsmElement[]; places: Place[] } {
  const places: Place[] = [];
  const gyms: OsmElement[] = [];
  for (const el of elements) {
    // Gyms are mapped three ways: the current tag, the older amenity=gym, and a sports centre for fitness.
    const tags = el.tags ?? {};
    if (tags.leisure === 'fitness_centre' || tags.amenity === 'gym' || (tags.leisure === 'sports_centre' && /fitness|weightlifting|crossfit/.test(tags.sport ?? ''))) gyms.push(el);
    else if (el.tags?.place && el.tags.name) {
      const pos = position(el);
      if (pos) places.push({ name: el.tags['name:en'] || el.tags.name, pos, kind: el.tags.place });
    }
  }
  return { gyms, places };
}

