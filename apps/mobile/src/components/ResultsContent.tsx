/**
 * What lives in the main sheet: search, quick filters, and the results.
 *
 * Mirrors Apple Maps, where the search field sits at the top of the sheet
 * rather than over the map, so the map is never covered by more than it needs.
 */

import { memo, useEffect, useRef, useState } from 'react';
import { BottomSheetTextInput } from '@gorhom/bottom-sheet';
import { Platform, ScrollView, StyleSheet, TextInput, View, useWindowDimensions, type TextInputInstance, type ViewInstance } from 'react-native';
import Animated from 'react-native-reanimated';
import { FADE_IN, FADE_OUT, GLIDE, Pressable } from './motion';
import { HOURS_LABELS, explainNoMatches, type GymLocation, type HoursNeed, type SearchOutcome } from '@gymgo/domain';
import { countryInSentence, countryName } from '@/lib/country';
import { distanceLabel, localBudget, moneyLabel, placeContext, tracksPrices } from '@/lib/places';
import { MATCH, suggestionKey, title, type Suggestion } from '@/lib/suggest';
import type { RecentPlace } from '@/lib/recentPlaces';
import { EMPTY, PLACEHOLDER_SHORT, mapPrompt, TIER, lookupLine, searchPrompt, summaryLine, timeLabel, visitWhen } from '@/lib/copy';
import type { Lookup } from '@/lib/app-state';
import { QUICK_BUDGET, SORTS, activeFilterCount, nearLabel, visitIsLater, type Filters } from '@/lib/query';
import { FIELD_FRAME, NO_WEB_OUTLINE, color, concentric, face, radius, shadow, space, themed } from '@/lib/theme';
import { haptic } from '@/lib/haptics';
import { MarkImage, useGymMark } from './BrandLogo';
import { GymRow } from './GymRow';
import { GymRowsSkeleton } from './Skeleton';
import { edgeFade } from './edgeFade';
import { rubberBand } from './rubberBand';
import { Icon } from './Icon';
import { Chip, PrimaryButton, TIER_COLOUR, Txt, LiveLine, useAnnouncer } from './ui';
import { AdSlot } from './AdSlot';
import { Avatar } from './Avatar';
import type { Account } from '@/lib/api';
import { LIMITED } from '@/lib/limited';
import { useGlassRedraw } from './Redrawn';
import { FOCUS_FROM_CODE } from '@/lib/focusNext';

/** How many result rows animate as the list changes: about a screenful. */
const ANIMATED_ROWS = 12;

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
  // The sheet-aware input throws in a browser; see TextField in ui.tsx.
  const SearchInput = inSheet && Platform.OS !== 'web' ? BottomSheetTextInput : TextInput;
  // "Suburb, city or gym" doesn't fit beside the filters and your picture on a 320-point phone.
  const narrow = useWindowDimensions().width < 360;
  const typed = query.trim();
  // Somewhere not on GymGO's lists: offered as a last row, to look it up anywhere in the world.
  const offerLookUp = typed.length >= 3 ? !suggestions.some((hit) => hit.match === MATCH.exact) : typed.length >= 2 && suggestions.length === 0;
  const filterCount = activeFilterCount(filters);
  const total = outcome.results.length;
  const [focused, setFocused] = useState(false);
  useSearchListKeys(searchRef);
  // In a browser, suggestions appear under the box as you type, which a screen reader didn't mention: once
  // typing pauses, it hears how many there are and what Enter does (it goes where the top row goes).
  const { say, region: suggestionsSaid } = useAnnouncer();
  const suggestionCount = suggestions.length;
  useEffect(() => {
    if (Platform.OS !== 'web' || !focused || !typed) return;
    const timer = setTimeout(() => {
      if (suggestionCount > 0) say(`${suggestionCount} suggestion${suggestionCount === 1 ? '' : 's'} below. Enter picks the first; the down arrow goes through them.`);
      else if (offerLookUp) say('No suggestions. Enter looks it up anywhere.');
    }, 700);
    return () => clearTimeout(timer);
  }, [typed, suggestionCount, offerLookUp, focused, say]);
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
      <View {...FIELD_FRAME} style={[styles.search, focused && styles.searchFocused]}>
        <Icon name="search" size={16} color={color.labelSecondary} />
        <SearchInput
          ref={searchRef as never}
          value={query}
          onChangeText={onQueryChange}
          onFocus={() => {
            // In a browser, where the keyboard can land here, show it; phones draw no ring.
            if (Platform.OS === 'web') setFocused(true);
            setSearching(true);
            onSearchFocus();
          }}
          onBlur={() => {
            setFocused(false);
            leaveSoon();
          }}
          onSubmitEditing={onSubmitSearch}
          // Down from the box into the places and suggestions under it (web; see useSearchListKeys).
          onKeyPress={Platform.OS === 'web' ? (event) => event.nativeEvent.key === 'ArrowDown' && searchListItems()[0]?.focus() : undefined}
          placeholder={narrow ? PLACEHOLDER_SHORT : mapPrompt(home)}
          placeholderTextColor={color.labelSecondaryOnFill}
          returnKeyType="search"
          autoCorrect={false}
          style={styles.input}
          accessibilityLabel={searchPrompt(home)}
        />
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
      <Animated.View ref={recentBox} entering={FADE_IN} exiting={FADE_OUT} style={styles.suggestions} {...SEARCH_LIST}>
        <View style={styles.recentHead}>
          <Txt accessibilityRole="header" level={2} variant="eyebrow" color={color.labelSecondary} style={styles.flexOne}>
            RECENT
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

  // Each line may take two: a real gym's name can run long ("Kensington Community Aquatic and Recreation Centre").
  const suggestionList = (suggestions.length > 0 || offerLookUp) && (
      <View style={styles.suggestions} {...SEARCH_LIST}>
        {suggestions.map((hit) => {
          const row = suggestionRow(hit, home);
          return (
            <Pressable
              key={suggestionKey(hit)}
              onPress={() => onPickSuggestion(hit)}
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
                <Txt variant="body" numberOfLines={2}>
                  {row.title}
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
      </View>
    );

  // Quick filters, in a row that scrolls sideways.
  const chips = (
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
          label={`Under ${moneyLabel(filters.budgetMinor ?? localBudget(QUICK_BUDGET, filters.countryCode), filters.countryCode)}`}
          selected={filters.budgetMinor !== null}
          onPress={onToggleBudget}
        />
      )}
      <Chip label={HOURS_LABELS.late} selected={filters.hours === 'late'} onPress={() => onToggleHours('late')} />
      <Chip label={HOURS_LABELS.allDay} selected={filters.hours === 'allDay'} onPress={() => onToggleHours('allDay')} />
      <Chip label="Squat rack" selected={filters.equipment.includes('squat_rack')} onPress={() => onToggleEquipment('squat_rack')} />
      <Chip label="Dumbbells" selected={filters.equipment.includes('dumbbells')} onPress={() => onToggleEquipment('dumbbells')} />
      <Chip label="Cables" selected={filters.equipment.includes('cable_station')} onPress={() => onToggleEquipment('cable_station')} />
      <Chip label="Platform" selected={filters.equipment.includes('lifting_platform')} onPress={() => onToggleEquipment('lifting_platform')} />
    </ScrollView>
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
        <Txt variant="subhead" color={color.labelSecondary}>
          {locked ? `In ${countryInSentence(locked.country)}, with GymGO Pro` : summaryLine(total, outcome.counts.confirmed, filters.visitMinuteOfDay, visitIsLater(filters))}
        </Txt>
      </View>

      {/* A place GymGO carries no city for: read only when asked ------------ */}
      {!locked && total === 0 && lookup?.state === 'ready' && (
        <View style={styles.lookFailed}>
          <Txt variant="footnote" color={color.labelSecondary}>
            {lookupLine('ready', lookup.placeName)}
          </Txt>
          {onSearchHere && <Chip icon="search" label="Search this area" selected={false} onPress={onSearchHere} action />}
        </View>
      )}
      {!locked && total === 0 && lookup?.state === 'searching' && (
        <View style={styles.searching}>
          <View style={styles.notice} aria-live="polite">
            <Txt variant="footnote" style={styles.noticeText}>
              {lookupLine('searching', lookup.placeName)}
            </Txt>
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
          <Txt variant="headline">{EMPTY.results}</Txt>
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
      {[
        { key: 'fits', title: null, list: outcome.results.filter((result) => result.tier !== 'ruled_out') },
        { key: 'misses', title: TIER.ruled_out.label, list: outcome.results.filter((result) => result.tier === 'ruled_out') },
      ].map((group) =>
        group.list.length === 0 ? null : (
          <Animated.View key={group.key} style={styles.group} entering={FADE_IN} exiting={FADE_OUT} layout={GLIDE}>
            {group.title && (
              <View style={styles.groupHeader}>
                <Txt variant="headline" color={TIER_COLOUR.ruled_out.ink}>
                  {group.title}
                </Txt>
                <Txt variant="footnote" color={color.labelSecondary}>
                  {group.list.length}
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
                  exiting={index < ANIMATED_ROWS ? FADE_OUT : undefined}
                  layout={index < ANIMATED_ROWS ? GLIDE : undefined}
                >
                  {index > 0 && <View style={styles.rowDivider} />}
                  <GymRow
                    result={result}
                    visitMinute={filters.visitMinuteOfDay}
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

/** The recent places and the suggestions under the search box: Up and Down move through them. */
const SEARCH_LIST = { dataSet: { searchList: '' } } as object;
const searchListItems = (): HTMLElement[] =>
  typeof document === 'undefined'
    ? []
    : Array.from(document.querySelectorAll<HTMLElement>('[data-search-list] [role="button"]')).filter((each) => each.getClientRects().length > 0);

/**
 * In a browser, as most search boxes do: Down from the box goes into the list
 * under it, Up and Down move through it, and Up from the top or Escape goes
 * back to the box. Tab still goes through it one by one.
 */
function useSearchListKeys(searchRef?: React.RefObject<TextInputInstance | null>) {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || !['ArrowDown', 'ArrowUp', 'Escape'].includes(event.key)) return;
      const target = event.target as HTMLElement | null;
      if (!target?.closest?.('[data-search-list]')) return;
      const items = searchListItems();
      const at = items.indexOf(target.closest('[role="button"]') as HTMLElement);
      if (at < 0) return;
      event.preventDefault();
      const box = searchRef?.current as unknown as { focus?: () => void } | null;
      if (event.key === 'Escape' || (event.key === 'ArrowUp' && at === 0)) return box?.focus?.();
      items[event.key === 'ArrowDown' ? Math.min(items.length - 1, at + 1) : at - 1]?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [searchRef]);
}

/** A suggestion's two lines: its name, and where it is (and for a gym or town, how far). */
function suggestionRow(hit: Suggestion, home: string | null): { title: string; detail: string; label: string } {
  const away = (country: string) => (hit.km >= 0.05 ? distanceLabel(hit.km, country) : null);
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
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  searchFocused: { borderColor: color.brand },
  input: {
    flex: 1,
    minWidth: 0,
    fontSize: 17,
    ...face('regular'),
    color: color.label,
    paddingVertical: 0,
    height: 40,
    backgroundColor: 'transparent',
    // The whole field shows focus (its accent border), so the browser draws
    // no box of its own around the text as you type.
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
