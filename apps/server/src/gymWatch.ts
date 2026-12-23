/**
 * The gym watch: keeps GymGO's gyms up to date by itself, all the time the
 * server is running, without anyone asking.
 *
 * Every city GymGO carries is read on OpenStreetMap again every three days
 * (packages/osm/src/watch.ts): a gym that has been added is added here, one
 * whose phone, website, hours, address or name has changed is changed, and
 * one GymGO carries that's been taken off is marked "It may have closed", never dropped,
 * so what's saved and reviewed still opens. Between cities it renews the
 * country packs (weekly) and the areas people have searched (fortnightly).
 *
 * One thing at a time, minutes apart, and a server that's down is left
 * alone for longer each time: the map is read through free, volunteer-run
 * servers. What's been read is kept in the database, so a restart carries
 * on where it was, and a GymGO that's been off for a while starts with
 * whatever is oldest.
 *
 * A brand-new gym appears here once someone has put it on OpenStreetMap,
 * which isn't always the day it opens.
 */

import { CARRIED_GYMS, WATCHED_PLACES, leaveOut } from '@gymgo/gym-updates';
import type { GymRecord } from '@gymgo/domain';
import { applyUpdates, type GymUpdates } from '@gymgo/osm';
import { DEFAULT_OVERPASS } from '@gymgo/osm/read';
import { joinReadings, readPlace, readingsIn, type PlaceReading, type WatchedPlace } from '@gymgo/osm/watch';
import type { AreaSearch } from './area';
import type { CountryPacks } from './countryPack';
import { seedGyms, type Db } from './db';

/** A city is read again after this long. */
const CITY_DAYS = 3;
/** Between one read and the next. */
const EVERY_MS = 5 * 60_000;
/** After a read that failed, the wait before the next of anything: doubled each time, up to half a day. */
const RETRY_MS = 10 * 60_000;
const RETRY_MOST_MS = 12 * 60 * 60_000;

export interface WatchOptions {
  endpoints?: string[];
  fetchImpl?: typeof fetch;
  retryDelayMs?: number;
  now?: () => Date;
  log?: (line: string) => void;
  /** Every gym GymGO has in code, the demo ones too: what the updates are laid over. */
  records: readonly GymRecord[];
  /** The places to read (tests give their own). */
  places?: readonly WatchedPlace[];
  packs?: Pick<CountryPacks, 'renewOldest'>;
  area?: Pick<AreaSearch, 'renewOldest'>;
}

export interface WatchState {
  places: number;
  /** Places read at least once, and how long ago the one read longest ago was. */
  read: number;
  oldest: string | null;
  newest: string | null;
  added: number;
  changed: number;
  gone: number;
}

export class GymWatch {
  private busy = false;
  private failures = 0;
  private restUntil = 0;
  private preferred: string | null = null;
  private readonly places: readonly WatchedPlace[];
  private readonly log: (line: string) => void;

  constructor(
    private readonly db: Db,
    private readonly options: WatchOptions,
  ) {
    this.places = options.places ?? WATCHED_PLACES;
    this.log = options.log ?? ((line) => console.log(line));
  }

  private now() {
    return this.options.now?.() ?? new Date();
  }

  private readings(): PlaceReading[] {
    const rows = this.db.prepare('select reading_json from gym_watch where reading_json is not null').all() as Array<{ reading_json: string }>;
    const watched = new Set(this.places.map((place) => place.id));
    return rows.map((row) => JSON.parse(row.reading_json) as PlaceReading).filter((reading) => watched.has(reading.place.id));
  }

  /** Everything read so far, as one set of updates. */
  updates(): GymUpdates {
    return joinReadings(this.readings());
  }

  /** Put the gyms in the database as the map has them now. */
  apply(): void {
    seedGyms(this.db, applyUpdates(this.options.records, this.updates()), this.now());
  }

  /**
   * Begin with what the website's file already knows (gym-updates.json, which
   * comes with GymGO's code), so a new server isn't hours behind it. Only
   * readings newer than its own are taken. Says how many.
   */
  begin(file: unknown): number {
    const have = new Map(this.readings().map((reading) => [reading.place.id, reading.place.at]));
    const newer = (readingsIn(file) ?? []).filter((reading) => this.places.some((place) => place.id === reading.place.id) && reading.place.at > (have.get(reading.place.id) ?? ''));
    const keep = this.db.prepare(
      'insert into gym_watch (place, tried_at, failures, checked_at, reading_json) values (?, ?, 0, ?, ?) on conflict(place) do update set checked_at = excluded.checked_at, failures = 0, reading_json = excluded.reading_json',
    );
    for (const reading of newer) keep.run(reading.place.id, reading.place.at, reading.place.at, JSON.stringify(reading));
    return newer.length;
  }

  state(): WatchState {
    const updates = this.updates();
    const dates = updates.places.map((place) => place.at).sort();
    return { places: this.places.length, read: dates.length, oldest: dates[0] ?? null, newest: dates[dates.length - 1] ?? null, added: updates.added.length, changed: updates.changed.length, gone: updates.gone.length };
  }

  /** The city read longest ago (or never), when it's time for it again. */
  private due(): WatchedPlace | null {
    const rows = this.db.prepare('select place, checked_at, tried_at from gym_watch').all() as Array<{ place: string; checked_at: string | null; tried_at: string }>;
    const seen = new Map(rows.map((row) => [row.place, row]));
    const cutoff = new Date(this.now().getTime() - CITY_DAYS * 86_400_000).toISOString();
    const waiting = this.places.filter((place) => (seen.get(place.id)?.checked_at ?? '') < cutoff);
    // Among those never read, the one tried longest ago: a city that keeps failing doesn't hold up the rest.
    const key = (place: WatchedPlace) => `${seen.get(place.id)?.checked_at ?? ''}|${seen.get(place.id)?.tried_at ?? ''}`;
    return waiting.sort((a, b) => key(a).localeCompare(key(b)))[0] ?? null;
  }

  /** Read one thing again: a city if one is due, else a country pack or a searched area. Says what, or null for nothing to do. */
  async step(): Promise<string | null> {
    if (this.busy || this.now().getTime() < this.restUntil) return null;
    this.busy = true;
    try {
      const place = this.due();
      const did = place ? await this.read(place) : (this.options.packs?.renewOldest() ?? (await this.options.area?.renewOldest()) ?? null);
      this.failures = 0;
      return did;
    } catch (error) {
      this.failures += 1;
      const wait = Math.min(RETRY_MOST_MS, RETRY_MS * 2 ** (this.failures - 1));
      this.restUntil = this.now().getTime() + wait;
      this.log(`[gyms] The map didn't answer (${error instanceof Error ? error.message : 'error'}). Trying again in ${Math.round(wait / 60_000)} minutes.`);
      return null;
    } finally {
      this.busy = false;
    }
  }

  private async read(place: WatchedPlace): Promise<string> {
    const tried = this.now().toISOString();
    this.db
      .prepare('insert into gym_watch (place, tried_at, failures) values (?, ?, 1) on conflict(place) do update set tried_at = excluded.tried_at, failures = failures + 1')
      .run(place.id, tried);
    const { reading, endpoint } = await readPlace(place, this.options.places ? this.options.records : CARRIED_GYMS, {
      endpoints: this.options.endpoints?.length ? this.options.endpoints : DEFAULT_OVERPASS,
      preferred: this.preferred,
      fetchImpl: this.options.fetchImpl,
      retryDelayMs: this.options.retryDelayMs,
      leaveOut,
      now: () => this.now(),
    });
    this.preferred = endpoint;
    const before = new Set(this.updates().added.map((item) => item.gym.osm));
    this.db.prepare('update gym_watch set checked_at = ?, failures = 0, reading_json = ? where place = ?').run(reading.place.at, JSON.stringify(reading), place.id);
    this.apply();
    const fresh = reading.added.filter((item) => !before.has(item.gym.osm));
    this.log(
      `[gyms] ${place.id} read again: ${fresh.length} new${fresh.length ? ` (${fresh.slice(0, 5).map((item) => item.gym.name).join(', ')}${fresh.length > 5 ? '…' : ''})` : ''}, ${reading.changed.length} with new details, ${reading.gone.length} no longer on the map`,
    );
    return place.id;
  }

  /** Keep going, for as long as the server runs. */
  start(): void {
    setTimeout(() => void this.step(), 20_000).unref();
    setInterval(() => void this.step(), EVERY_MS).unref();
  }
}
