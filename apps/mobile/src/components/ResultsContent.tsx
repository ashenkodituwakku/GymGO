/**
 * What lives in the main sheet: search, quick filters, and the results.
 *
 * Mirrors Apple Maps, where the search field sits at the top of the sheet
 * rather than over the map, so the map is never covered by more than it needs.
 */

import { memo, startTransition, useCallback, useEffect, useMemo, useOptimistic, useRef, useState } from 'react';
import { BottomSheetTextInput } from '@gorhom/bottom-sheet';
import { Platform, ScrollView, StyleSheet, TextInput, View, useWindowDimensions, type TextInputInstance, type ViewInstance } from 'react-native';
import Animated from 'react-native-reanimated';
import { FADE_IN, FADE_OUT, GLIDE, LIST_MOTION, Pressable } from './motion';
import { HOURS_LABELS, explainNoMatches, type GymLocation, type HoursNeed, type SearchOutcome } from '@gymgo/domain';
import { countryInSentence, countryName } from '@/lib/country';
import { gymDistanceLabel, localBudget, moneyLabel, placeContext, tracksPrices } from '@/lib/places';
import { MATCH, matchedParts, suggestionKey, title, type Suggestion } from '@/lib/suggest';
import type { RecentPlace } from '@/lib/recentPlaces';
import { EMPTY, PLACEHOLDER_SHORT, mapPrompt, TIER, lookupLine, searchPrompt, summaryLine, timeLabel, visitWhen } from '@/lib/copy';
import type { Lookup } from '@/lib/app-state';
import { QUICK_BUDGET, SORTS, activeFilterCount, nearLabel, visitIsLater, withBudgetToggled, withEquipmentToggled, withHoursToggled, type Filters } from '@/lib/query';
import { FIELD_FRAME, NO_WEB_OUTLINE, color, concentric, face, radius, shadow, space, themed } from '@/lib/theme';
import { haptic } from '@/lib/haptics';
import { MarkImage, useGymMark } from './BrandLogo';
import { GymRow } from './GymRow';
import { GymRowsSkeleton } from './Skeleton';
import { edgeFade } from './edgeFade';
import { rubberBand } from './rubberBand';
import { Icon } from './Icon';
import { ClearDisc, FieldLift } from './SearchField';
import { dissolveText, shimmer, useBlurSwap } from './craft';
import { Chip, PrimaryButton, TIER_COLOUR, Txt, LiveLine, useAnnouncer } from './ui';
import { AdSlot } from './AdSlot';
import { Avatar } from './Avatar';
import type { Account } from '@/lib/api';
import { LIMITED } from '@/lib/limited';
import { firstInList, searchList, useSearchListKeys } from '@/lib/searchListKeys';
import { useGlassLevel } from './Glass';
import { useGlassRedraw } from './Redrawn';
import { FOCUS_FROM_CODE } from '@/lib/focusNext';

/** How many result rows animate as the list changes: about a screenful. */
const ANIMATED_ROWS = 12;
/** Rows (and their group) glide and fade out only where that's cheap (motion.tsx's LIST_MOTION). */
const ROW_MOTION = LIST_MOTION;

/** A critically-damped spring: rows glide to their new place, no bounce. */
// Rows gliding when the list re-sorts: the app's one GLIDE (components/motion.tsx).

/**
 * Memoised: Explore redraws itself for every gym picked, every map move and
 * every card that opens, and the panel (its search, chips and list, some 470
 * parts) was drawn again each time with nothing in it changed, on the very
 * frame a picked gym's card opened and the map set off: a stutter. Explore
 * keeps every prop the same between redraws (useCallback, useMemo).
 */
export const ResultsContent = memo(function ResultsContent({
  outcome,
  filters,
  query,
  onQueryChange,
  onSearchFocus,
  suggestions,
  suggestedFor,
  onPickSuggestion,
  recentPlaces = [],
  onPickRecentPlace,
  onClearRecentPlaces,
  onLookUp,
  onSubmitSearch,
  onToggleEquipment,
  onToggleHours,
  onToggleBudget,
  onOpenFilters,
  onSelect,
  onApplyRelaxation,
  notice,
  inSheet,
  me,
  onOpenAccount,
  dataNote,
  covers,
  memberPrices,
  searchRef,
  headingRef,
  onSort,
  locked = null,
  home = null,
  onSeePro,
  onGoHome,
  lookup = null,
  onSearchHere,
}: {
  outcome: SearchOutcome;
  filters: Filters;
  query: string;
  onQueryChange: (text: string) => void;
  onSearchFocus: () => void;
  /** What the search box suggests for what's typed, best first (lib/suggest.ts). */
  suggestions: readonly Suggestion[];
  /** What the suggestions are for: what's typed, a moment behind it as they're worked out (explore.tsx). */
  suggestedFor?: string;
  onPickSuggestion: (hit: Suggestion) => void;
  /** Places searched before, offered while the search box is empty and in use. */
  recentPlaces?: readonly RecentPlace[];
  onPickRecentPlace?: (place: RecentPlace) => void;
  onClearRecentPlaces?: () => void;
  /** Look what's typed up as a place anywhere in the world. */
  onLookUp: () => void;
  onSubmitSearch: () => void;
  onToggleEquipment: (id: string) => void;
  /** Open late, or 24 hours: on, off, or switched from one to the other. */
  onToggleHours: (need: HoursNeed) => void;
  onToggleBudget: () => void;
  onOpenFilters: () => void;
  onSelect: (id: string) => void;
  onApplyRelaxation: (index: number) => void;
  notice: string | null;
  /** In a bottom sheet (phone) or a plain panel (desktop). */
  inSheet: boolean;
  /** The signed-in person (their picture or initial), or null when signed out. */
  /** Who's signed in, to show (their name and picture as last seen while the server is away). */
  me: Pick<Account, 'displayName' | 'avatarUrl'> | null;
  onOpenAccount: () => void;
  /** The line at the foot of the list about where the data comes from. */
  dataNote: string;
  /** Each gym's newest member photo, by gym ID. */
  covers: Record<string, string>;
  /** What members typically paid, by gym. */
  memberPrices: Record<string, { typicalMinor: number }>;
  /** So other tabs can put the cursor in the search box. */
  searchRef?: React.RefObject<TextInputInstance | null>;
  /** The list's heading, for a search to move focus to once it has taken you somewhere (web). */
  headingRef?: React.RefObject<ViewInstance | null>;
  /** Choose how the list is ordered. */
  onSort: () => void;
  /** Searching a country GymGO Free doesn't cover: this one, and yours. */
  locked?: { country: string; home: string } | null;
  /** The country you chose, for the search box's wording. */
  home?: string | null;
  onSeePro?: () => void;
  onGoHome?: () => void;
  /** A place GymGO carries no city for: waiting for Search this area, being read, or read. */
  lookup?: Lookup | null;
  /** Search this area: read the map there (again, after a failure). */
  onSearchHere?: () => void;
}) {
  // Memoised, it no longer redraws with Explore, so it follows Liquid Glass's level itself.
  useGlassRedraw();
  const glassNow = useGlassLevel();
  // The sheet-aware input throws in a browser; see TextField in ui.tsx.
  const SearchInput = inSheet && Platform.OS !== 'web' ? BottomSheetTextInput : TextInput;
  // "Suburb, city or gym" doesn't fit beside the filters and your picture on a 320-point phone.
  const narrow = useWindowDimensions().width < 360;
  const typed = query.trim();
  // The suggestions and the look-up row under them go together, for the same words (a moment behind the box).
  const suggestedTyped = (suggestedFor ?? query).trim();
  // Somewhere not on GymGO's lists: offered as a last row, to look it up anywhere in the world.
  // Not on the limited version: the place finder is GymGO's server's. There, nothing found says so instead.
  const offerLookUp =
    !LIMITED && (suggestedTyped.length >= 3 ? !suggestions.some((hit) => hit.match === MATCH.exact) : suggestedTyped.length >= 2 && suggestions.length === 0);
  const noneBuiltIn = LIMITED && suggestedTyped.length >= 2 && suggestions.length === 0;
  const filterCount = activeFilterCount(filters);
  const total = outcome.results.length;
  const [focused, setFocused] = useState(false);
  useSearchListKeys('explore', searchRef);
  // In a browser, suggestions appear under the box as you type, which a screen reader didn't mention: once
  // typing pauses, it hears how many there are and what Enter does (it goes where the top row goes).
  const { say, region: suggestionsSaid } = useAnnouncer();
  const suggestionCount = suggestions.length;
  useEffect(() => {
    if (Platform.OS !== 'web' || !focused || !typed) return;
    const timer = setTimeout(() => {
      if (suggestionCount > 0) say(`${suggestionCount} suggestion${suggestionCount === 1 ? '' : 's'} below. Enter picks the first; the down arrow goes through them.`);
      else if (offerLookUp) say('No suggestions. Enter looks it up anywhere.');
      else if (noneBuiltIn) say('Nothing built in by that name.');
    }, 700);
    return () => clearTimeout(timer);
  }, [typed, suggestionCount, offerLookUp, noneBuiltIn, focused, say]);
  // In the search box (any device): the recent places show while it's empty. A beat after
  // leaving it, so a tap on one of them lands before they go.
  const [searching, setSearching] = useState(false);
  const showRecent = searching && !typed && recentPlaces.length > 0 && onPickRecentPlace !== undefined;
  // With the keyboard, Tab goes from the box to Filters and your account, then into the recent places:
  // they stay while focus is anywhere in the search row or the list, and go once it's left both. (They
  // went a beat after the box itself let go, before Tab could reach them.)
  const searchRow = useRef<ViewInstance>(null);
  const recentBox = useRef<ViewInstance>(null);
  const leaveSoon = () =>
    setTimeout(() => {
      const active = typeof document !== 'undefined' ? document.activeElement : null;
      const inside = Platform.OS === 'web' && [searchRow.current, recentBox.current].some((box) => (box as unknown as HTMLElement | null)?.contains?.(active) === true);
      if (!inside) setSearching(false);
    }, 250);
  // In the wide panel: the results scrolled under the search, so a line marks where they're cut.
  const [scrolled, setScrolled] = useState(false);

  const search = (
    <View ref={searchRow} style={styles.searchRow}>
      <View {...FIELD_FRAME} style={styles.search}>
        <FieldLift on={focused} round={radius.pill} />
        <Icon name="search" size={16} color={focused ? color.label : color.labelSecondary} />
        <SearchInput
          ref={searchRef as never}
          value={query}
          onChangeText={onQueryChange}
          onFocus={() => {
            setFocused(true);
            setSearching(true);
            onSearchFocus();
          }}
          onBlur={() => {
            setFocused(false);
            leaveSoon();
          }}
          onSubmitEditing={onSubmitSearch}
          // Down from the box into the places and suggestions under it (web; lib/searchListKeys.ts). Escape clears what's
          // typed, as in every other search field (components/SearchField.tsx).
          onKeyPress={
            Platform.OS === 'web'
              ? (event) => {
                  const key = event.nativeEvent.key;
                  if (key === 'ArrowDown') firstInList('explore');
                  else if (key === 'Escape' && query) {
                    dissolveText(searchRef?.current);
                    onQueryChange('');
                  }
                }
              : undefined
          }
          placeholder={narrow ? PLACEHOLDER_SHORT : mapPrompt(home)}
          placeholderTextColor={color.labelSecondaryOnFill}
          returnKeyType="search"
          autoCorrect={false}
          style={styles.input}
          accessibilityLabel={searchPrompt(home)}
        />
        {/* As every other search field has (components/SearchField.tsx): typed words go in one tap, and you stay in the box. */}
        {query.length > 0 && (
          <ClearDisc
            onPress={() => {
              // The words dissolve away as the box empties, in a browser.
              dissolveText(searchRef?.current);
              onQueryChange('');
              (searchRef?.current as unknown as { focus?: () => void } | null)?.focus?.();
            }}
          />
        )}
      </View>
      <Pressable
        onPress={() => {
          haptic.tap();
          onOpenFilters();
        }}
        onBlur={leaveSoon}
        accessibilityRole="button"
        accessibilityLabel={filterCount ? `Filters, ${filterCount} on` : 'Filters'}
        // 40 points to see, 48 to hit: bigger targets are quicker to reach.
        hitSlop={4}
        style={({ pressed }) => [styles.filterButton, pressed && { opacity: 0.7 }]}
      >
        <Icon name="filters" size={17} color={color.brandOnTint} />
        {filterCount > 0 && (
          <View style={styles.badge}>
            <Txt variant="caption" color={color.onBrand} style={styles.badgeText}>
              {filterCount}
            </Txt>
          </View>
        )}
      </Pressable>
      <Pressable
        onPress={() => {
          haptic.tap();
          onOpenAccount();
        }}
        onBlur={leaveSoon}
        accessibilityRole="button"
        accessibilityLabel={me ? 'Your account' : LIMITED ? 'Your profile' : 'Sign in'}
        hitSlop={4}
        style={({ pressed }) => [styles.avatar, me ? styles.avatarSignedIn : null, pressed && { opacity: 0.7 }]}
      >
        {me ? (
          <Avatar account={me} size={40} variant="headline" />
        ) : (
          <Icon name="account" size={22} color={color.brandOnTint} />
        )}
      </Pressable>
      {suggestionsSaid}
    </View>
  );

  const recent = showRecent && (
      <Animated.View ref={recentBox} entering={FADE_IN} exiting={FADE_OUT} style={styles.suggestions} {...searchList('explore')}>
        <View style={styles.recentHead}>
          <Txt accessibilityRole="header" level={2} variant="section" color={color.labelSecondary} style={styles.flexOne}>
            Recent
          </Txt>
          <Pressable
            onPress={() => {
              haptic.tap();
              onClearRecentPlaces?.();
              // The list goes with the button: back to the search box, where you were.
              if (Platform.OS === 'web') requestAnimationFrame(() => (searchRef?.current as unknown as { focus?: () => void } | null)?.focus?.());
            }}
            onBlur={leaveSoon}
            accessibilityRole="button"
            accessibilityLabel="Clear recent places"
            hitSlop={8}
          >
            <Txt variant="footnote" color={color.brand} style={face('semibold')}>
              Clear
            </Txt>
          </Pressable>
        </View>
        {recentPlaces.map((place) => (
          <Pressable
            key={`${place.countryCode}:${place.placeName}`}
            onPress={() => onPickRecentPlace?.(place)}
            style={({ pressed }) => [styles.suggestion, pressed && { backgroundColor: color.fill }]}
            onBlur={leaveSoon}
            accessibilityRole="button"
            accessibilityLabel={`${place.placeName}, searched before`}
          >
            <View style={[styles.suggestionGlyph, styles.lookGlyph]}>
              <Icon name="history" size={16} color={color.labelSecondary} />
            </View>
            <View style={styles.suggestionText}>
              <Txt variant="body" numberOfLines={2}>
                {place.placeName}
              </Txt>
              <Txt variant="footnote" color={color.labelSecondary} numberOfLines={2}>
                {countryName(place.countryCode)}
              </Txt>
            </View>
          </Pressable>
        ))}
      </Animated.View>
    );

  // The suggestions follow what's typed a moment behind it (explore.tsx), so a letter redraws the box at once and these
  // only when they change: memoised, with the look-up kept the same between letters (it reads what's typed when used).
  const lookUpNow = useRef(onLookUp);
  lookUpNow.current = onLookUp;
  const lookUp = useCallback(() => lookUpNow.current(), []);
  const suggestionList = (suggestions.length > 0 || offerLookUp || noneBuiltIn) && (
    <SuggestionList
      suggestions={suggestions}
      offerLookUp={offerLookUp}
      noneBuiltIn={noneBuiltIn}
      typed={suggestedTyped}
      home={home}
      onPick={onPickSuggestion}
      onLookUp={lookUp}
    />
  );

  // Quick filters, in a row that scrolls sideways.
  // Nothing typed changes the chips: kept as they are while you type, so each letter doesn't draw all of them again.
  // A chip lights under your finger at once (useOptimistic), and the change itself follows as a transition React can
  // pause: the filters are the whole app's, so changing them redraws most of it (about 480 parts on Explore), which held
  // the chip back by up to a quarter of a second with the CPU slowed. The changes are lib/query.ts's, as Explore's.
  const [chipFilters, showChips] = useOptimistic(filters, (current: Filters, change: (from: Filters) => Filters) => change(current));
  const quick = useCallback(
    (change: (from: Filters) => Filters, commit: () => void) =>
      startTransition(() => {
        showChips(change);
        commit();
      }),
    [showChips],
  );
  const chips = useMemo(
    () => (
      <ScrollView
        {...rubberBand(edgeFade())}
        horizontal
        style={styles.chipsRow}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
        keyboardShouldPersistTaps="handled"
      >
        <Chip
          icon="sort"
          label={SORTS.find((item) => item.key === filters.sort)?.label ?? 'Best match'}
          selected={filters.sort !== 'best_match'}
          onPress={onSort}
          action
          accessibilityLabel={`Sorted by ${SORTS.find((item) => item.key === filters.sort)?.label ?? 'best match'}. Change`}
        />
        <Chip
          icon="clock"
          label={timeLabel(filters.visitMinuteOfDay)}
          selected={false}
          onPress={onOpenFilters}
          action
          accessibilityLabel={`Visiting ${visitWhen(filters.visitMinuteOfDay, visitIsLater(filters))}. Change time`}
        />
        {/* The budget that's on, set from anywhere (Home's tile, Filters); tapping it clears it. */}
        {tracksPrices(filters.countryCode) && (
          <Chip
            label={`Under ${moneyLabel(chipFilters.budgetMinor ?? localBudget(QUICK_BUDGET, filters.countryCode), filters.countryCode)}`}
            selected={chipFilters.budgetMinor !== null}
            onPress={() => quick(withBudgetToggled, onToggleBudget)}
          />
        )}
        <Chip label={HOURS_LABELS.late} selected={chipFilters.hours === 'late'} onPress={() => quick((from) => withHoursToggled(from, 'late'), () => onToggleHours('late'))} />
        <Chip
          label={HOURS_LABELS.allDay}
          selected={chipFilters.hours === 'allDay'}
          onPress={() => quick((from) => withHoursToggled(from, 'allDay'), () => onToggleHours('allDay'))}
        />
        <Chip
          label="Squat rack"
          selected={chipFilters.equipment.includes('squat_rack')}
          onPress={() => quick((from) => withEquipmentToggled(from, 'squat_rack'), () => onToggleEquipment('squat_rack'))}
        />
        <Chip
          label="Dumbbells"
          selected={chipFilters.equipment.includes('dumbbells')}
          onPress={() => quick((from) => withEquipmentToggled(from, 'dumbbells'), () => onToggleEquipment('dumbbells'))}
        />
        <Chip
          label="Cables"
          selected={chipFilters.equipment.includes('cable_station')}
          onPress={() => quick((from) => withEquipmentToggled(from, 'cable_station'), () => onToggleEquipment('cable_station'))}
        />
        <Chip
          label="Platform"
          selected={chipFilters.equipment.includes('lifting_platform')}
          onPress={() => quick((from) => withEquipmentToggled(from, 'lifting_platform'), () => onToggleEquipment('lifting_platform'))}
        />
      </ScrollView>
    ),
    // The glass level too: a change of it alone draws the panel again in place (useGlassRedraw), not afresh.
    [filters, chipFilters, quick, onSort, onOpenFilters, onToggleBudget, onToggleHours, onToggleEquipment, glassNow],
  );

  const body = (
    <>
      {/* Summary -------------------------------------------------------- */}
      <View style={styles.summary}>
        <View ref={headingRef} {...FOCUS_FROM_CODE}>
          <Txt variant="title2" accessibilityRole="header" level={1}>
            {nearLabel(filters.placeName)}
          </Txt>
        </View>
        <SummaryLine
          text={locked ? `In ${countryInSentence(locked.country)}, with GymGO Pro` : total === 0 && lookup?.state === 'ready' ? EMPTY.notSearched : summaryLine(total, outcome.counts.confirmed, filters.visitMinuteOfDay, visitIsLater(filters), outcome.counts.confirmed + outcome.counts.needs_confirmation)}
        />
      </View>

      {/* A place GymGO carries no city for: read only when asked ------------ */}
      {!locked && total === 0 && lookup?.state === 'ready' && (
        <View style={styles.lookFailed}>
          <Txt variant="footnote" color={color.labelSecondary}>
            {lookupLine('ready', lookup.placeName)}
          </Txt>
          {onSearchHere && <PrimaryButton icon="search" label="Search this area" onPress={onSearchHere} />}
        </View>
      )}
      {!locked && total === 0 && lookup?.state === 'searching' && (
        <View style={styles.searching}>
          <View style={styles.notice} aria-live="polite">
            {/* A soft light passing through the words while it looks. */}
            <View style={styles.noticeText} {...shimmer(true)}>
              <Txt variant="footnote">{lookupLine('searching', lookup.placeName)}</Txt>
            </View>
          </View>
          <GymRowsSkeleton count={3} label={lookupLine('searching', lookup.placeName)} />
        </View>
      )}
      {!locked && total === 0 && lookup?.state === 'failed' && (
        <View style={styles.lookFailed}>
          <Txt variant="footnote" color={color.labelSecondary}>
            {lookupLine('failed', lookup.placeName)} {lookup.problem}
          </Txt>
          {onSearchHere && <Chip icon="refresh" label="Try again" selected={false} onPress={onSearchHere} action />}
        </View>
      )}
      {!locked && total === 0 && lookup?.state === 'done' && lookup.gyms === 0 && (
        <Txt variant="footnote" color={color.labelSecondary} style={styles.hint}>
          {lookupLine('none', lookup.placeName)}
        </Txt>
      )}

      <LiveLine fadesOut>
        {notice && (
          <Animated.View key={notice} style={styles.notice} entering={FADE_IN} exiting={FADE_OUT}>
            <Icon name="info" size={16} color={color.brandOnTint} />
            <Txt variant="footnote" style={styles.noticeText}>
              {notice}
            </Txt>
          </Animated.View>
        )}
      </LiveLine>

      {/* Another country, without Pro ------------------------------------- */}
      {locked && (
        <Animated.View style={styles.lock} entering={FADE_IN} exiting={FADE_OUT}>
          <View style={styles.lockBadge}>
            <Icon name="globe" size={22} color={color.brandOnTint} />
          </View>
          <Txt variant="headline" style={styles.lockTitle}>
            Gyms in {countryInSentence(locked.country)} need GymGO Pro
          </Txt>
          <Txt variant="subhead" color={color.labelSecondary} style={styles.lockText}>
            Free covers every gym in {countryInSentence(locked.home)}. Pro covers every country.
          </Txt>
          <View style={styles.lockButtons}>
            {onSeePro && <PrimaryButton label="See GymGO Pro" icon="crown" onPress={onSeePro} />}
            {onGoHome && <PrimaryButton label={`Back to ${countryInSentence(locked.home)}`} tone="quiet" onPress={onGoHome} />}
          </View>
        </Animated.View>
      )}

      {/* Nothing is a sure thing ------------------------------------------ */}
      {total > 0 && outcome.counts.confirmed === 0 && filterCount === 0 && (
        <Txt variant="footnote" color={color.labelSecondary} style={styles.hint}>
          {EMPTY.unconfirmedLine}
        </Txt>
      )}
      {total > 0 && outcome.counts.confirmed === 0 && filterCount > 0 && (
        <View style={styles.explain}>
          <Txt variant="headline">{outcome.counts.needs_confirmation > 0 ? EMPTY.resultsUnconfirmed : EMPTY.results}</Txt>
          {explainNoMatches(outcome)
            .slice(0, 2)
            .map((line) => (
              <Txt key={line} variant="footnote" color={color.labelSecondary} style={styles.explainLine}>
                {line}
              </Txt>
            ))}
          {outcome.relaxations.length > 0 && (
            <View style={styles.relaxations}>
              {outcome.relaxations.map((relaxation, index) => (
                <Chip
                  key={relaxation.label}
                  icon="filters"
                  label={`${relaxation.label} (${relaxation.confirmedCount})`}
                  selected={false}
                  onPress={() => onApplyRelaxation(index)}
                  action
                />
              ))}
            </View>
          )}
        </View>
      )}

      {/* Results: one list, best first; the ones that don't fit sit apart. */}
      <ResultGroups results={outcome.results} visitMinute={filters.visitMinuteOfDay} date={filters.visitDate} later={visitIsLater(filters)} covers={covers} memberPrices={memberPrices} onSelect={onSelect} inSheet={inSheet} />

      {/* Under the list, never between a gym and the next one. */}
      {total > 0 && <AdSlot place="results" style={styles.ad} />}

      <View style={styles.footer}>
        <Txt variant="caption" color={color.labelSecondary} style={styles.footerText}>
          {dataNote}
          {'\n'}
          {EMPTY.crowd}
        </Txt>
      </View>
    </>
  );

  if (!inSheet) {
    // Beside the map on a wide screen: the search and quick filters stay at the top of the panel,
    // and the results scroll under them, clipped at a line, rather than up into the panel's corners.
    return (
      <View style={styles.pane}>
        <View style={[styles.paneHead, scrolled && styles.paneHeadScrolled]}>
          {search}
          {(recent || suggestionList) && (
            <ScrollView style={styles.paneSuggestions} keyboardShouldPersistTaps="handled">
              {recent}
              {suggestionList}
            </ScrollView>
          )}
          {chips}
        </View>
        <ScrollView
          style={styles.paneBody}
          contentContainerStyle={styles.wrap}
          keyboardShouldPersistTaps="handled"
          onScroll={(event) => {
            const past = event.nativeEvent.contentOffset.y > 4;
            if (past !== scrolled) setScrolled(past);
          }}
          scrollEventThrottle={32}
        >
          {body}
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      {search}
      {recent}
      {suggestionList}
      {chips}
      {body}
    </View>
  );
});

/** What the search box suggests, and the row to look it up anywhere. Each line may take two: a real gym's name can run
 *  long ("Kensington Community Aquatic and Recreation Centre"). */
const SuggestionList = memo(function SuggestionList({
  suggestions,
  offerLookUp,
  noneBuiltIn,
  typed,
  home,
  onPick,
  onLookUp,
}: {
  suggestions: readonly Suggestion[];
  offerLookUp: boolean;
  /** The limited version, with nothing built in by that name: it says so, as there's no looking it up anywhere. */
  noneBuiltIn: boolean;
  /** What the suggestions are for. */
  typed: string;
  home: string | null;
  onPick: (hit: Suggestion) => void;
  onLookUp: () => void;
}) {
  useGlassRedraw();
  return (
    <View style={styles.suggestions} {...searchList('explore')}>
      {suggestions.map((hit) => {
        const row = suggestionRow(hit, home);
        return (
          <Pressable
            key={suggestionKey(hit)}
            onPress={() => onPick(hit)}
            style={({ pressed }) => [styles.suggestion, pressed && { backgroundColor: color.fill }]}
            accessibilityRole="button"
            accessibilityLabel={`${row.title}, ${row.label}`}
          >
            {hit.kind === 'gym' ? (
              <GymGlyph location={hit.record.location} />
            ) : (
              <View style={styles.suggestionGlyph}>
                <Icon name="pin" size={16} color={color.onBrand} />
              </View>
            )}
            <View style={styles.suggestionText}>
              {/* What you typed stands out, so it's plain why each one is here. */}
              <Txt variant="body" numberOfLines={2}>
                {matchedParts(row.title, typed).map((part, k) => (
                  <Txt key={k} variant="body" style={part.hit ? face('bold') : undefined}>
                    {part.text}
                  </Txt>
                ))}
              </Txt>
              <Txt variant="footnote" color={color.labelSecondary} numberOfLines={2}>
                {row.detail}
              </Txt>
            </View>
          </Pressable>
        );
      })}
      {offerLookUp && (
        <Pressable
          onPress={() => {
            haptic.select();
            onLookUp();
          }}
          style={({ pressed }) => [styles.suggestion, pressed && { backgroundColor: color.fill }]}
          accessibilityRole="button"
          accessibilityLabel={`Look up ${typed} anywhere in the world`}
        >
          <View style={[styles.suggestionGlyph, styles.lookGlyph]}>
            <Icon name="search" size={16} color={color.labelSecondary} />
          </View>
          <View style={styles.suggestionText}>
            <Txt variant="body" numberOfLines={2}>
              {`Look up “${typed}”`}
            </Txt>
            <Txt variant="footnote" color={color.labelSecondary} numberOfLines={2}>
              {suggestions.length ? 'Not listed? Find it anywhere in the world' : 'Find it anywhere in the world'}
            </Txt>
          </View>
        </Pressable>
      )}
      {noneBuiltIn && (
        <View style={styles.suggestion}>
          <View style={[styles.suggestionGlyph, styles.lookGlyph]}>
            <Icon name="search" size={16} color={color.labelSecondary} />
          </View>
          <View style={styles.suggestionText}>
            <Txt variant="body" numberOfLines={2}>
              {`Nothing built in called “${typed}”`}
            </Txt>
            <Txt variant="footnote" color={color.labelSecondary}>
              Finding places anywhere comes with the full version of GymGO.
            </Txt>
          </View>
        </View>
      )}
    </View>
  );
});

/** A suggestion's two lines: its name, and where it is (and for a gym or town, how far). */
function suggestionRow(hit: Suggestion, home: string | null): { title: string; detail: string; label: string } {
  const away = (country: string) => gymDistanceLabel(hit.km, country);
  switch (hit.kind) {
    case 'place': {
      const demo = hit.place.city === 'sydney-demo';
      const detail = `${placeContext(hit.place)}${demo ? ' · invented demo' : ''}`;
      return { title: hit.place.name, detail, label: demo ? `${placeContext(hit.place)}, invented demo` : placeContext(hit.place) };
    }
    case 'world':
      return { title: hit.city.name, detail: countryName(hit.city.country), label: countryName(hit.city.country) };
    case 'town': {
      const where = [hit.town.state, hit.town.country === home ? null : countryName(hit.town.country)].filter(Boolean).join(', ');
      const gyms = `${hit.town.gyms} gym${hit.town.gyms === 1 ? '' : 's'}`;
      const detail = [where, gyms, away(hit.town.country)].filter(Boolean).join(' · ');
      return { title: hit.town.name, detail, label: detail };
    }
    case 'gym': {
      const location = hit.record.location;
      const detail = ['Gym', location.address.suburb, away(location.address.countryCode)].filter(Boolean).join(' · ');
      const distance = away(location.address.countryCode);
      return { title: title(hit), detail, label: [location.address.suburb ? `gym in ${location.address.suburb}` : 'gym', distance && `${distance} away`].filter(Boolean).join(', ') };
    }
  }
}

/** A gym in the suggestions: its own mark on a white plate, as lists of gyms show it; the gym icon where it has none. */
function GymGlyph({ location }: { location: GymLocation }) {
  const mark = useGymMark(location);
  if (!mark) {
    return (
      <View style={[styles.suggestionGlyph, styles.gymGlyph]}>
        <Icon name="gym" size={16} color={color.onBrand} />
      </View>
    );
  }
  return (
    <View style={[styles.suggestionGlyph, styles.logoGlyph]}>
      <MarkImage mark={mark} name={location.name} width={26} height={24} area={500} />
    </View>
  );
}

/**
 * The results under the search box, kept apart from it: memoised, so a letter typed in the box (which draws
 * the panel again) leaves the rows alone. With them inside the panel, every key drew some 80 rows' animated
 * wrappers again, and typing a suburb lagged on a phone.
 */
/** Rows drawn the first time before the rest (ResultGroups): more than a tall screen's worth. */
const FIRST_ROWS = 20;

const ResultGroups = memo(function ResultGroups({
  results,
  visitMinute,
  date,
  later,
  covers,
  memberPrices,
  onSelect,
  inSheet,
}: {
  results: SearchOutcome['results'];
  visitMinute: Filters['visitMinuteOfDay'];
  date: string;
  /** The visit isn't today. */
  later: boolean;
  covers: Record<string, string>;
  memberPrices: Record<string, { typicalMinor: number }>;
  onSelect: (id: string) => void;
  inSheet: boolean;
}) {
  useGlassRedraw();
  // Drawn the first time, the first screenfuls come at once and the rest a frame later, as a transition: drawing every
  // row together (77 in a city centre, hundreds in a big city) kept Explore's first showing waiting for rows nobody can
  // scroll to in that frame. After that, a new search draws them all, as before.
  const [allRows, setAllRows] = useState(false);
  useEffect(() => {
    if (allRows) return;
    const frame = requestAnimationFrame(() => startTransition(() => setAllRows(true)));
    return () => cancelAnimationFrame(frame);
  }, [allRows]);
  const groups = useMemo(() => {
    const fits = results.filter((result) => result.tier !== 'ruled_out');
    const misses = results.filter((result) => result.tier === 'ruled_out');
    // The answer is said once, over the gyms it's true of. By distance or price the two answers can be mixed together,
    // and then each row says its own.
    const sure = fits.filter((result) => result.tier === 'confirmed').length;
    const apart = fits.slice(0, sure).every((result) => result.tier === 'confirmed');
    let left = allRows ? Infinity : FIRST_ROWS;
    const part = (key: string, tier: keyof typeof TIER, title: string | null, of: typeof results, answer: boolean) => {
      const list = of.slice(0, Math.max(0, left));
      left -= of.length;
      return { key, tier, title, list, count: of.length, answer };
    };
    return [
      ...(apart && sure > 0
        ? [part('sure', 'confirmed', `${TIER.confirmed.label} ${visitWhen(visitMinute, later)}`, fits.slice(0, sure), false), part('fits', 'needs_confirmation', TIER.needs_confirmation.label, fits.slice(sure), false)]
        : [part('fits', 'needs_confirmation', null, fits, sure > 0)]),
      part('misses', 'ruled_out', TIER.ruled_out.label, misses, false),
    ];
  }, [results, allRows, visitMinute, later]);
  return (
    <>
      {groups.map((group) =>
        group.list.length === 0 ? null : (
          <Animated.View key={group.key} style={styles.group} entering={FADE_IN} exiting={ROW_MOTION ? FADE_OUT : undefined} layout={ROW_MOTION ? GLIDE : undefined}>
            {group.title && (
              <View style={styles.groupHeader}>
                <Txt variant="headline" color={TIER_COLOUR[group.tier].ink} accessibilityRole="header" level={2}>
                  {group.title}
                </Txt>
                <Txt variant="footnote" color={color.labelSecondary}>
                  {group.count}
                </Txt>
              </View>
            )}
            {/* Concentric with what it sits in: the phone's sheet, or the wide panel (explore.tsx), 16 in from either. */}
            <View style={[styles.list, { borderRadius: concentric(inSheet ? radius.sheet : radius.xl + 4, space[4]) }]}>
              {group.list.map((result, index) => (
                <Animated.View
                  key={result.record.location.id}
                  // A screenful fades and glides; animating every row of a long list at once drops frames on a phone.
                  entering={index < ANIMATED_ROWS ? FADE_IN : undefined}
                  exiting={ROW_MOTION && index < ANIMATED_ROWS ? FADE_OUT : undefined}
                  layout={ROW_MOTION && index < ANIMATED_ROWS ? GLIDE : undefined}
                >
                  {index > 0 && <View style={styles.rowDivider} />}
                  <GymRow
                    result={result}
                    visitMinute={visitMinute}
                    date={date}
                    answer={group.answer}
                    cover={covers[result.record.location.id] ?? null}
                    memberTypicalMinor={memberPrices[result.record.location.id]?.typicalMinor ?? null}
                    onOpen={onSelect}
                  />
                </Animated.View>
              ))}
            </View>
          </Animated.View>
        ),
      )}
    </>
  );
});

/** How many places there are and how many are open, crossing over softly as it changes (a chip, a filter, the time). */
function SummaryLine({ text }: { text: string }) {
  const swap = useBlurSwap(text);
  return (
    <View ref={swap}>
      <Txt variant="subhead" color={color.labelSecondary}>
        {text}
      </Txt>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  // The list's own card, with the accent on the badge: on an accent wash the
  // grey words and the quiet button (a second wash on the first) fell just
  // under 4.5 to 1 in light (4.42 and 4.43).
  lock: {
    marginHorizontal: space[4],
    alignItems: 'center',
    gap: space[2],
    padding: space[5],
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    backgroundColor: color.cardGlass,
    ...shadow.card,
  },
  lockBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.brandTint,
  },
  lockTitle: { textAlign: 'center' },
  lockText: { textAlign: 'center' },
  lockButtons: { alignSelf: 'stretch', gap: space[2], marginTop: space[2] },
  wrap: { paddingBottom: space[8] },
  // The wide panel: a fixed head (search, suggestions, quick filters) over the scrolling results.
  pane: { flex: 1 },
  paneHead: { paddingTop: space[3], borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'transparent', flexShrink: 1 },
  paneHeadScrolled: { borderBottomColor: color.separator },
  // Suggestions give way (and scroll) before the head outgrows a short window.
  paneSuggestions: { flexGrow: 0, flexShrink: 1 },
  paneBody: { flex: 1 },

  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    paddingHorizontal: space[4],
    paddingTop: space[1],
  },
  search: {
    flex: 1,
    // A browser's text field has a natural width it won't shrink below
    // (about 20 characters) unless told: on a narrow phone it ran under
    // the Filters button.
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    height: 40,
    paddingHorizontal: space[3],
    // iOS 26 search fields are capsules.
    borderRadius: radius.pill,
    backgroundColor: color.fill,
    ...shadow.rim,
  },
  input: {
    // Positioned, so in a browser it draws over the lift (an absolute layer draws over plain ones).
    position: 'relative',
    flex: 1,
    minWidth: 0,
    fontSize: 17,
    ...face('regular'),
    color: color.label,
    paddingVertical: 0,
    height: 40,
    backgroundColor: 'transparent',
    // The whole field shows focus (it lifts), so the browser draws no box
    // of its own around the text as you type.
    ...NO_WEB_OUTLINE,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: color.brandTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gymGlyph: { backgroundColor: color.brandFill },
  logoGlyph: { borderRadius: radius.sm, borderCurve: 'continuous', backgroundColor: color.logoPlate, borderWidth: StyleSheet.hairlineWidth, borderColor: color.separator, overflow: 'hidden' },
  avatarSignedIn: { backgroundColor: color.brandFill },
  filterButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: color.brandTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: color.brandFill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: color.card,
  },
  badgeText: { fontSize: 10, lineHeight: 12, ...face('semibold') },

  suggestions: { paddingHorizontal: space[2], paddingTop: space[2] },
  // Grey, as Maps draws a search or a recent one: the coloured circles are for places.
  lookGlyph: { backgroundColor: color.fill },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingVertical: space[2],
    paddingHorizontal: space[2],
    borderRadius: radius.sm,
  },
  suggestionGlyph: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: color.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Name over its context, as Maps lists places, so a long name never pushes
  // the suburb off the card's edge.
  suggestionText: { flex: 1, minWidth: 0 },
  recentHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space[2], paddingBottom: space[1] },
  flexOne: { flex: 1 },

  chips: { gap: space[2], paddingHorizontal: space[4], paddingVertical: space[3] },
  // Its full height always, even when a long list of suggestions squeezes the wide panel's head.
  chipsRow: { flexGrow: 0, flexShrink: 0 },

  summary: { paddingHorizontal: space[4], paddingTop: space[1], gap: 2 },

  notice: {
    flexDirection: 'row',
    gap: space[2],
    alignItems: 'flex-start',
    marginHorizontal: space[4],
    marginTop: space[3],
    padding: space[3],
    borderRadius: radius.md,
    backgroundColor: color.brandTint,
  },
  noticeText: { flex: 1 },
  searching: { gap: space[2] },
  lookFailed: { gap: space[2], alignItems: 'flex-start', paddingHorizontal: space[4], marginTop: space[3] },

  explain: {
    marginHorizontal: space[4],
    marginTop: space[4],
    padding: space[4],
    borderRadius: radius.lg,
    backgroundColor: color.maybeTint,
    gap: space[1],
  },
  explainLine: { marginTop: 2 },
  hint: { paddingHorizontal: space[4], marginTop: space[1] },
  relaxations: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2], marginTop: space[3] },

  group: { marginTop: space[4] },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    paddingHorizontal: space[4],
    marginBottom: space[2],
  },
  list: {
    marginHorizontal: space[4],
    // A little translucent so the glass reads through at the edges; its corners are set where it's drawn.
    borderCurve: 'continuous',
    backgroundColor: color.cardGlass,
    overflow: 'hidden',
    // A card in a sheet, with the look's own edge.
    ...shadow.card,
  },
  rowDivider: { height: StyleSheet.hairlineWidth, backgroundColor: color.separator, marginLeft: 86 },

  ad: { marginHorizontal: space[4], marginTop: space[4] },
  footer: { paddingHorizontal: space[6], paddingTop: space[6] },
  footerText: { textAlign: 'center' },
}));
