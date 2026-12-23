/**
 * What the map says now about gyms GymGO already carries: the gyms added
 * since they were last written down, the ones whose details changed, and the
 * ones taken off it. Kept apart from the gyms themselves and laid over them
 * (`applyUpdates`), by the server and by the website alike, so a gym's own
 * record, its id and anything found about it by hand are never lost to a
 * refresh.
 *
 * Only what came from the map is ever changed by the map. A gym with
 * anything read from its operator keeps it.
 *
 * No network here, so it is unit-tested in Node (watch.ts does the reading).
 */

import type { GymRecord, Provenance } from '@gymgo/domain';
import { mapOnlyRecord, type MapOnlyGym } from './record';
import { km } from './rules';

/** A gym as the map has it now, and where and when that was read. */
export interface UpdatedGym {
  gym: MapOnlyGym;
  cc: string;
  tz: string;
  at: string;
  /** About when it was first put on the map, if that's known (watch.ts, `firstMapped`). */
  mapped?: string;
}

export interface GymUpdates {
  version: 1;
  /** Each place read: a circle, and when. Every gym in it from the map was seen again then, unless it's in `gone`. */
  places: Array<{ id: string; lat: number; lng: number; km: number; at: string }>;
  added: UpdatedGym[];
  /** Gyms GymGO carries whose details on the map are different now. `gym.id` is GymGO's own id for it. */
  changed: UpdatedGym[];
  /** Gyms GymGO carries that are no longer on the map as gyms. */
  gone: Array<{ id: string; at: string }>;
}

/** What one place's reading found different. */
export interface PlaceReading {
  place: GymUpdates['places'][number];
  added: UpdatedGym[];
  changed: UpdatedGym[];
  gone: GymUpdates['gone'];
}

const fromMap = (provenance: Provenance) => provenance.sources.length > 0 && provenance.sources.every((source) => source.evidenceRef?.startsWith('https://www.openstreetmap.org/'));
/** Whether a gym's record rests on the map for what it is and where: then the map can say it's changed, or gone. */
const mapOnly = (record: GymRecord) => {
  const { sources } = record.location.provenance;
  return !record.location.isDemoData && Boolean(record.location.externalRefs.openStreetMap) && sources.length > 0 && sources.every((source) => source.sourceType !== 'operator_website' && source.sourceType !== 'owner_submission');
};

/** A name whichever apostrophe it was typed with. */
const plain = (name: string) => name.replaceAll('’', "'").trim();

/** A gym's record with what the map says now in place of what it said then. Its id, position and anything not from the map stay. */
function refreshed(record: GymRecord, { gym, cc, tz, at }: UpdatedGym): GymRecord {
  const now = mapOnlyRecord({ ...gym, id: record.location.id }, { countryCode: cc, timezone: tz, fetchedAt: at });
  const { location } = record;
  const others = location.provenance.sources.filter((source) => !source.evidenceRef?.startsWith('https://www.openstreetmap.org/'));
  const kept = record.schedules.filter((schedule) => !(schedule.audience === 'member' && fromMap(schedule.provenance)));
  return {
    ...record,
    location: {
      ...location,
      name: plain(now.location.name) === plain(location.name) ? location.name : now.location.name,
      brand: now.location.brand ?? null,
      branch: now.location.branch ?? null,
      trainingTypes: now.location.trainingTypes,
      address: { ...location.address, line1: now.location.address.line1 || location.address.line1 },
      phone: now.location.phone,
      email: now.location.email,
      // A website found by hand for a gym the map lists without one stays (its source is one of `others`).
      website: gym.website ?? (others.length > 0 ? location.website : now.location.website),
      activities: now.location.activities,
      externalRefs: { ...location.externalRefs, openStreetMap: gym.osm },
      provenance: { ...location.provenance, sources: [now.location.provenance.sources[0]!, ...others] },
    },
    amenities: now.amenities,
    // Hours the map gives, unless what's kept already says when members get in.
    schedules: kept.some((schedule) => schedule.audience === 'member') ? kept : [...kept, ...now.schedules.filter((schedule) => schedule.audience === 'member')],
  };
}

const hoursOf = (record: GymRecord) => {
  const member = record.schedules.find((schedule) => schedule.audience === 'member');
  if (!member || !fromMap(member.provenance)) return '';
  return member.alwaysOpen ? 'always' : member.windows.map((window) => `${window.day}:${window.openMinute}-${window.closeMinute}`).sort().join(',');
};
const amenitiesOf = (record: GymRecord) => record.amenities.map((item) => `${item.amenityId}=${item.present}`).sort().join(',');

/**
 * Whether the map says something different now about a gym GymGO carries:
 * its name, contact details, address, hours or facilities. Null when it
 * says the same, or when the gym isn't one the map speaks for.
 */
export function changeOf(record: GymRecord, now: UpdatedGym): UpdatedGym | null {
  if (!mapOnly(record)) return null;
  const next = refreshed(record, now);
  const facts = (of: GymRecord) => [of.location.name, of.location.phone, of.location.email, of.location.website, of.location.address.line1, of.location.externalRefs.openStreetMap, hoursOf(of), amenitiesOf(of)].join('|');
  return facts(next) === facts(record) ? null : { ...now, gym: { ...now.gym, id: record.location.id } };
}

/** Its sources and hours from the map, read again on this date and saying the same. */
function seenAgain(record: GymRecord, at: string): GymRecord {
  const again = (provenance: Provenance): Provenance => {
    if (!provenance.sources.some((source) => source.evidenceRef?.startsWith('https://www.openstreetmap.org/') && source.checkedAt < at)) return provenance;
    return { ...provenance, sources: provenance.sources.map((source) => (source.evidenceRef?.startsWith('https://www.openstreetmap.org/') && source.checkedAt < at ? { ...source, checkedAt: at } : source)) };
  };
  const provenance = again(record.location.provenance);
  if (provenance === record.location.provenance && !record.schedules.some((schedule) => again(schedule.provenance) !== schedule.provenance)) return record;
  return {
    ...record,
    location: { ...record.location, provenance },
    schedules: record.schedules.map((schedule) => ({ ...schedule, provenance: again(schedule.provenance) })),
    amenities: record.amenities.map((amenity) => ({ ...amenity, provenance: again(amenity.provenance) })),
  };
}

/** "It may have closed" starts it: the answer for a visit and the questions to ask go by those words (domain access.ts). */
const goneNote = (at: string) => `It may have closed: it’s no longer on OpenStreetMap (checked ${at.slice(0, 10)}).`;

/** GymGO's gyms with these updates laid over them: details that changed, dates they were checked, gyms that may be gone, and the new ones. */
export function applyUpdates(records: readonly GymRecord[], updates: GymUpdates | null): GymRecord[] {
  if (!updates) return [...records];
  const changed = new Map(updates.changed.map((item) => [item.gym.id, item]));
  const gone = new Map(updates.gone.map((item) => [item.id, item.at]));
  const ids = new Set(records.map((record) => record.location.id));
  // A gym that was new then and has since been written down with the rest isn't new twice.
  const refs = new Set(records.flatMap((record) => record.location.externalRefs.openStreetMap ?? []));
  const out = records.map((record) => {
    if (!mapOnly(record)) return record;
    const { id, position } = record.location;
    const left = gone.get(id);
    if (left) return { ...record, location: { ...record.location, operatingStatus: 'unknown' as const, operatingStatusNote: goneNote(left) } };
    const change = changed.get(id);
    if (change) return refreshed(record, change);
    let at = '';
    for (const place of updates.places) {
      // Well inside the circle: one on its very edge may not have been in the answer.
      if (place.at > at && km([position.lat, position.lng], [place.lat, place.lng]) <= place.km - 0.05) at = place.at;
    }
    return at ? seenAgain(record, at) : record;
  });
  for (const { gym, cc, tz, at, mapped } of updates.added) {
    if (ids.has(gym.id) || refs.has(gym.osm)) continue;
    ids.add(gym.id);
    const record = mapOnlyRecord(gym, { countryCode: cc, timezone: tz, fetchedAt: at });
    out.push(mapped ? { ...record, location: { ...record.location, mappedOn: mapped.slice(0, 10) } } : record);
  }
  return out;
}

/**
 * The readings in a gym-updates.json, wherever it came from: each has a
 * place, when it was read and three lists. Null when it isn't that file.
 */
export function readingsIn(body: unknown): PlaceReading[] | null {
  const { version, readings } = (body ?? {}) as { version?: unknown; readings?: unknown };
  if (version !== 1 || !Array.isArray(readings)) return null;
  return readings.filter(
    (reading): reading is PlaceReading => typeof reading?.place?.id === 'string' && typeof reading.place.at === 'string' && [reading.added, reading.changed, reading.gone].every(Array.isArray),
  );
}

/** Several places' readings as one set of updates. A gym in two circles counts once, by the newer reading. */
export function joinReadings(readings: readonly PlaceReading[]): GymUpdates {
  const newest = [...readings].sort((a, b) => a.place.at.localeCompare(b.place.at));
  const added = new Map<string, UpdatedGym>();
  const changed = new Map<string, UpdatedGym>();
  const gone = new Map<string, string>();
  for (const reading of newest) {
    for (const item of reading.added) added.set(item.gym.osm, item);
    for (const item of reading.changed) changed.set(item.gym.id, item);
    for (const item of reading.gone) gone.set(item.id, item.at);
  }
  for (const id of gone.keys()) changed.delete(id);
  return { version: 1, places: newest.map((reading) => reading.place), added: [...added.values()], changed: [...changed.values()], gone: [...gone].map(([id, at]) => ({ id, at })) };
}
