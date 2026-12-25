/**
 * The Explore tab: a map, and sheets over it — the way Apple Maps works.
 *
 * On a phone the results sheet is always there (peeking, half, or full),
 * floating just above the tab bar; a gym's place card and the filters stack
 * on top of it. Your account is in the Profile tab.
 *
 * In a wide browser window (the PC), the same content sits in floating glass
 * panels down the left, the way Maps on a Mac lays out its sidebar and place
 * card, and the map fills the rest.
 */

import BottomSheet, {
  BottomSheetModal,
  BottomSheetModalProvider,
  type BottomSheetBackdropProps,
  BottomSheetBackdrop,
  BottomSheetHandle,
  type BottomSheetHandleProps,
  useBottomSheetSpringConfigs,
} from '@gorhom/bottom-sheet';
import { useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { useFocusEffect, useIsFocused, useRouter } from 'expo-router';
import { ActionSheetIOS, ActivityIndicator, BackHandler, Keyboard, Platform, ScrollView, StyleSheet, View, useWindowDimensions, type TextInputInstance, type ViewInstance } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { isWithinBox, type BoundingBox, type HoursNeed } from '@gymgo/domain';
import { withoutKnown } from '@gymgo/osm';
import { MELBOURNE_ATTRIBUTION } from '@gymgo/melbourne-data';
import { useGlassRedraw } from '@/components/Redrawn';
import { ApiError, api, problemText } from '@/lib/api';
import { needsSignIn } from '@/lib/apiErrors';
import { useExploreRequest, type ExploreRequest } from '@/lib/exploreRequests';
import { EMPTY, locatedNotice, placeWords } from '@/lib/copy';
import { openingPlace } from '@/lib/country';
import { haptic } from '@/lib/haptics';
import { focusBack } from '@/lib/focusNext';
import { cityAt, cityNear, type AppPlace, type WorldCity } from '@/lib/places';
import { useApp } from '@/lib/app-state';
import { placeForEnter, suggestGyms } from '@/lib/gymSearch';
import { foldNamesAhead, suggest, suggestionForEnter, type Suggestion } from '@/lib/suggest';
import { useRecentPlaces, type RecentPlace } from '@/lib/recentPlaces';
import type { PackTown } from '@/lib/countryPack';
import { useBottomClearance, useOverhang } from '@/lib/layout';
import { resultFor } from '@/lib/results';
import { SORTS, THIS_AREA, YOUR_LOCATION, applyRelaxation, atPlace, atWorldCity, boxDrift, inArea, moveTo, nameForArea, runSearchShared, withBudgetToggled, withEquipmentToggled, withHoursToggled } from '@/lib/query';
import { checkTimeZoneSupport } from '@/lib/selfcheck';
import { CHILD_TOUCH, NO_TOUCH, color, face, radius, shadow, space, themed } from '@/lib/theme';
import { FiltersContent } from '@/components/FiltersContent';
import { Glass, inkOnMapGlass } from '@/components/Glass';
import { FOLD_SHIFT, useSidebarInset, useSidebarOpening, useSidebarUnfolded } from '@/components/Sidebar';
import { mapStyleFor } from '@/lib/mapStyles';
import { useThemeChoice } from '@/lib/themePrefs';
import { GoogleModal } from '@/components/GoogleModal';
import { ChoiceSheet } from '@/components/ChoiceSheet';
import { GymMap, type GymMapHandle, type MapPin } from '@/components/GymMap';
import { Icon } from '@/components/Icon';
import { MemberAccess } from '@/components/MemberAccess';
import { MemberKit } from '@/components/MemberKit';
import { MemberPrices } from '@/components/MemberPrices';
import { MemberStatus, StatusWarning } from '@/components/MemberStatus';
import { GymPhotos, PhotoHero, PhotoRow } from '@/components/PhotoHero';
import { PlaceCard, PlaceHeader } from '@/components/PlaceCard';
import { GymNotes } from '@/components/GymNotes';
import { CollectCard } from '@/components/CollectCard';
import { ResultsContent } from '@/components/ResultsContent';
import { ReviewsSection } from '@/components/ReviewsSection';
import { FloatingGlassBackground, FloatingSolidBackground, SHEET_GAP, SHEET_SCROLL_ONLY, SHEET_SIDE, SheetClip, SheetOpener, SheetScrollView } from '@/components/SheetBackground';
import { CloseButton, ControlCapsule, Txt } from '@/components/ui';
import { ARRIVE, DROP_IN, FADE_IN, FADE_OUT, LEAVE, Pressable, usePressScale } from '@/components/motion';
import { FullVersionNote } from '@/components/FullVersionNote';
import { WeatherBadge } from '@/components/Weather';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { usePageTitle } from '@/lib/pageTitle';
import { LIMITED } from '@/lib/limited';
import { releaseKeyboard } from '@/lib/keyboardHold';
import { TAP } from '@/lib/pointer';
import { tuckGymPal } from '@/lib/gymPalBus';
import { inDialog } from '@/lib/inDialog';

const PEEK = 150;

/** A browser element, as far as moving focus goes. */
type FocusTarget = { focus?: (options?: { preventScroll?: boolean }) => void; isConnected?: boolean };
/**
 * Below this width the phone layout is used, even in a browser. From an
 * iPad mini held upright (744 points), and on a phone on its side, the
 * results are a panel down the left over the map, as Apple Maps has them
 * there, rather than a sheet 700 points wide (upright) or one hiding most of
 * the map (on its side). It was 900, a computer's.
 */
const WIDE = 744;
const PANEL_WIDTH = 390;
const PANEL_GAP = 16;
/**
 * The least map worth leaving beside the panels. With less room than a
 * gym's card (or Filters) beside the results and this much map, the card
 * takes the results' place instead: beside a docked sidebar a third pane
 * left a sliver of map, and under 1060 points it ran off the window.
 */
const MIN_MAP = 360;

// Made once: a component identity that changes would remount the sheet.

type Panel = 'place' | 'filters' | null;

/**
 * Puts the cursor in the search box. In a browser, without the browser
 * scrolling to it: done while the sheet is still rising, that scrolled the
 * sheet's own contents up under its top edge, cutting off the search box,
 * and they stayed there.
 */
function focusQuietly(input: { focus: () => void } | null) {
  if (!input) return;
  if (Platform.OS !== 'web') return input.focus();
  const box = input as unknown as HTMLElement;
  // The box is the list's first row: with the list scrolled down, bring the
  // list back to its top (only the list, never the sheet that holds it).
  let list = box.parentElement;
  while (list && !/(auto|scroll)/.test(getComputedStyle(list).overflowY)) list = list.parentElement;
  if (list && box.getBoundingClientRect().top < list.getBoundingClientRect().top) list.scrollTop = 0;
  box.focus({ preventScroll: true });
}

/**
 * The last request from another tab that Explore acted on (Near me, a gym to
 * open). Kept outside the screen: a change of colours draws it again from
 * scratch, and it acted on the same request again (found you by GPS once
 * more, reopened the gym).
 */
const handled = { nonce: 0 };
/** The last request whose change to the search has been made. */
const searched = { nonce: 0 };

/**
 * Listens for the other tabs' requests (lib/exploreRequests.ts) and passes on the newest once Explore is the screen
 * showing: a part of its own, so a request draws only this, not all of Explore, unseen in another tab. The change to
 * the search goes before Explore shows; the rest after.
 */
function ExploreRequests({ onSearch, onRequest }: { onSearch: (request: ExploreRequest) => void; onRequest: (request: ExploreRequest) => void }) {
  const request = useExploreRequest();
  const shown = useIsFocused();
  useLayoutEffect(() => {
    if (shown && request) onSearch(request);
  }, [shown, request, onSearch]);
  useEffect(() => {
    if (shown && request) onRequest(request);
  }, [shown, request, onRequest]);
  return null;
}

export default function ExploreTab() {
  useGlassRedraw();
  // Its own safe area provider, so the sheets measure from this screen.
  return (
    <SafeAreaProvider>
      <MapScreen />
    </SafeAreaProvider>
  );
}

function MapScreen() {
  const insets = useSafeAreaInsets();
  const clearance = useBottomClearance();
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  // The map leaning over, with its buildings up (lib/mapTilt.ts).
  const [tilted, setTilted] = useState(false);
  const wide = Platform.OS === 'web' && width >= WIDE;
  // How far the docked sidebar (Appearance → Layout → Sidebar) reaches over the map's left edge: here, folded to its capsule.
  const start = useSidebarInset();
  // Unfolded from its capsule, the sidebar takes more room: the panels (and what floats beside them)
  // move across with it, on the same moving value, so the two travel as one.
  const opening = useSidebarOpening();
  const unfolded = useSidebarUnfolded();
  // (Each moving piece carries its own transform: a full-window layer to move them all at once took
  // every click and drag meant for the map, as a browser loses an animated view's pass-through.)
  const aside = useAnimatedStyle(() => ({ transform: [{ translateX: (opening?.value ?? 0) * FOLD_SHIFT }] }));
  // Appearance's map style: Pro's, like the looks (yours until the plan is known, so it doesn't flash Standard).
  const themeChoice = useThemeChoice();
  const asideHalf = useAnimatedStyle(() => ({ transform: [{ translateX: ((opening?.value ?? 0) * FOLD_SHIFT) / 2 }] }));
  const asideLeft = useAnimatedStyle(() => ({ marginLeft: (opening?.value ?? 0) * FOLD_SHIFT }));

  // The time-zone self-check runs once; its answer can't change mid-session.
  const selfCheck = useMemo(() => checkTimeZoneSupport(), []);

  const { data, account, filters, setFilters, addRecent, here, locate: findMe, prefs, prefsReady, mayExplore, openPro, lookup, searchHere, billing, pack } = useApp();
  usePageTitle('Explore');
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sheetTop, setSheetTop] = useState(PEEK);
  const [cardScrolled, setCardScrolled] = useState(false);
  // The gym whose Google Maps page is open, full screen over everything.
  const [googleFor, setGoogleFor] = useState<string | null>(null);
  // Desktop: which panel sits beside the results.
  const [panel, setPanel] = useState<Panel>(null);
  // In a browser the side panel (a gym's card, or Filters) takes the keyboard's focus as it opens, as
  // the phone's sheets do (components/SheetBackground.tsx), and gives it back to what opened it when it
  // closes: left behind, Tab walked the whole list (77 rows near the CBD) before it reached the card.
  const sidePanel = useRef<ViewInstance>(null);
  const panelOpener = useRef<FocusTarget | null>(null);
  // Phone: whether the Filters sheet is up.
  const filtersShown = useRef(false);
  // The same, for GymPal's button: the Filters sheet covers its corner too.
  const [filtersOpen, setFiltersOpen] = useState(false);
  // Phone: where the results sheet was before a place card pushed it down,
  // so closing the card puts it back — as Maps does.
  const sheetIndex = useRef(1);
  const restoreIndex = useRef<number | null>(null);
  // Phone: the results sheet was asked to open all the way (Home's search)
  // and hasn't yet. Arriving from another tab the sheet is still rising to
  // its first height, which wins over the ask; it opens fully once there.
  const wantFull = useRef(false);

  // The area on screen, and whether "Search this area" is reading the map.
  // Where the map is: kept aside, not drawn from. It only decides whether
  // Search this area is offered, so that answer is what's kept in state:
  // every pan used to draw the whole of Explore again, list and all.
  const viewBox = useRef<BoundingBox | null>(null);
  const [areaBusy, setAreaBusy] = useState(false);
  const areaAsking = useRef(false);
  const areaPress = usePressScale();

  const map = useRef<GymMapHandle>(null);
  const mainSheet = useRef<BottomSheet>(null);
  const placeSheet = useRef<BottomSheetModal>(null);
  const filterSheet = useRef<BottomSheetModal>(null);
  const searchInput = useRef<TextInputInstance>(null);

  // The list, the pins and the counts follow a change of filters a moment after the chips, in a render React can
  // pause (useDeferredValue): a chip lights under your finger at once, rather than once every row is drawn again.
  const listFilters = useDeferredValue(filters);
  // "As of" is fixed per render pass so the list and the card agree on
  // freshness; it moves on whenever the filters or data do.
  const asOf = useMemo(() => new Date(), [listFilters, data.records]);
  // Another country than yours, without Pro: no pins or list, just the way to Pro (or home).
  // The same object while nothing in it changes, so the results panel (memoised) isn't redrawn for it.
  const lockedCountry = mayExplore(filters.countryCode) ? null : filters.countryCode;
  const locked = useMemo(() => (lockedCountry === null ? null : { country: lockedCountry, home: prefs.country ?? lockedCountry }), [lockedCountry, prefs.country]);
  // Each gym once: not the map's own copy of one GymGO carries too.
  const loaded = useMemo(() => data.listed.filter((record) => mayExplore(record.location.address.countryCode)), [data.listed, mayExplore]);
  // Typing a gym's name also finds it among your country's gyms kept on this device.
  const { packNamed } = data;
  // What's typed, a moment behind, for the suggestions (useDeferredValue): the letter shows in the box at once and
  // the suggestions follow in a render React can pause, rather than the box waiting for them.
  const suggestFor = useDeferredValue(query);
  const packMatches = useMemo(
    () => (suggestFor.trim().length >= 2 && pack.index ? packNamed(suggestFor, filters.centre, 6) : []),
    [suggestFor, pack.index, packNamed, filters.centre],
  );
  const searchable = useMemo(() => {
    if (packMatches.length === 0) return loaded;
    return [...loaded, ...withoutKnown(packMatches, loaded)];
  }, [loaded, packMatches]);
  // What the search box suggests as you type: gyms, suburbs, towns and cities, nearest and best first (lib/suggest.ts).
  const towns = useMemo(() => pack.index?.towns() ?? [], [pack.index]);
  // Every name folded before the first letter typed, a little at a time once the gyms are in (lib/suggest.ts):
  // the first letters were the slowest to show.
  useEffect(() => foldNamesAhead(loaded, towns), [loaded, towns]);
  const suggestions = useMemo(
    () => (suggestFor.trim() ? suggest(suggestFor, { centre: filters.centre, home: prefs.country ?? filters.countryCode, records: searchable, towns }) : []),
    [suggestFor, filters.centre, filters.countryCode, prefs.country, searchable, towns],
  );
  const outcome = useMemo(() => {
    const found = runSearchShared(listFilters, { records: data.listed, ratings: data.ratings }, asOf);
    return locked ? { ...found, results: [] } : found;
  }, [listFilters, data.listed, data.ratings, asOf, locked === null]);
  const pins: MapPin[] = useMemo(
    () =>
      outcome.results.map((result) => ({
        id: result.record.location.id,
        name: result.record.location.name,
        position: result.record.location.position,
        tier: result.tier,
      })),
    [outcome],
  );
  // The gym whose card is open. If the search moves on without it (back to
  // your location, another place, a filter that rules it out), its card
  // stays, weighed the same way, rather than emptying out from under you.
  const selected = useMemo(
    () =>
      outcome.results.find((result) => result.record.location.id === selectedId) ??
      resultFor(listFilters, data.records, selectedId ?? undefined, asOf, data.ratings) ??
      null,
    [outcome, selectedId, listFilters, data.records, asOf, data.ratings],
  );
  const showingDemo = outcome.results.some((result) => result.record.location.isDemoData);
  const city = cityAt(filters.centre);
  // Somewhere GymGO doesn't carry a city for: the gyms there came from the map.
  const outsideCities = cityNear(filters.centre) === null;

  // --- Moving around --------------------------------------------------------

  const recentPlaces = useRecentPlaces();
  const rememberPlace = recentPlaces.remember;

  // In a browser, a search left focus on the page itself (Enter lets go of
  // the search box, a tapped suggestion goes away): a screen reader said
  // nothing and Tab began again from the top. Once focus has gone, it goes
  // to the list's heading ("Near Fitzroy") when the search took you
  // somewhere, so you hear where you are and Tab carries on into the gyms,
  // and back to the search box when it found nowhere, so the words can be
  // put right. Not if focus is somewhere already. Phones move a screen
  // reader on their own.
  const resultsHeading = useRef<ViewInstance>(null);
  const focusWhenLost = useCallback((target: () => unknown, wait = 20) => {
    if (Platform.OS !== 'web' || typeof requestAnimationFrame === 'undefined') return;
    let frames = 0;
    const settle = () => {
      const lost = document.activeElement === document.body || document.activeElement === null;
      const node = target() as HTMLElement | null;
      if (lost && node?.isConnected) return node.focus({ preventScroll: true });
      if (frames++ < wait) requestAnimationFrame(settle);
    };
    requestAnimationFrame(settle);
  }, []);
  const focusResults = useCallback(() => focusWhenLost(() => resultsHeading.current), [focusWhenLost]);

  const pickPlace = useCallback(
    (place: AppPlace) => {
      Keyboard.dismiss();
      setQuery('');
      setFilters((current) => moveTo(current, atPlace(place)));
      rememberPlace(atPlace(place));
      setNotice(null);
      map.current?.flyTo(place.position, 0.045);
      mainSheet.current?.snapToIndex(1);
      focusResults();
    },
    [rememberPlace, focusResults],
  );

  /** A place searched before: back there, and to the top of the list. */
  const pickRecentPlace = useCallback(
    (place: RecentPlace) => {
      haptic.select();
      Keyboard.dismiss();
      setQuery('');
      setFilters((current) => moveTo(current, place));
      rememberPlace(place);
      setNotice(null);
      map.current?.flyTo(place.centre, 0.06);
      mainSheet.current?.snapToIndex(1);
      focusResults();
    },
    [rememberPlace, focusResults],
  );

  /** One of a country's biggest cities GymGO has no gyms built in for: its gyms are read from the map there. */
  const pickWorldCity = useCallback(
    (city: WorldCity) => {
      Keyboard.dismiss();
      setQuery('');
      setFilters((current) => moveTo(current, atWorldCity(city)));
      rememberPlace(atWorldCity(city));
      setNotice(null);
      map.current?.flyTo(city.centre, 0.1);
      mainSheet.current?.snapToIndex(1);
      focusResults();
    },
    [rememberPlace, focusResults],
  );

  /** A suburb or town with gyms, from your country's gyms kept on the device. */
  const pickTown = useCallback(
    (town: PackTown) => {
      Keyboard.dismiss();
      setQuery('');
      const where = { centre: town.position, placeName: town.name, timezone: town.timezone, countryCode: town.country };
      setFilters((current) => moveTo(current, where));
      rememberPlace(where);
      setNotice(null);
      map.current?.flyTo(town.position, 0.06);
      mainSheet.current?.snapToIndex(1);
      focusResults();
    },
    [rememberPlace, focusResults],
  );

  // openGym is defined below; the search reaches it through this ref.
  const openGymRef = useRef<(id: string) => void>(() => undefined);
  const mayExploreRef = useRef(mayExplore);
  mayExploreRef.current = mayExplore;
  const homeRef = useRef(prefs.country);
  // The search as it is now, for an answer that comes back late: if the
  // search moved meanwhile (you picked a place, found yourself), the answer
  // is left, rather than taking you back to where you asked from.
  const latestFilters = useRef(filters);
  latestFilters.current = filters;
  homeRef.current = prefs.country;

  /**
   * Anywhere in the world: ask the server's place finder and go there. The
   * map's gyms there wait for Search this area, like anywhere else.
   */
  const findPlace = useCallback(async (text: string, orGym?: string) => {
    const from = latestFilters.current.centre;
    // The limited version has no server to find places with: only what's built in, which the suggestions have looked
    // through already. From two letters, the line under the box says nothing built in is called that (ResultsContent).
    if (LIMITED) {
      if (orGym) return openGymRef.current(orGym);
      haptic.warn();
      if (text.length < 2) setNotice(`Nothing built in is called “${text}”. Finding places anywhere comes with the full version of GymGO.`);
      return;
    }
    try {
      // Your own country's match first: "10001" is Manhattan to an American, not Cáceres.
      const places = (await api.places(text)).places;
      if (latestFilters.current.centre !== from) return;
      const home = homeRef.current;
      const ranked = [...places.filter((place) => place.countryCode === home), ...places.filter((place) => place.countryCode !== home)];
      const found = placeForEnter(text, ranked, orGym !== undefined);
      if (!found && orGym) return openGymRef.current(orGym);
      if (!found) {
        haptic.warn();
        setNotice(`Couldn’t find a place called “${text}”. Try ${placeWords(home)}.`);
        focusWhenLost(() => searchInput.current);
        return;
      }
      // Only what you asked for: anything typed since stays.
      setQuery((now) => (now === text ? '' : now));
      // Another country, without Pro: the list says what Pro adds.
      if (!mayExploreRef.current(found.countryCode)) haptic.warn();
      const where = { centre: { lat: found.lat, lng: found.lng }, placeName: found.name, timezone: found.timezone, countryCode: found.countryCode };
      setFilters((current) => moveTo(current, where));
      rememberPlace(where);
      setNotice(null);
      // A town gets about 11 km of map, a suburb about 5.
      map.current?.flyTo({ lat: found.lat, lng: found.lng }, found.kind === 'city' ? 0.1 : 0.045);
      mainSheet.current?.snapToIndex(1);
      focusResults();
    } catch (error) {
      if (latestFilters.current.centre !== from) return;
      if (orGym) return openGymRef.current(orGym);
      haptic.warn();
      // A guest on the website, which lets one in: the server's place finder answers only to an account. Where to get
      // one, and what works without it, rather than its bare "Sign in first."
      setNotice(needsSignIn(error) ? 'Finding places anywhere needs an account: sign in on Profile. Without one, search the cities built in.' : problemText(error, EMPTY.outOfArea));
      focusWhenLost(() => searchInput.current);
    }
  }, [rememberPlace, focusResults, focusWhenLost]);

  /** A suggestion tapped (or the top one, on Enter): go there, or open the gym. */
  const pickSuggestion = useCallback(
    (hit: Suggestion) => {
      haptic.select();
      if (hit.kind === 'place') return pickPlace(hit.place);
      if (hit.kind === 'world') return pickWorldCity(hit.city);
      if (hit.kind === 'town') return pickTown(hit.town);
      Keyboard.dismiss();
      openGymRef.current(hit.record.location.id);
    },
    [pickPlace, pickWorldCity, pickTown],
  );

  /** Look the words up as a place anywhere in the world (the place finder), falling back to a gym by that name. */
  const lookUp = useCallback(() => {
    const text = query.trim();
    if (!text) return;
    Keyboard.dismiss();
    void findPlace(text, suggestGyms(text, searchable, filters.centre, 1)[0]?.location.id);
  }, [query, searchable, filters.centre, findPlace]);

  // Enter goes where the list's top row goes, so what you see first is what you get.
  const submitSearch = useCallback(() => {
    // Enter straight after a letter: what's suggested for what's in the box now, not for a moment ago.
    const now =
      suggestFor === query
        ? suggestions
        : query.trim()
          ? suggest(query, { centre: filters.centre, home: prefs.country ?? filters.countryCode, records: searchable, towns })
          : [];
    const top = suggestionForEnter(now);
    if (top) return pickSuggestion(top);
    lookUp();
  }, [suggestFor, query, suggestions, filters.centre, filters.countryCode, prefs.country, searchable, towns, pickSuggestion, lookUp]);

  // Your precise position, used for this search on this device only.
  // While it's finding you the button spins, and another tap waits for this one.
  const [locating, setLocating] = useState(false);
  const locatingRef = useRef(false);
  const locate = useCallback(async () => {
    if (locatingRef.current) return;
    locatingRef.current = true;
    setLocating(true);
    try {
      const result = await findMe(true);
      setNotice(locatedNotice(result, prefs.country));
      if (result.kind === 'here' || result.kind === 'area') {
        haptic.success();
        map.current?.flyTo(result.fix.position, result.kind === 'area' ? 0.06 : 0.03);
        return;
      }
      haptic.warn();
      if (result.kind === 'nearest') map.current?.flyTo(result.city.centre, 0.06);
    } finally {
      locatingRef.current = false;
      setLocating(false);
    }
  }, [findMe, prefs.country]);

  // --- Search this area -------------------------------------------------------

  // Offered once the map has moved well away from what the list shows, as
  // in Apple Maps. Never in demo mode (it finds real gyms), nor on the
  // limited website, whose gyms are all built in: the map is read by a server.
  const areaOffered = useCallback(
    (box: BoundingBox | null) => {
      if (!box || prefs.demo || LIMITED) return false;
      if (filters.bbox) return boxDrift(filters.bbox, box) > 0.35;
      const height = box.north - box.south;
      const width = box.east - box.west;
      const shift = Math.max(
        Math.abs((box.north + box.south) / 2 - filters.centre.lat) / height,
        Math.abs((box.east + box.west) / 2 - filters.centre.lng) / width,
      );
      // Moved more than half a screen, or zoomed well out past the search radius.
      return shift > 0.6 || height > ((filters.radiusKm * 2) / 111) * 2.5;
    },
    [prefs.demo, filters.bbox, filters.centre, filters.radiusKm],
  );
  const [offerArea, setOfferArea] = useState(false);
  // The search moved (or demo mode changed): asked again of where the map already is.
  useEffect(() => setOfferArea(areaOffered(viewBox.current)), [areaOffered]);
  const areaChecker = useRef(areaOffered);
  areaChecker.current = areaOffered;
  /** The map came to rest: note where, and draw again only if that changes whether the button is offered. */
  const onRegionChange = useCallback((box: BoundingBox) => {
    viewBox.current = box;
    setOfferArea(areaChecker.current(box));
  }, []);

  /**
   * Search the area on screen for gyms: only ever when Search this area is
   * tapped, even where your country's gyms are kept on this device, so the
   * list never changes just because the map moved.
   */
  const searchBox = useCallback(
    async (box: BoundingBox) => {
      // Once per tap: a second tap before the screen redraws doesn't ask again.
      if (areaAsking.current) return;
      // Free covers the country you chose; until there is one, choose it first.
      if (!prefs.country) {
        router.push('/country');
        return;
      }
      haptic.tap();
      areaAsking.current = true;
      setAreaBusy(true);
      const from = latestFilters.current.centre;
      try {
        const answer = await data.searchArea(box, prefs.country, account.token);
        if (latestFilters.current.centre !== from) return;
        // What's loaded already, plus what's new (a gym found before counts once).
        const fresh = new Set(answer.gyms.map((record) => record.location.id));
        const inBox = [...answer.gyms, ...data.records.filter((record) => !fresh.has(record.location.id) && isWithinBox(record.location.position, box))];
        // The area's own clock and country (the server's word, else a gym's, else as before).
        const first = inBox[0]?.location;
        const area = answer.where ?? (first ? { timezone: first.timezone, countryCode: first.address.countryCode } : filters);
        setFilters((current) => inArea(current, box, nameForArea(inBox, box), { timezone: area.timezone, countryCode: area.countryCode }));
        // A gym's card opened while it searched goes away (rather than staying up, empty).
        if (wide) setPanel(null);
        else placeSheet.current?.dismiss();
        setSelectedId(null);
        if (inBox.length === 0) {
          haptic.warn();
          setNotice('No gyms mapped in this area on OpenStreetMap yet.');
        } else {
          haptic.success();
          setNotice(
            answer.truncated
              ? `Showing the ${answer.gyms.length} gyms nearest the centre. Zoom in to see more.`
              : answer.gyms.length > 0
                ? `Found ${answer.gyms.length} gym${answer.gyms.length === 1 ? '' : 's'} on OpenStreetMap. Details aren’t confirmed, so call before you go.`
                : 'No more gyms found in this area.',
          );
        }
        if (!wide && sheetIndex.current === 0) mainSheet.current?.snapToIndex(1);
      } catch (error) {
        if (latestFilters.current.centre !== from) return;
        haptic.warn();
        if (error instanceof ApiError && error.code === 'pro_required' && typeof error.detail.countryCode === 'string') {
          // Another country, without Pro: the list says what Pro adds, and the way back.
          const countryCode = error.detail.countryCode;
          setFilters((current) => inArea(current, box, THIS_AREA, { timezone: current.timezone, countryCode }));
          setNotice(null);
        } else {
          // A guest on the website: the map search answers only to an account (as Finding places anywhere does).
          setNotice(needsSignIn(error) ? 'Searching the map needs an account: sign in on Profile. Without one, search the cities built in.' : problemText(error, 'Couldn’t search this area. Try again.'));
        }
      } finally {
        areaAsking.current = false;
        setAreaBusy(false);
      }
    },
    [data, filters, setFilters, wide, prefs.country, account.token],
  );

  // Where the search has no gyms yet (a town with none built in, or where
  // you are), the button shows without moving the map: nothing is read
  // there until it's tapped. Moved away, it reads the area on screen.
  const lookupWaiting = lookup !== null && lookup.state !== 'done' && locked === null;
  const lookupBusy = lookup?.state === 'searching';
  // Search this area (or Try again) stays, turning, while it reads, then goes: in a browser focus
  // went with it. Once the reading is done, focus goes to the list's heading, as after a search.
  const areaPressed = useRef(false);
  const searchThisArea = useCallback(() => {
    areaPressed.current = true;
    if (offerArea && viewBox.current) void searchBox(viewBox.current);
    else searchHere();
  }, [offerArea, searchBox, searchHere]);
  const searchHereFromList = useCallback(() => {
    areaPressed.current = true;
    searchHere();
  }, [searchHere]);
  const searching = areaBusy || lookupBusy;
  const wasSearching = useRef(false);
  useEffect(() => {
    if (wasSearching.current && !searching && areaPressed.current) {
      areaPressed.current = false;
      // A few hundred milliseconds: the button fades as it goes.
      focusWhenLost(() => resultsHeading.current, 60);
    }
    wasSearching.current = searching;
  }, [searching, focusWhenLost]);

  // The accent, a step darker where the map behind the clear glass would take it under 4.5:1 (water, a dark map).
  const areaInk = inkOnMapGlass(color.brand, mapStyleFor(themeChoice.mapStyle, billing.isPro || !billing.planKnown));
  const areaButton = (offerArea || searching || lookupWaiting) && !selectedId && (
    <Animated.View entering={DROP_IN} exiting={FADE_OUT}>
      {/* The shadow outside the glass: an older iPhone's glass clips its own. */}
      <Animated.View style={[styles.areaShadow, areaPress.style]}>
        <Glass style={styles.areaButton} interactive>
          <Pressable
            onPressIn={areaPress.onPressIn}
            onPressOut={areaPress.onPressOut}
            onPress={searchThisArea}
            disabled={searching}
            accessibilityRole="button"
            accessibilityLabel="Search this area"
            aria-busy={searching}
            style={styles.areaHit}
          >
            {searching ? <ActivityIndicator size="small" color={areaInk} /> : <Icon name="search" size={15} color={areaInk} />}
            <Txt variant="subhead" color={areaInk} style={face('semibold')}>
              {searching ? 'Searching the map…' : 'Search this area'}
            </Txt>
          </Pressable>
        </Glass>
      </Animated.View>
    </Animated.View>
  );

  /** Back to your own country's opening place, from one Free doesn't cover. */
  const goHome = useCallback(() => {
    const opening = prefs.country ? openingPlace(prefs.country) : null;
    if (!opening) return;
    haptic.tap();
    setFilters((current) => moveTo(current, opening));
    map.current?.flyTo(opening.centre, 0.06);
  }, [prefs.country, setFilters]);

  // --- Selecting a gym ------------------------------------------------------

  const openGym = useCallback(
    (id: string) => {
      // A gym kept on this device but not loaded yet (found by name) joins the loaded ones.
      const loadedRecord = data.records.find((item) => item.location.id === id);
      const record = loadedRecord ?? data.packGym(id);
      if (!record) return;
      if (!loadedRecord) void data.ensureGyms([id]);
      haptic.tap();
      Keyboard.dismiss();
      // Opened from the search box: the suggestions have done their job.
      setQuery('');
      // A saved gym can be outside the current search; bring the search to it.
      if (!outcome.results.some((item) => item.record.location.id === id)) {
        setFilters((current) =>
          moveTo(current, {
            centre: record.location.position,
            // A map gym can have no suburb: "this area" then, never "Near ".
            placeName: record.location.address.suburb || THIS_AREA,
            timezone: record.location.timezone,
            countryCode: record.location.address.countryCode,
          }),
        );
      }
      setSelectedId(id);
      setCardScrolled(false);
      addRecent(id);
      if (wide) {
        setPanel('place');
      } else {
        placeSheet.current?.present();
        // Where the list was, to come back to: its resting height if it was still on its way back (−1).
        if (restoreIndex.current === null) restoreIndex.current = sheetIndex.current >= 0 ? sheetIndex.current : 1;
        // The card takes the results' place, as in Maps: the list steps
        // aside rather than showing through the card's glass.
        mainSheet.current?.close();
      }
      map.current?.flyTo(record.location.position, 0.02);
    },
    [data.records, outcome, wide, addRecent, setFilters],
  );
  openGymRef.current = openGym;
  // The same function for the life of the screen, for the list's rows: openGym changes with every search, and redrew them all.
  const selectGym = useCallback((id: string) => openGymRef.current(id), []);

  // A window made wider or narrower across WIDE with a gym picked: its card
  // moves to the new layout (the side panel, or the sheet) rather than
  // vanishing with the gym still picked, its pin lit and Search this area gone.
  const wasWide = useRef(wide);
  useEffect(() => {
    if (wasWide.current === wide) return;
    wasWide.current = wide;
    if (!selectedId) return;
    if (wide) {
      setPanel('place');
      restoreIndex.current = null;
    } else {
      setPanel(null);
      // The sheet exists once this layout has drawn.
      requestAnimationFrame(() => {
        placeSheet.current?.present();
        if (restoreIndex.current === null) restoreIndex.current = 1;
        mainSheet.current?.close();
      });
    }
  }, [wide, selectedId]);

  // On a phone, a gym's card fills the bottom of the screen, and GymPal's corner button sat on its Share
  // button: tucked away while a card is open, back when it closes (only here: another tab shows it). The
  // Filters sheet too, where it sat over the sheet's right-hand chips.
  useEffect(() => {
    tuckGymPal('/explore', !wide && (selectedId !== null || filtersOpen));
  }, [wide, selectedId, filtersOpen]);
  useEffect(() => () => tuckGymPal('/explore', false), []);

  const panelWas = useRef(panel);
  useEffect(() => {
    const was = panelWas.current;
    panelWas.current = panel;
    if (!wide || Platform.OS !== 'web' || typeof document === 'undefined') return;
    const box = sidePanel.current as unknown as (FocusTarget & { contains?: (node: unknown) => boolean }) | null;
    if (panel === null) {
      if (was === null) return;
      focusBack(panelOpener.current);
      panelOpener.current = null;
      return;
    }
    // What opened it (a row, a pin, the search box, Filters), unless the change came from inside the panel
    // (Filters' Done going back to the card): that's where focus returns when the panel closes.
    const active = document.activeElement;
    if (active && active !== document.body && !box?.contains?.(active)) panelOpener.current = active as unknown as FocusTarget;
    box?.focus?.({ preventScroll: true });
  }, [wide, panel, selectedId]);

  const closePlace = useCallback(() => {
    if (wide) {
      setPanel(null);
      setSelectedId(null);
    } else {
      placeSheet.current?.dismiss();
    }
  }, [wide]);

  // --- Filters and account ----------------------------------------------------

  // The quick chips' changes (lib/query.ts), the same ones the chips show at once (ResultsContent).
  const toggleEquipment = useCallback((id: string) => setFilters((current) => withEquipmentToggled(current, id)), []);
  const toggleBudget = useCallback(() => setFilters(withBudgetToggled), []);
  const toggleHours = useCallback((need: HoursNeed) => setFilters((current) => withHoursToggled(current, need)), []);

  const relax = useCallback(
    (index: number) => {
      const relaxation = outcome.relaxations[index];
      if (!relaxation) return;
      haptic.success();
      setFilters((current) => applyRelaxation(current, relaxation.patch));
      // The suggestions go once there are gyms to show: focus goes to the list's heading, not the page.
      focusResults();
    },
    [outcome, focusResults],
  );

  const openFilters = useCallback(() => {
    Keyboard.dismiss();
    if (wide) setPanel('filters');
    else {
      filterSheet.current?.present();
      filtersShown.current = true;
      setFiltersOpen(true);
    }
  }, [wide]);

  // In a browser, Escape closes what's on top: Filters, then a gym's card
  // (and on Android, the back gesture: below). Only while this tab is
  // showing, and not under Google's full-screen page (which closes itself).
  const escape = useRef<() => boolean>(() => false);
  escape.current = () => {
    if (googleFor) return false;
    if (wide) {
      if (panel === 'filters') setPanel(selectedId ? 'place' : null);
      else if (panel === 'place') closePlace();
      else return false;
    } else if (filtersShown.current) filterSheet.current?.dismiss();
    else if (selectedId) closePlace();
    else return false;
    return true;
  };
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'web') return;
      const onKey = (event: KeyboardEvent) => {
        // Not an Escape meant for a dialog over this tab (GymPal, the sort and time choices): one Escape
        // closed GymPal and Filters, or the gym's card, under it together. Those don't mark their Escape as
        // handled, so it's where the key was pressed that tells (lib/inDialog.ts).
        if (event.key === 'Escape' && !event.defaultPrevented && !inDialog(event.target) && escape.current()) event.preventDefault();
        // "/" jumps to the search box, as on most sites, unless you're already typing somewhere.
        const target = event.target as HTMLElement | null;
        const typing = target !== null && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
        if (event.key === '/' && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) {
          event.preventDefault();
          mainSheet.current?.snapToIndex(2);
          focusQuietly(searchInput.current);
        }
      };
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }, []),
  );
  // Android's back gesture closes the same, in the same order, before it
  // leaves Explore: it went straight to Home, the card left open out of
  // sight. Then the list, if it's pulled all the way up, comes down to
  // halfway, as in Google Maps.
  const back = useRef<() => boolean>(() => false);
  back.current = () => {
    if (escape.current()) return true;
    if (wide || sheetIndex.current !== 2) return false;
    mainSheet.current?.snapToIndex(1);
    return true;
  };
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return;
      const listener = BackHandler.addEventListener('hardwareBackPress', () => back.current());
      return () => listener.remove();
    }, []),
  );

  // iPhone: Apple's action sheet, in your accent and saying which order is on. Elsewhere GymGO's own, like it (ChoiceSheet).
  const [sortOpen, setSortOpen] = useState(false);
  // Top rated only once there are ratings to sort by: the limited version has no reviews, and a guest on the website
  // isn't sent them, so it ordered the list by nothing.
  const sorts = useMemo(() => (data.ratingsRead ? SORTS : SORTS.filter((item) => item.key !== 'rating')), [data.ratingsRead]);
  const chooseSort = useCallback(() => {
    const labels = sorts.map((item) => item.label);
    if (Platform.OS === 'ios') {
      const now = SORTS.find((item) => item.key === latestFilters.current.sort);
      ActionSheetIOS.showActionSheetWithOptions(
        { title: 'Sort gyms by', message: now ? `Now: ${now.label}` : undefined, options: [...labels, 'Cancel'], cancelButtonIndex: labels.length, tintColor: color.brand },
        (index) => {
          const chosen = sorts[index];
          if (chosen) setFilters((current) => ({ ...current, sort: chosen.key }));
        },
      );
      return;
    }
    Keyboard.dismiss();
    setSortOpen(true);
  }, [setFilters, sorts]);

  // Your account lives in the Profile tab.
  const openAccount = useCallback(() => {
    Keyboard.dismiss();
    router.navigate('/profile');
  }, [router]);

  // --- Requests from the other tabs ------------------------------------------

  // A change to the search asked for with it (Home's shortcuts and places): made as Explore opens, before it shows.
  const applySearch = useCallback(
    (request: ExploreRequest) => {
      if (!request.filters || request.nonce === searched.nonce) return;
      searched.nonce = request.nonce;
      setFilters(request.filters);
    },
    [setFilters],
  );

  const handleRequest = useCallback((request: ExploreRequest) => {
    if (request.nonce === handled.nonce) return;
    handled.nonce = request.nonce;
    // To the new search's centre: its change may not have been drawn yet (each change sets its fields, so making it
    // again here is the same search).
    if (request.recentre) map.current?.flyTo((request.filters ? request.filters(latestFilters.current) : latestFilters.current).centre, 0.045);
    if (request.notice) setNotice(request.notice);
    if (request.gymId) openGym(request.gymId);
    if (request.locate) void locate();
    if (request.focusSearch) {
      if (!wide) {
        // It stayed halfway when the ask came while it was still rising,
        // with the results under where a phone's keyboard comes up.
        // (Already open all the way, there's no change to wait for.)
        wantFull.current = sheetIndex.current !== 2;
        mainSheet.current?.snapToIndex(2);
      }
      setTimeout(() => {
        focusQuietly(searchInput.current);
        // Home's tap held an iPhone's keyboard up on a stand-in until now (lib/keyboardHold.ts).
        releaseKeyboard();
      }, 350);
    }
  }, [openGym, locate, wide]);
  const requests = <ExploreRequests onSearch={applySearch} onRequest={handleRequest} />;

  // --- Shared content ---------------------------------------------------------

  const dataNote = showingDemo
    ? 'The Sydney gyms are demo data for testing.'
    : city.mapOnly || filters.bbox || outsideCities
      ? `Gyms from OpenStreetMap, mapped by volunteers. Prices, guest hours and equipment are unknown until a gym publishes them, so call first. ${MELBOURNE_ATTRIBUTION}.`
      : `Real gyms. ${TAP} a fact to see where we read it; anything a gym doesn’t publish is unknown. ${MELBOURNE_ATTRIBUTION}.`;

  // Kept the same between redraws, like every other prop of the results panel: it's memoised, so
  // picking a gym (which redraws this screen) leaves its hundreds of parts alone.
  const focusSearch = useCallback(() => mainSheet.current?.snapToIndex(2), []);
  const seeWorldwide = useCallback(() => openPro('worldwide'), [openPro]);

  const results = (inSheet: boolean) => (
    <ResultsContent
      outcome={outcome}
      filters={filters}
      query={query}
      onQueryChange={setQuery}
      onSearchFocus={focusSearch}
      suggestions={suggestions}
      suggestedFor={suggestFor}
      onPickSuggestion={pickSuggestion}
      recentPlaces={recentPlaces.places}
      onPickRecentPlace={pickRecentPlace}
      onClearRecentPlaces={recentPlaces.clear}
      onLookUp={lookUp}
      onSubmitSearch={submitSearch}
      onToggleEquipment={toggleEquipment}
      onToggleHours={toggleHours}
      onToggleBudget={toggleBudget}
      onOpenFilters={openFilters}
      onSelect={selectGym}
      onApplyRelaxation={relax}
      notice={notice}
      inSheet={inSheet}
      me={account.face}
      onOpenAccount={openAccount}
      dataNote={dataNote}
      searchRef={searchInput}
      headingRef={resultsHeading}
      onSort={chooseSort}
      covers={data.covers}
      memberPrices={data.memberPrices}
      locked={locked}
      onSeePro={seeWorldwide}
      onGoHome={goHome}
      lookup={lookup}
      onSearchHere={LIMITED ? undefined : searchHereFromList}
      home={prefs.country}
    />
  );

  // The pop-up's full-screen button: the gym's own page, with a button there back to the map.
  const expandPlace = () => {
    if (selected) router.push({ pathname: '/gym/[id]', params: { id: selected.record.location.id, from: 'map' } });
  };

  const placeCard = useCallback(
    (inSheet: boolean) =>
    selected && (
      <GymPhotos key={selected.record.location.id} gymId={selected.record.location.id} isDemo={selected.record.location.isDemoData} website={selected.record.location.website} account={account} onSignIn={openAccount}>
      <PlaceCard
        staged
        // On a phone, the sheet opens a little over halfway: Go and Call first, then the photos.
        actionsFirst={inSheet}
        result={selected}
        visitMinute={filters.visitMinuteOfDay}
        visitDate={filters.visitDate}
        saved={account.saved.includes(selected.record.location.id)}
        onToggleSave={() => account.toggleSave(selected.record.location.id)}
        onOpenGoogle={() => setGoogleFor(selected.record.location.id)}
        onOpenWorkout={() => router.push({ pathname: '/workout/[id]', params: { id: selected.record.location.id } })}
        asOf={asOf}
        reviewsKnown={data.ratingsRead}
        photos={LIMITED ? null : <PhotoHero width={inSheet ? width - SHEET_SIDE * 2 : PANEL_WIDTH} />}
        place={LIMITED ? null : <PhotoRow width={inSheet ? width - SHEET_SIDE * 2 : PANEL_WIDTH} />}
        memberKit={LIMITED ? null : (
          <MemberKit
            gymId={selected.record.location.id}
            isDemo={selected.record.location.isDemoData}
            account={account}
            inSheet={inSheet}
            onSignIn={openAccount}
          />
        )}
        statusWarning={LIMITED ? null : <StatusWarning gymId={selected.record.location.id} isDemo={selected.record.location.isDemoData} token={account.state === 'signed_in' ? account.token : null} />}
        memberStatus={LIMITED ? null : <MemberStatus gymId={selected.record.location.id} isDemo={selected.record.location.isDemoData} account={account} onSignIn={openAccount} />}
        memberAccess={LIMITED ? null : (
          <MemberAccess gymId={selected.record.location.id} isDemo={selected.record.location.isDemoData} account={account} onSignIn={openAccount} />
        )}
        memberPrices={LIMITED ? null : (
          <MemberPrices
            gymId={selected.record.location.id}
            isDemo={selected.record.location.isDemoData}
            country={selected.record.location.address.countryCode}
            account={account}
            inSheet={inSheet}
            onSignIn={openAccount}
          />
        )}
        reviews={LIMITED ? <FullVersionNote what="Reviews" /> : <ReviewsSection gymId={selected.record.location.id} record={selected.record} account={account} inSheet={inSheet} onSignIn={openAccount} />}
        notes={LIMITED ? null : selected.record.location.isDemoData ? null : <GymNotes gymId={selected.record.location.id} isPro={billing.isPro} inSheet={inSheet} onPro={() => openPro('notes')} />}
        collect={selected.record.location.isDemoData ? null : <CollectCard record={selected.record} onOpenCollection={() => router.push('/collection')} />}
      />
      </GymPhotos>
    ),
    [account, asOf, billing.isPro, data.ratingsRead, filters.visitDate, filters.visitMinuteOfDay, openAccount, openPro, router, selected, width],
  );
  // The same card while nothing it shows changes: the sheet hands it on through a portal, and each redraw of this
  // screen as the card opened drew the whole card again (four times, opening one gym).
  const sheetCard = useMemo(() => placeCard(true), [placeCard]);
  const panelCard = useMemo(() => placeCard(false), [placeCard]);

  const googleRecord = googleFor ? data.records.find((record) => record.location.id === googleFor) : undefined;
  const googleModal = (
    <>
      <GoogleModal record={googleRecord} onClose={() => setGoogleFor(null)} />
      {sortOpen && (
        <ChoiceSheet
          title="Sort gyms by"
          options={sorts}
          selected={filters.sort}
          onPick={(sort) => setFilters((current) => ({ ...current, sort }))}
          onClose={() => setSortOpen(false)}
          // On a wide screen, a menu growing out of the sort chip.
          grow
        />
      )}
    </>
  );

  const pillPlace = filters.placeName === THIS_AREA ? 'This area' : filters.placeName === YOUR_LOCATION ? 'Near you' : filters.placeName;
  // The limited version's gyms are its own, built in, with no server to be away from (its banner says what it
  // carries): shown as normal, not as an offline copy with a red dot, which read as the site being down. Likewise
  // a guest's on the full website, which the server, answering only to an account, didn't send them.
  const builtInNormal = (LIMITED && data.status === 'offline') || data.status === 'guest';
  // Anything but GymGO's own gyms as normal: demo, offline, map data or a Pro place.
  const pillNotable = Boolean(locked || showingDemo || filters.bbox || outsideCities || (data.status !== 'live' && !builtInNormal));
  const statusPill = (
    <Glass style={styles.pill}>
      {/* GymGO's own gyms, as normal, are just the place you searched, as the list says ("live" read like live crowds); a dot marks anything else. */}
      {pillNotable && (
        <View style={[styles.pillDot, { backgroundColor: locked ? color.brand : showingDemo ? color.maybe : data.status === 'live' ? color.good : color.no }]} />
      )}
      <Txt variant="footnote" style={styles.pillText}>
        {locked
          ? `${pillPlace} · with GymGO Pro`
          : showingDemo
          ? 'Sydney · demo gyms'
          : filters.bbox || outsideCities
            ? `${pillPlace} · map data`
            : data.status === 'live' || builtInNormal
            ? pillPlace || city.name
            : data.status === 'offline'
              ? `${city.name} · offline copy`
              : city.name}
      </Txt>
    </Glass>
  );

  const controls = (
    <View style={styles.controlColumn}>
      <ControlCapsule
        buttons={[
          {
            icon: 'fit',
            accessibilityLabel: 'Show every gym in the list',
            onPress: () => map.current?.fitTo(pins.map((pin) => pin.position)),
          },
          { icon: 'locate', accessibilityLabel: locating ? 'Finding you' : 'Show gyms near me', onPress: () => void locate(), busy: locating },
          // An iPhone's is Apple's own map, kept flat (GymMap.tsx).
          ...(Platform.OS === 'ios' ? [] : [{ text: tilted ? '2D' : '3D', pressed: tilted, accessibilityLabel: '3D map, with buildings', onPress: () => setTilted((on) => !on) }]),
        ]}
      />
      {/* The weather where you're searching, under the buttons. Not on the limited version: it comes through GymGO's
          server, which that hasn't, and Home leaves it out there too (lib/homeWidgets.ts). */}
      {prefsReady && !LIMITED && <WeatherBadge />}
    </View>
  );

  const selfCheckBanner = !selfCheck.ok && (
    // Under the status pill and the Search this area row (38 tall, 44 down), not over it.
    <Animated.View style={[styles.selfCheck, { top: insets.top + space[2] + 44 + 38 + space[2] }, start > 0 && { left: start + space[4] }, asideLeft]}>
      <Icon name="maybe" size={16} color={color.maybeInk} />
      <Txt variant="footnote" color={color.maybeInk} style={styles.flex}>
        {`This device’s time zone data may be wrong, so guest hours could be off by an hour. (${selfCheck.detail})`}
      </Txt>
    </Animated.View>
  );

  // --- Desktop ----------------------------------------------------------------

  if (wide) {
    // Filters only when asked for, and a card only while there's a gym to show.
    const shown = panel === 'filters' || (panel === 'place' && selected) ? panel : null;
    // The card beside the results when there's room for both and a fair map; otherwise in their
    // place (closing it shows them again, scrolled where they were).
    const besideResults = width >= start + PANEL_GAP * 3 + PANEL_WIDTH * 2 + MIN_MAP;
    const covered = shown !== null && !besideResults;
    // The sidebar (folded to its capsule here) hovers over the map's left edge: the panels start past it, and end
    // where it does (the same gap from the window's foot), rather than a tab bar's clearance up.
    const panelsWidth = start + PANEL_GAP + PANEL_WIDTH + (shown && besideResults ? PANEL_GAP + PANEL_WIDTH : 0);
    const foot = PANEL_GAP + (start > 0 ? insets.bottom : clearance);
    // The map opens where the search is, so it waits for your country.
    const desktopMap = prefsReady ? (
      <GymMap
        ref={map}
        pins={pins}
        selectedId={selectedId}
        initialCentre={filters.centre}
        topInset={PANEL_GAP}
        bottomInset={foot}
        // Opened, the sidebar's extra room too: the map eases its centre across as the panels slide.
        leftInset={panelsWidth + (unfolded ? FOLD_SHIFT : 0)}
        showsUserLocation={here !== null}
        userLocation={here?.position ?? null}
        onSelect={openGym}
        onRegionChange={onRegionChange}
        tilted={tilted}
        mapStyle={mapStyleFor(themeChoice.mapStyle, billing.isPro || !billing.planKnown)}
        onMapPress={() => {
          if (panel === 'place') closePlace();
        }}
      />
    ) : (
      <View style={styles.mapWaiting} />
    );
    return (
      <View style={styles.root}>
        {requests}
        {MAP_FIRST && desktopMap}

        {/* The panels move across as the sidebar unfolds. */}
        <DesktopPanel left={start + PANEL_GAP} bottom={foot} hidden={covered} slide={aside}>
          {/* The panel's own heading names the place; the pill comes only to say something more. */}
          {pillNotable && <View style={styles.panelTop}>{statusPill}</View>}
          {/* It scrolls itself, under its search and quick filters. */}
          {results(false)}
        </DesktopPanel>

        {shown && (
          <DesktopPanel left={start + PANEL_GAP + (besideResults ? PANEL_GAP + PANEL_WIDTH : 0)} bottom={foot} slide={aside} arrives>
            {/* Focusable from code only (never a Tab stop of its own), and no ring round the whole panel. */}
            <View ref={sidePanel} tabIndex={-1} style={styles.panelFocus} {...({ dataSet: { quietFocus: '' } } as object)}>
            {shown === 'place' && selected ? (
              <ScrollView
                stickyHeaderIndices={[0]}
                onScroll={(event) => {
                  const past = event.nativeEvent.contentOffset.y > 4;
                  if (past !== cardScrolled) setCardScrolled(past);
                }}
                scrollEventThrottle={32}
              >
                <PlaceHeader result={selected} onClose={closePlace} onExpand={expandPlace} scrolled={cardScrolled} topPadding={space[4]} />
                {panelCard}
              </ScrollView>
            ) : (
              <ScrollView keyboardShouldPersistTaps="handled">
                <View style={styles.panelClose}>
                  <CloseButton onPress={() => setPanel(selectedId ? 'place' : null)} />
                </View>
                <FiltersContent
                  filters={filters}
                  onChange={setFilters}
                  counts={outcome.counts}
                  onDone={() => setPanel(selectedId ? 'place' : null)}
                />
              </ScrollView>
            )}
            </View>
          </DesktopPanel>
        )}

        <View style={[CHILD_TOUCH, styles.desktopControls, { top: PANEL_GAP }]}>
          {controls}
        </View>
        <View style={[CHILD_TOUCH, styles.areaRow, { top: PANEL_GAP, left: panelsWidth + PANEL_GAP, right: PANEL_GAP + 64 }]}>
          {/* Centred in the map beside the panels, so half as far as they move. */}
          <Animated.View style={asideHalf}>{areaButton}</Animated.View>
        </View>
        {selfCheckBanner}
        {googleModal}
        {!MAP_FIRST && desktopMap}
      </View>
    );
  }

  // --- Phone ------------------------------------------------------------------

  return (
    <>
      {requests}
      <PhoneShell
        insets={insets}
        clearance={clearance}
        setSheetTop={setSheetTop}
        sheetIndex={sheetIndex}
        restoreIndex={restoreIndex}
        wantFull={wantFull}
        mainSheet={mainSheet}
        placeSheet={placeSheet}
        filterSheet={filterSheet}
        map={
          // The map opens where the search is, so it waits for your country.
          prefsReady ? (
            <GymMap
              ref={map}
              pins={pins}
              selectedId={selectedId}
              initialCentre={filters.centre}
              topInset={insets.top}
              // Keep the map's idea of "centre" above the sheet, not behind it.
              bottomInset={Math.min(sheetTop, height * 0.5)}
              creditInset={sheetTop}
              showsUserLocation={here !== null}
              userLocation={here?.position ?? null}
              onSelect={openGym}
              onRegionChange={onRegionChange}
              tilted={tilted}
              mapStyle={mapStyleFor(themeChoice.mapStyle, billing.isPro || !billing.planKnown)}
              onMapPress={() => {
                Keyboard.dismiss();
                if (selectedId) closePlace();
              }}
            />
          ) : (
            <View style={styles.mapWaiting} />
          )
        }
        topBar={
          <>
            <View style={[CHILD_TOUCH, styles.areaRow, { top: insets.top + space[2] + 44, left: space[4], right: space[4] }]}>
              {areaButton}
            </View>
            <View style={[CHILD_TOUCH, styles.topBar, { top: insets.top + space[2] }]}>
              {statusPill}
              {controls}
            </View>
          </>
        }
        banner={selfCheckBanner}
        results={results(true)}
        place={
          selected && (
            <SheetScrollView
              stickyHeaderIndices={[0]}
              contentContainerStyle={{ paddingBottom: insets.bottom + space[6] }}
              onScroll={(event) => {
                const past = event.nativeEvent.contentOffset.y > 4;
                if (past !== cardScrolled) setCardScrolled(past);
              }}
            >
              <PlaceHeader result={selected} onClose={closePlace} onExpand={expandPlace} scrolled={cardScrolled} />
              {sheetCard}
            </SheetScrollView>
          )
        }
        onPlaceDismiss={() => {
          setSelectedId(null);
          setCardScrolled(false);
        }}
        filters={
          <FiltersContent
            filters={filters}
            onChange={setFilters}
            counts={outcome.counts}
            onDone={() => filterSheet.current?.dismiss()}
          />
        }
        onFiltersDismiss={() => {
          filtersShown.current = false;
          setFiltersOpen(false);
        }}
        google={googleModal}
      />
    </>
  );
}

/** A floating glass panel down the left of a wide window. */
function DesktopPanel({
  left,
  bottom,
  hidden = false,
  arrives = false,
  slide,
  children,
}: {
  left: number;
  bottom: number;
  /** Moving across with the sidebar as it unfolds. */
  slide?: ComponentProps<typeof Animated.View>['style'];
  /** Under a card that's taken its place: kept, scrolled where it was, but not seen, reached or read out. */
  hidden?: boolean;
  /** Comes and goes (a gym's card, Filters): it fades in and out rather than blinking. */
  arrives?: boolean;
  children: ReactNode;
}) {
  // Fading out under a card that takes its place, and back up when the card goes, rather than blinking.
  const shown = useSharedValue(hidden ? 0 : 1);
  const [gone, setGone] = useState(hidden);
  useEffect(() => {
    shown.value = withTiming(hidden ? 0 : 1, hidden ? LEAVE : ARRIVE);
    if (!hidden) {
      setGone(false);
      return;
    }
    const timer = setTimeout(() => setGone(true), 200);
    return () => clearTimeout(timer);
  }, [hidden, shown]);
  const fade = useAnimatedStyle(() => ({ opacity: shown.value }));
  // Two layers: the outer moves with the sidebar, the inner fades in and out (a browser's fade-in
  // would take over the outer's movement while it runs).
  return (
    <Animated.View
      style={[styles.panelPlace, { left, bottom, width: PANEL_WIDTH }, slide, gone && styles.panelHidden]}
      aria-hidden={hidden || undefined}
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
    >
      <Animated.View entering={arrives ? FADE_IN : undefined} exiting={arrives ? FADE_OUT : undefined} style={[StyleSheet.absoluteFill, styles.panel, !arrives && fade]}>
        {/* With the panel's corners, so its bright edge and its bend follow them (square, the corners cut both off). */}
        <Glass kind="sheet" style={[StyleSheet.absoluteFill, styles.panelGlass]} />
        {children}
      </Animated.View>
    </Animated.View>
  );
}

/** The phone layout: the results sheet, and the sheets that stack on it. */
function PhoneShell(props: {
  insets: { top: number; bottom: number };
  /** Room for the tab bar (and the home indicator) under the sheets. */
  clearance: number;
  setSheetTop: (value: number) => void;
  sheetIndex: React.MutableRefObject<number>;
  restoreIndex: React.MutableRefObject<number | null>;
  wantFull: React.MutableRefObject<boolean>;
  mainSheet: React.RefObject<BottomSheet | null>;
  placeSheet: React.RefObject<BottomSheetModal | null>;
  filterSheet: React.RefObject<BottomSheetModal | null>;
  map: ReactNode;
  topBar: ReactNode;
  banner: ReactNode;
  results: ReactNode;
  place: ReactNode;
  onPlaceDismiss: () => void;
  filters: ReactNode;
  onFiltersDismiss: () => void;
  google: ReactNode;
}) {
  const { insets } = props;
  const window = useWindowDimensions();
  // If the phone lays this tab out reaching below the screen, the sheets
  // (which sit on its bottom edge) are lifted by as much, so none of a sheet
  // or its last rows ends up out of sight.
  const { measureRef, onLayout: measure, overhang } = useOverhang();
  const clearance = props.clearance + overhang;
  // In a browser, Tab through the results opens the sheet all the way, and Tab goes on round to the map's
  // own controls (the map, Show every gym, near me, the weather), which were then under the sheet: focus
  // that couldn't be seen (WCAG 2.4.11). Focus anywhere on this tab outside the sheets brings the sheet down
  // to the middle, so what has focus is in view.
  const sheetLayer = useRef<ViewInstance>(null);
  const { sheetIndex: shownIndex, mainSheet: sheetToLower } = props;
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const onIn = (event: FocusEvent) => {
      const target = event.target as HTMLElement | null;
      const layer = sheetLayer.current as unknown as HTMLElement | null;
      if (!target?.closest?.('[data-explore-shell]') || !layer || layer.contains(target)) return;
      if (shownIndex.current >= 2) sheetToLower.current?.snapToIndex(1);
    };
    document.addEventListener('focusin', onIn);
    return () => document.removeEventListener('focusin', onIn);
  }, [shownIndex, sheetToLower]);
  // The height the sheets live in: the screen, less the tab bar and a gap.
  const [height, setHeight] = useState(window.height - clearance - SHEET_GAP);
  const bottomInset = 0;
  // Halfway, in points, never at or below the peek (in a short window 48%
  // came out under it, and the sheet's snap points out of order).
  const middle = Math.max(PEEK + 40, Math.round(height * 0.48));
  // The tallest a sheet may be: up to just under the status bar.
  const tallest = Math.max(middle + 40, height - bottomInset - insets.top - space[2]);
  // iOS sheet feel: critically damped, so a snap (or a fling) lands crisply,
  // without a wobble and without the long slow tail of an overdamped spring.
  const spring = useBottomSheetSpringConfigs({ damping: 40, stiffness: 380, mass: 1, overshootClamping: true });
  const snapPoints = useMemo(() => [PEEK, middle, tallest], [middle, tallest]);
  const placeSnaps = useMemo(() => ['56%', tallest], [tallest]);
  const tallSnaps = useMemo(() => [tallest], [tallest]);
  // Fully open, a sheet reaches the top of the map: the pill and buttons
  // there step aside rather than showing through its glass.
  const [mainFull, setMainFull] = useState(false);
  const [placeFull, setPlaceFull] = useState(false);
  const topHidden = mainFull || placeFull;
  const topOpacity = useSharedValue(1);
  useEffect(() => {
    topOpacity.value = withTiming(topHidden ? 0 : 1, topHidden ? LEAVE : ARRIVE);
  }, [topHidden, topOpacity]);
  const topFade = useAnimatedStyle(() => ({ opacity: topOpacity.value }));
  // How far up the screen each sheet reaches. The map keeps its centre, and
  // its credit, above whichever is higher: the gym you picked stays in view
  // over its card, not behind it.
  const [mainTop, setMainTop] = useState(PEEK);
  const [placeTop, setPlaceTop] = useState(0);
  const { setSheetTop } = props;
  useEffect(() => setSheetTop(Math.max(mainTop, placeTop)), [mainTop, placeTop, setSheetTop]);
  const topOf = (position: number) => Math.max(0, height + clearance + SHEET_GAP - position);
  // The same, for a detent the results sheet is about to return to.
  const detentTop = (index: number) => {
    const point = snapPoints[index] ?? PEEK;
    return (typeof point === 'number' ? point : (parseFloat(point) / 100) * height) + clearance + SHEET_GAP;
  };
  // On a phone, a drag in a sheet's list opens the sheet all the way first:
  // once, going by the detent each sheet is at or on its way to, so the
  // scrolls that follow while it opens don't start it again.
  const mainGoing = useRef(1);
  const placeGoing = useRef(-1);
  const { mainSheet, placeSheet } = props;
  const openMain = useCallback(() => {
    if (mainGoing.current >= snapPoints.length - 1) return;
    mainGoing.current = snapPoints.length - 1;
    mainSheet.current?.snapToIndex(snapPoints.length - 1);
  }, [mainSheet, snapPoints.length]);
  const openPlace = useCallback(() => {
    if (placeGoing.current < 0 || placeGoing.current >= placeSnaps.length - 1) return;
    placeGoing.current = placeSnaps.length - 1;
    placeSheet.current?.snapToIndex(placeSnaps.length - 1);
  }, [placeSheet, placeSnaps.length]);

  const backdrop = useCallback(
    (backdropProps: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...backdropProps} appearsOnIndex={0} disappearsOnIndex={-1} opacity={0.18} />
    ),
    [],
  );

  return (
    <View ref={measureRef} onLayout={measure} style={styles.root} {...({ dataSet: { exploreShell: '' } } as object)}>
      {MAP_FIRST && props.map}
      {/* Pass-through as a prop: an animated view's styles reach the browser inline, where 'box-none' isn't understood and the layer would swallow every tap and drag on the map. */}
      {/* (React Native Web warns that the prop is deprecated; it's still the only form that works here.) */}
      <Animated.View style={[StyleSheet.absoluteFill, topFade]} pointerEvents={topHidden ? 'none' : 'box-none'}>
        {props.topBar}
      </Animated.View>
      {props.banner}

      {/* The sheets live in a layer that stops above the tab bar, so none of
          a sheet ever sits behind it (as in Find My). Its own sheet host
          also keeps a gym's card on this tab when you switch away. */}
      <View
        ref={sheetLayer}
        style={[CHILD_TOUCH, styles.sheetLayer, { bottom: clearance + SHEET_GAP }]}
        onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
      >
        <BottomSheetModalProvider>

      {/* Not one "adjustable" control called Bottom Sheet (the library's default), which hides what's
          inside from VoiceOver and reads as a broken slider in a browser: the search box, the filters
          and the gyms are each reached as themselves. The same on the two sheets below. */}
      <BottomSheet
        ref={props.mainSheet}
        accessible={false}
        accessibilityRole={null}
        accessibilityLabel={null}
        index={1}
        snapPoints={snapPoints}
        enableDynamicSizing={false}
        animationConfigs={spring}
        backgroundComponent={FloatingGlassBackground}
        style={styles.floatingSheet}
        detached
        bottomInset={bottomInset}
        handleComponent={WebSheetHandle}
        handleIndicatorStyle={styles.handle}
        enableContentPanningGesture={!SCROLL_ONLY}
        handleStyle={SCROLL_ONLY ? styles.grabArea : undefined}
        keyboardBehavior="extend"
        keyboardBlurBehavior="restore"
        android_keyboardInputMode="adjustResize"
        onAnimate={(from, to, _fromPosition, toPosition) => {
          mainGoing.current = to;
          // A click as it moves between heights; not as it first appears (from
          // -1), which on the web can happen more than once while it lays out.
          if (from >= 0 && from !== to && to >= 0) haptic.select();
          // Moving the map with the sheet, not after it. Stepping aside for a
          // card waits for the card's own reach, so the map moves once.
          if (to >= 0) setMainTop(topOf(toPosition));
        }}
        onChange={(index, position) => {
          props.sheetIndex.current = index;
          mainGoing.current = index;
          // Asked to open fully while it was still finding its first height: now it can.
          if (props.wantFull.current && index >= 0) {
            props.wantFull.current = false;
            if (index !== snapPoints.length - 1) props.mainSheet.current?.snapToIndex(snapPoints.length - 1);
          }
          setMainTop(index < 0 ? 0 : topOf(position));
          setMainFull(index === snapPoints.length - 1);
        }}
      >
        <SheetOpener.Provider value={SCROLL_ONLY ? openMain : null}>
          <SheetClip>
            <SheetScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: space[4] }}>
              {props.results}
            </SheetScrollView>
          </SheetClip>
        </SheetOpener.Provider>
      </BottomSheet>

      <BottomSheetModal
        ref={props.placeSheet}
        accessible={false}
        accessibilityRole={null}
        accessibilityLabel={null}
        snapPoints={placeSnaps}
        animationConfigs={spring}
        enableDynamicSizing={false}
        backgroundComponent={FloatingGlassBackground}
        style={styles.floatingSheet}
        detached
        bottomInset={bottomInset}
        handleComponent={WebSheetHandle}
        handleIndicatorStyle={styles.handle}
        enableContentPanningGesture={!SCROLL_ONLY}
        handleStyle={SCROLL_ONLY ? styles.grabArea : undefined}
        keyboardBehavior="extend"
        onAnimate={(from, to, _fromPosition, toPosition) => {
          placeGoing.current = to;
          if (to >= 0) setPlaceTop(topOf(toPosition));
        }}
        onChange={(index, position) => {
          placeGoing.current = index;
          setPlaceFull(index === placeSnaps.length - 1);
          setPlaceTop(index < 0 ? 0 : topOf(position));
        }}
        onDismiss={() => {
          placeGoing.current = -1;
          setPlaceFull(false);
          setPlaceTop(0);
          props.onPlaceDismiss();
          if (props.restoreIndex.current !== null) {
            setMainTop(detentTop(props.restoreIndex.current));
            props.mainSheet.current?.snapToIndex(props.restoreIndex.current);
          }
          props.restoreIndex.current = null;
        }}
      >
        {props.place ? (
          <SheetOpener.Provider value={SCROLL_ONLY ? openPlace : null}>
            <SheetClip takesFocus>{props.place}</SheetClip>
          </SheetOpener.Provider>
        ) : null}
      </BottomSheetModal>

      <BottomSheetModal
        ref={props.filterSheet}
        accessible={false}
        accessibilityRole={null}
        accessibilityLabel={null}
        snapPoints={tallSnaps}
        animationConfigs={spring}
        enableDynamicSizing={false}
        backgroundComponent={FloatingSolidBackground}
        style={styles.floatingSheet}
        detached
        bottomInset={bottomInset}
        handleComponent={WebSheetHandle}
        handleIndicatorStyle={styles.handle}
        enableContentPanningGesture={!SCROLL_ONLY}
        handleStyle={SCROLL_ONLY ? styles.grabArea : undefined}
        backdropComponent={backdrop}
        onDismiss={props.onFiltersDismiss}
      >
        <SheetClip takesFocus holdsFocus="Filters">
          <SheetScrollView contentContainerStyle={{ paddingBottom: space[4] }}>{props.filters}</SheetScrollView>
        </SheetClip>
      </BottomSheetModal>
        </BottomSheetModalProvider>
      </View>
      {props.google}
      {!MAP_FIRST && props.map}
    </View>
  );
}

/**
 * On a phone (the app, or a browser on one), a sheet's list only scrolls,
 * and the sheet moves by its top edge (see SHEET_SCROLL_ONLY). So that a
 * half-open sheet doesn't leave the rows a strip to scroll in, a drag in
 * the list opens its sheet all the way first (SheetScrollView).
 */
const SCROLL_ONLY = SHEET_SCROLL_ONLY;

/**
 * In a browser the map comes last on the page and is drawn underneath
 * (styles.root makes the layer, the map sits below it), so Tab and a screen
 * reader reach the search and the gyms first, and the map's credit links
 * after them rather than as the first three stops. Phones keep the map
 * first: their own screen readers go by position, and the native map's
 * layering is left as it is.
 */
const MAP_FIRST = Platform.OS !== 'web';

/**
 * A sheet's grab handle in a browser. The library's own says it is an
 * "adjustable" control, which a browser calls a slider, with no value and
 * no way to move it from the keyboard: nothing a screen reader can use, and
 * a tab stop that does nothing. So there it's the mark it looks like, and
 * the sheet's contents are reached and scrolled as themselves. Phones keep
 * the library's handle.
 */
const WebSheetHandle =
  Platform.OS === 'web'
    ? (props: BottomSheetHandleProps) => <BottomSheetHandle {...props} accessible={false} accessibilityRole={null} accessibilityLabel={null} accessibilityHint={null} />
    : undefined;

const styles = themed(() => StyleSheet.create({
  mapWaiting: { ...StyleSheet.absoluteFill, backgroundColor: color.groupedBackground, ...(MAP_FIRST ? null : { zIndex: -1 }) },
  // On the web, its own layer (zIndex), so the map can sit at the bottom of it although it comes last (MAP_FIRST).
  root: { flex: 1, backgroundColor: color.groupedBackground, ...(MAP_FIRST ? null : { zIndex: 0 }) },
  sheetLayer: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
  floatingSheet: { marginHorizontal: SHEET_SIDE },
  flex: { flex: 1 },

  topBar: {
    position: 'absolute',
    left: space[4],
    right: space[4],
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 32,
    paddingHorizontal: space[3],
    borderRadius: 16,
    alignSelf: 'flex-start',
  },
  pillDot: { width: 7, height: 7, borderRadius: 3.5 },
  pillText: face('medium'),

  panelPlace: { position: 'absolute', top: PANEL_GAP },
  panelGlass: { borderRadius: radius.xl + 4 },
  panel: {
    borderRadius: radius.xl + 4,
    borderCurve: 'continuous',
    overflow: 'hidden',
    ...shadow.float,
  },
  // Out of sight once faded, and in a browser out of the Tab order too (visibility), while keeping where it was scrolled.
  panelHidden: { opacity: 0, pointerEvents: 'none', ...(Platform.OS === 'web' ? ({ visibility: 'hidden' } as object) : null) },
  panelTop: { paddingHorizontal: space[4], paddingTop: space[4], paddingBottom: space[2] },
  // Fills the panel, as the scroll view did on its own.
  panelFocus: { flex: 1 },
  panelClose: { alignItems: 'flex-end', paddingHorizontal: space[4], paddingTop: space[4] },
  desktopControls: { position: 'absolute', right: PANEL_GAP },
  controlColumn: { alignItems: 'flex-end', gap: space[2] },

  areaRow: { position: 'absolute', alignItems: 'center' },
  areaShadow: { borderRadius: 19, ...shadow.float },
  areaButton: { height: 38, borderRadius: 19 },
  areaHit: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: space[4] },

  selfCheck: {
    position: 'absolute',
    left: space[4],
    right: space[4],
    flexDirection: 'row',
    gap: space[2],
    padding: space[3],
    borderRadius: 14,
    backgroundColor: color.warnBackground,
  },

  handle: { backgroundColor: color.handle, width: 36, height: 5 },
  // Room to catch the sheet by its top edge, the one place a phone drags it from.
  grabArea: { paddingTop: 12, paddingBottom: 14 },
}));
