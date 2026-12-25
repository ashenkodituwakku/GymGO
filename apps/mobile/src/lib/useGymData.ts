import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BoundingBox, GymRecord, RatingSummary } from '@gymgo/domain';
import { withoutKnown, withoutTwins } from '@gymgo/osm';
import { ApiError, api, apiBase } from './api';
import { LIMITED } from './limited';
import { needsSignIn } from './apiErrors';
import type { PackIndex } from './countryPack';
import { allBuiltInHere, builtInGyms, fetchBuiltIn, fetchUpdates, type Region } from './builtInGyms';
import { UPDATES_URL } from './gymUpdatesUrl';

/** The most gyms one area answer from the kept pack holds, nearest the middle first. */
const PACK_ANSWER = 400;

/**
 * `live`: the records came from the server just now.
 * `offline`: the server couldn't be reached, so the copy bundled with the app
 * is showing. Same sources and dates, just not refreshed.
 * `guest`: the server answered, but only answers to an account (the website lets guests in): the gyms built in, as on
 * the limited version, until you sign in. Not "offline": nothing is away, and asking again every 20 seconds won't help.
 */
export type DataStatus = 'loading' | 'live' | 'offline' | 'guest';

/**
 * Gyms found by searching an area are kept on the device too (the newest
 * 250), so a saved or recent one still shows when the server can't be
 * reached. Each keeps the date it was read from the map.
 */
const FOUND_KEY = 'gymgo.found.v1';
const FOUND_KEPT = 250;

function isRecord(value: unknown): value is GymRecord {
  const location = (value as { location?: { id?: unknown; name?: unknown; position?: unknown } } | null)?.location;
  return typeof location?.id === 'string' && typeof location.name === 'string' && typeof location.position === 'object';
}

/**
 * `signedIn`: GymGO's server answers only to an account, so the gyms are asked for once there is one. `who`: the
 * session's token, so they're asked again for whoever signs in where an account is optional (the website, where
 * `signedIn` is true for a guest too and doesn't change when they sign in).
 */
export function useGymData(signedIn: boolean, who: string | null = null) {
  const [base, setBase] = useState<GymRecord[]>(builtInGyms);
  /** `base` is the server's answer, not the gyms built in. */
  const answered = useRef(false);
  /** Gyms found by "Search this area", or fetched one by one (a saved gym outside the bundled cities). */
  const [found, setFound] = useState<GymRecord[]>([]);
  /** Gyms the server says it doesn't have (taken off the map since they were saved, say). */
  const [gone, setGone] = useState<ReadonlySet<string>>(() => new Set());
  const [status, setStatus] = useState<DataStatus>('loading');
  /** Each gym's newest member photo, for list thumbnails. */
  const [covers, setCovers] = useState<Record<string, string>>({});
  /** What members typically paid for a visit, by gym, for lists. */
  const [memberPrices, setMemberPrices] = useState<Record<string, { typicalMinor: number; count: number }>>({});
  /** Whether `memberPrices` has come from the server: until then, a gym with none has no reports known, not none. */
  const [memberPricesRead, setMemberPricesRead] = useState(false);
  /** Each gym's rating from its published reviews, for lists, cards and sorting. */
  const [ratings, setRatings] = useState<Record<string, RatingSummary>>({});
  /** Whether `ratings` has come from the server: until then (offline, or the limited version, which has no reviews)
   *  a gym's reviews are unknown, not none. */
  const [ratingsRead, setRatingsRead] = useState(false);

  const records = useMemo(() => {
    if (found.length === 0) return base;
    const known = new Set(base.map((record) => record.location.id));
    return [...base, ...found.filter((record) => !known.has(record.location.id))];
  }, [base, found]);
  /**
   * The same, without the map's own copies of gyms GymGO carries (an area
   * search's, the offline pack's, or one kept from before that city was
   * carried): what lists and the map show, so no gym shows twice. `records`
   * keeps them, so a gym saved or collected under the copy's id still opens.
   */
  // A gym the map has twice (a point and an outline, say) shows once too.
  const baseListed = useMemo(() => withoutTwins(base), [base]);
  // The found gyms left after withoutKnown are no twin of any of base's, so
  // only they need checking against each other: the same list as checking
  // all of them together (osm's same.test.ts), without going through the
  // few thousand base gyms again each time a search finds more.
  const listed = useMemo(() => (found.length === 0 ? baseListed : [...baseListed, ...withoutTwins(withoutKnown(found, base))]), [base, baseListed, found]);
  const baseRef = useRef(base);
  baseRef.current = base;

  const addFound = useCallback((more: GymRecord[]) => {
    if (more.length === 0) return;
    setFound((current) => {
      // Newest last, so the oldest are the ones dropped when there are too many to keep.
      const byId = new Map(current.map((record) => [record.location.id, record]));
      for (const record of more) {
        byId.delete(record.location.id);
        byId.set(record.location.id, record);
      }
      return [...byId.values()];
    });
  }, []);

  // Found gyms from earlier sessions, then keep what's found from now on.
  const restored = useRef(false);
  useEffect(() => {
    AsyncStorage.getItem(FOUND_KEY)
      .then((raw) => {
        restored.current = true;
        const kept = raw ? (JSON.parse(raw) as unknown) : [];
        if (Array.isArray(kept)) {
          // Anything found this session already is newer: it goes last and wins.
          setFound((current) => {
            const byId = new Map(kept.filter(isRecord).map((record) => [record.location.id, record]));
            for (const record of current) {
              byId.delete(record.location.id);
              byId.set(record.location.id, record);
            }
            return [...byId.values()];
          });
        }
      })
      .catch(() => undefined)
      .finally(() => {
        restored.current = true;
      });
  }, []);
  useEffect(() => {
    if (!restored.current) return;
    const timer = setTimeout(() => {
      AsyncStorage.setItem(FOUND_KEY, JSON.stringify(found.slice(-FOUND_KEPT))).catch(() => undefined);
    }, 800);
    return () => clearTimeout(timer);
  }, [found]);

  const refreshMemberPrices = useCallback(() => {
    api
      .typicalPrices()
      .then((result) => {
        setMemberPrices(result.typical);
        setMemberPricesRead(true);
      })
      .catch(() => undefined);
  }, []);

  const refreshRatings = useCallback(() => {
    api
      .reviewRatings()
      .then((result) => {
        setRatings(result.ratings);
        setRatingsRead(true);
      })
      .catch(() => undefined);
  }, []);

  const refreshCovers = useCallback(() => {
    api
      .covers()
      .then((result) => setCovers(result.covers))
      .catch(() => undefined);
  }, []);

  /** Bring in the gyms built in for these parts of the world, or all of them, unless the server's have come. */
  const fetchGyms = useCallback(async (regions?: readonly Region[]) => {
    if (answered.current) return;
    const gyms = await fetchBuiltIn(regions);
    if (!answered.current) setBase(gyms);
    // Then, on the website, what the map has said about them since. (A server's own answer already has it.)
    if (UPDATES_URL && !answered.current && (await fetchUpdates(UPDATES_URL)) && !answered.current) setBase(builtInGyms());
  }, []);

  const refresh = useCallback(async () => {
    try {
      const data = await api.gyms();
      answered.current = true;
      setBase(data.gyms);
      setStatus('live');
      refreshCovers();
      refreshMemberPrices();
      refreshRatings();
    } catch (error) {
      setStatus(needsSignIn(error) ? 'guest' : 'offline');
      // The gyms built in are all there is, then: the rest of the world's too. (The limited version, which has no
      // server to ask, takes them once the app is up: app-state.tsx.)
      if (!LIMITED) void fetchGyms();
    }
  }, [refreshCovers, refreshMemberPrices, refreshRatings, fetchGyms]);

  useEffect(() => {
    // Again on each new sign-in: another account may be on this device now.
    if (signedIn) void refresh();
    // `who` too: a new sign-in.
  }, [refresh, signedIn, who]);

  /**
   * Ask the server for the gyms on the map in this box; they join the
   * records. `home` is your country (elsewhere needs Pro, so `token` says
   * who's asking). Throws when it can't, `pro_required` included.
   */
  // Your country's gyms kept on this device, once there (lib/useCountryPack.ts).
  const pack = useRef<PackIndex | null>(null);
  const setPack = useCallback((index: PackIndex | null) => {
    pack.current = index;
  }, []);

  const searchArea = useCallback(
    async (box: BoundingBox, home: string, token: string | null) => {
      // In your country, with its gyms kept here: answered at once, offline too.
      const kept = pack.current;
      if (kept && kept.country === home && kept.covers(box)) {
        const local = kept.inBox(box, PACK_ANSWER);
        addFound(local.gyms);
        return {
          gyms: withoutKnown(local.gyms, baseRef.current),
          fetchedAt: kept.builtAt,
          truncated: local.truncated,
          attribution: kept.attribution,
          where: local.timezone ? { countryCode: kept.country, timezone: local.timezone } : null,
          fromDevice: true,
        };
      }
      const answer = await api.area(box, home, token);
      addFound(answer.gyms);
      return { ...answer, gyms: withoutKnown(answer.gyms, baseRef.current), fromDevice: false };
    },
    [addFound],
  );

  /** Gyms in the kept pack called this, nearest `near` first (for search by name). */
  const packNamed = useCallback((text: string, near: { lat: number; lng: number }, limit: number) => pack.current?.named(text, near, limit) ?? [], []);
  /** One gym from the kept pack, by id, or null. */
  const packGym = useCallback((id: string) => pack.current?.byId(id) ?? null, []);

  // Gyms asked for by id that aren't loaded: fetched once each.
  const requested = useRef(new Set<string>());
  const latest = useRef(records);
  latest.current = records;
  /** Fetch any of these gyms that aren't loaded; resolves once they've arrived (or couldn't). */
  const ensureGyms = useCallback(
    async (ids: string[]): Promise<void> => {
      let loaded = new Set(latest.current.map((record) => record.location.id));
      // One of the gyms built in for another part of the world, perhaps, not fetched yet.
      if (!answered.current && !allBuiltInHere() && ids.some((id) => !loaded.has(id))) {
        await fetchGyms();
        loaded = new Set([...latest.current, ...builtInGyms()].map((record) => record.location.id));
        // Nor could it be (offline): not known to be gone.
        if (!allBuiltInHere() && apiBase() === null) return;
      }
      // Kept on this device: no need to ask.
      const kept = ids.filter((id) => !loaded.has(id)).map((id) => pack.current?.byId(id) ?? null).filter((gym): gym is GymRecord => gym !== null);
      if (kept.length) {
        addFound(kept);
        for (const gym of kept) loaded.add(gym.location.id);
      }
      const missing = ids.filter((id) => !loaded.has(id) && !requested.current.has(id));
      // No server to ask (the limited version): a gym that isn't built in or kept here can't be found anywhere, so
      // it's shown as gone, to be removed, rather than taking a Free space on Saved that nothing shows.
      if (missing.length && apiBase() === null) {
        for (const id of missing) requested.current.add(id);
        setGone((current) => (missing.every((id) => current.has(id)) ? current : new Set([...current, ...missing])));
        return;
      }
      for (const id of missing) requested.current.add(id);
      const fetchOne = (id: string) =>
        api
          .gym(id)
          .then((answer) => answer.gym)
          .catch((error: unknown) => {
            // Couldn't reach the server: try again next time. A gym that's gone stays asked.
            if (!(error instanceof ApiError)) requested.current.delete(id);
            else if (error.status === 404) setGone((current) => new Set(current).add(id));
            return null;
          });
      addFound((await Promise.all(missing.map(fetchOne))).filter((gym): gym is GymRecord => gym !== null));
    },
    [addFound, fetchGyms],
  );

  // One object while nothing in it changes, so what's built on it (the app's
  // shared state, callbacks that use it) doesn't change on every render.
  return useMemo(
    () => ({ records, listed, gone, status, covers, memberPrices, memberPricesRead, ratings, ratingsRead, refresh, refreshCovers, refreshMemberPrices, refreshRatings, searchArea, ensureGyms, fetchGyms, setPack, packNamed, packGym }),
    [records, listed, gone, status, covers, memberPrices, memberPricesRead, ratings, ratingsRead, refresh, refreshCovers, refreshMemberPrices, refreshRatings, searchArea, ensureGyms, fetchGyms, setPack, packNamed, packGym],
  );
}
