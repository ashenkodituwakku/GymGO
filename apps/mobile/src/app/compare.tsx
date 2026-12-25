/**
 * Compare: two gyms side by side (four with GymGO Pro) for the current search:
 * what sets them apart in a few sentences, then row by row (answer, price,
 * guest entry, what you need to bring, machines, rating, distance). A row
 * none of them has an answer for is asked instead of repeated: one list of
 * what to ask, and a button to call each. Unknowns stay unknown here too: a
 * blank is never a "no".
 */

import { useRouter } from 'expo-router';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, View, useWindowDimensions, type ViewInstance } from 'react-native';
import { Pressable } from '@/components/motion';
import { DrawnCheck } from '@/components/craft';
import { summariseWeek, type GymSearchResult, type Tri } from '@gymgo/domain';
import { Icon } from '@/components/Icon';
import { membershipLine } from '@/components/JoinGym';
import { Glass } from '@/components/Glass';
import { HeroMark } from '@/components/HeroMark';
import { useGlassRedraw } from '@/components/Redrawn';
import { PrimaryButton, TIER_COLOUR, Txt } from '@/components/ui';
import { useApp } from '@/lib/app-state';
import { haptic } from '@/lib/haptics';
import { differences, gymNames } from '@/lib/compareGyms';
import { distanceLabel, moneyLabel } from '@/lib/places';
import { TIER, accessShort, timeLabel, visitWhen } from '@/lib/copy';
import { visitIsLater } from '@/lib/query';
import { priceLine, priceText } from '@/lib/present';
import { resultsById } from '@/lib/results';
import { HEADER_EDGE, PAGE_COLUMN, color, face, radius, shadow, solidSurfaces, space, themed } from '@/lib/theme';
import { usePageTitle } from '@/lib/pageTitle';
import { PageScroll } from '@/components/PageScroll';
import { SheetDone } from '@/components/SheetDone';
import { ScreenOptions } from '@/components/ScreenOptions';
import { rubberBand } from '@/components/rubberBand';
import { FOCUS_FROM_CODE } from '@/lib/focusNext';
import { TAP_LOWER } from '@/lib/pointer';

/** `star`: a star before the text, seen but not said (the row's heading says it's a rating). */
type Cell = { text: string; ink?: string; strong?: boolean; star?: boolean; /** Nobody has said: a row of only these isn't drawn. */ unknown?: boolean };
/** `ask`: what to ask about it when none of the gyms has said. Without it (members' own reports), the row is just left out. */
type Row = { label: string; cells: Cell[]; ask?: string };

const unknown = (text: string): Cell => ({ text, ink: color.labelSecondary, unknown: true });

const tri = (value: Tri): Cell =>
  value === 'yes' ? { text: 'Yes' } : value === 'no' ? { text: 'No' } : unknown('Not known');

/** Small counts in words, as in running text ("two to four gyms"). */
const NUMBER_WORD: Record<number, string> = { 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six' };
export default function Compare() {
  useGlassRedraw();
  usePageTitle('Compare');
  const { data, account, filters, compare, toggleCompare, clearCompare, billing, openPro, prefsReady } = useApp();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const asOf = useMemo(() => new Date(), [filters, data.records]);
  const byId = useMemo(
    () => resultsById(filters, data.records, asOf, data.ratings, [...compare, ...account.saved]),
    [filters, data.records, asOf, data.ratings, compare, account.saved],
  );
  const gyms = compare.map((id) => byId.get(id)).filter((result): result is GymSearchResult => result !== undefined);
  // Room for every gym across, at 140 points each (two on the smallest phone), or it scrolls sideways.
  const room = Math.min(width, 760) - space[4] * 2;
  const fits = gyms.length * 140 <= room;
  const tableWidth = Math.max(room, gyms.length * 150);
  // Whether the rows have reached the pinned names and pass under them:
  // scrolled past the line above the names (measured there, as a browser
  // measures a pinned header inside a wrapper of its own).
  const [stuck, setStuck] = useState(false);
  const headAt = useRef(0);
  const scrolled = useRef(0);
  // Whether the names pin at all can change without a scroll (a window made wider or narrower).
  useEffect(() => setStuck(fits && scrolled.current > headAt.current), [fits]);
  // Remove on one of two gyms takes the table away, and in a browser focus went with its button, to the page itself:
  // the heading that takes its place ("Pick one more gym") takes focus instead, so a screen reader says where you are.
  const comparing = gyms.length >= 2;
  const pickTitle = useRef<ViewInstance>(null);
  const hadTable = useRef(comparing);
  useEffect(() => {
    if (comparing) {
      hadTable.current = true;
      return;
    }
    if (!hadTable.current || Platform.OS !== 'web' || typeof document === 'undefined') return;
    hadTable.current = false;
    if (document.activeElement === document.body || document.activeElement === null) {
      (pickTitle.current as unknown as { focus?: (options?: { preventScroll?: boolean }) => void } | null)?.focus?.({ preventScroll: true });
    }
  }, [comparing]);

  // Every row is worked out for your visit and place, so a cold link waits for your settings.
  if (!prefsReady) {
    return (
      <View style={styles.empty}>
        <ScreenOptions options={{ title: 'Compare' }} />
      </View>
    );
  }

  if (gyms.length < 2) {
    // One picked: say which, so it's clear the next pick completes the pair.
    const only = gyms[0]?.record.location.name;
    // Your saved gyms, to tick right here rather than going back to Saved.
    const pickable = account.saved.map((id) => byId.get(id)).filter((result): result is GymSearchResult => result !== undefined).slice(0, 6);
    return (
      <View style={styles.empty}>
        <ScreenOptions options={{ title: 'Compare' }} />
        <HeroMark icon="compare" />
        <View ref={pickTitle} {...FOCUS_FROM_CODE}>
          <Txt variant="title2" style={styles.center}>
            {only ? 'Pick one more gym' : `Pick ${billing.limits.compare === 2 ? 'two' : `two to ${NUMBER_WORD[billing.limits.compare] ?? billing.limits.compare}`} gyms`}
          </Txt>
        </View>
        <Txt variant="subhead" color={color.labelSecondary} style={styles.center}>
          {pickable.length > 0
            ? only
              ? `${only} is selected. Select another saved gym, or ${TAP_LOWER} Compare on another gym’s page.`
              : `Select gyms from your saved list, or ${TAP_LOWER} Compare on a gym’s page.`
            : only
              ? `${only} is selected. Select another in Saved, or ${TAP_LOWER} Compare on another gym’s page.`
              : // Pressing and holding a gym is the iPhone app's own menu (GymCard's Link.Menu): not on the website, an iPhone's included.
                `Select gyms in Saved, or ${TAP_LOWER} Compare on a gym’s page.${Platform.OS === 'ios' ? ' On iPhone, you can also press and hold a gym on Home.' : ''}`}
        </Txt>
        {pickable.length > 0 && (
          <View style={styles.pickList}>
            {pickable.map((result, index) => {
              const id = result.record.location.id;
              const on = compare.includes(id);
              return (
                <Pressable
                  key={id}
                  onPress={() => {
                    haptic.select();
                    toggleCompare(id);
                  }}
                  accessibilityRole="checkbox"
                  aria-checked={on}
                  accessibilityLabel={`Compare ${result.record.location.name}`}
                  style={({ pressed }) => [styles.pickRow, index > 0 && styles.pickRule, pressed && { backgroundColor: color.fill }]}
                >
                  <View style={styles.pickText}>
                    <Txt variant="headline" numberOfLines={1}>
                      {result.record.location.name}
                    </Txt>
                    <Txt variant="footnote" color={color.labelSecondary} numberOfLines={1}>
                      {[result.record.location.address.suburb, TIER[result.tier].label].filter(Boolean).join(' · ')}
                    </Txt>
                  </View>
                  <View style={[styles.pickTick, on && styles.pickTickOn]}>{on && <DrawnCheck size={13} color={color.onBrand} weight={2.2} />}</View>
                </Pressable>
              );
            })}
          </View>
        )}
        <PrimaryButton label="Go to Saved" tone={pickable.length > 0 ? 'quiet' : 'brand'} onPress={() => router.navigate('/saved')} />
      </View>
    );
  }

  const at = timeLabel(filters.visitMinuteOfDay);
  const prices = gyms.map((result) => result.offers.confirmed?.cost.totalNonRefundableMinor ?? null);
  const cheapest = Math.min(...prices.filter((value): value is number => value !== null));

  // Two cards: getting in, then the gym itself, a line between rows (as on a gym's page), not a card a row.
  const entry: Row[] = [
    {
      label: 'Answer',
      cells: gyms.map((result) => ({ text: TIER[result.tier].label, ink: TIER_COLOUR[result.tier].ink, strong: true })),
    },
    {
      label: 'A visit costs',
      ask: 'What one visit costs, all in',
      cells: gyms.map((result, index) => {
        const price = priceLine(result.offers);
        if (price.headline === '—') return unknown(priceText(price));
        return { text: priceText(price), strong: prices[index] === cheapest, ink: price.confirmed ? undefined : color.maybeInk };
      }),
    },
    {
      // Members' reports, never the gym's price: shown apart, and never bold.
      label: 'Members paid',
      cells: gyms.map((result) => {
        const members = data.memberPrices[result.record.location.id];
        return members
          ? {
              text: `~${moneyLabel(Math.round(members.typicalMinor / 100) * 100, result.record.location.address.countryCode)} (${members.count} member${members.count === 1 ? '' : 's'})`,
            }
          : // Unknown, not none, until members' prices have been read (the limited version has none to read).
            unknown(data.memberPricesRead ? 'No reports' : 'Unknown');
      }),
    },
    {
      // What joining costs, as the gym page's Join this gym says it; not compared in bold, as plans differ.
      label: 'Membership',
      ask: 'What a membership costs',
      cells: gyms.map((result) => {
        const line = membershipLine(result.record);
        const disputed = result.record.offers.some((offer) => offer.productType === 'membership' && offer.provenance.status === 'conflicting');
        return line ? { text: disputed ? `${line} (pages disagree)` : line, ink: disputed ? color.maybeInk : undefined } : unknown('Not published');
      }),
    },
    {
      // Nothing to ask of its own: Guest hours asks it.
      label: `Guests at ${at}`,
      cells: gyms.map((result) => ({
        text: accessShort(result.access.verdict),
        ink: result.access.verdict === 'admits_visitor' ? color.goodInk : result.access.verdict === 'not_admitted' ? color.noInk : color.maybeInk,
        // "Check first" only because its hours aren't published says no more than Not known does.
        unknown: result.access.verdict === 'unknown' || (result.access.verdict === 'needs_confirmation' && !result.access.visitorSchedule),
      })),
    },
    {
      label: 'Guest hours',
      ask: 'Guest hours',
      cells: gyms.map((result) =>
        result.access.visitorSchedule ? { text: summariseWeek(result.access.visitorSchedule).join('\n') } : unknown('Not published'),
      ),
    },
    { label: 'Book ahead', ask: 'Whether to book ahead', cells: gyms.map((result) => tri(result.record.prerequisites.advanceBookingRequired)) },
    { label: 'Induction first visit', ask: 'Whether a first visit needs an induction', cells: gyms.map((result) => tri(result.record.prerequisites.inductionRequired)) },
    { label: 'Photo ID', ask: 'Whether to bring photo ID', cells: gyms.map((result) => tri(result.record.prerequisites.photoIdRequired)) },
  ];
  const place: Row[] = [
    {
      label: 'Machines the gym lists',
      ask: 'What machines it has',
      cells: gyms.map((result) => {
        const count = result.record.equipment.filter((item) => item.presence === 'yes').length;
        return count ? { text: String(count) } : unknown('None listed');
      }),
    },
    {
      label: 'Rating',
      cells: gyms.map((result) =>
        // Unknown, not none, until GymGO's reviews have been read (the limited version has none to read).
        result.rating.average === null ? unknown(data.ratingsRead ? 'No reviews yet' : 'Unknown') : { text: `${result.rating.average.toFixed(1)} (${result.rating.count})`, star: true },
      ),
    },
    {
      label: 'Distance',
      cells: gyms.map((result) => ({
        text: result.distanceKm === null ? 'Unknown' : distanceLabel(result.distanceKm, result.record.location.address.countryCode),
      })),
    },
  ];
  const known = (row: Row) => row.cells.some((cell) => !cell.unknown);
  const toAsk = [...entry, ...place].filter((row) => row.ask && !known(row)).map((row) => row.ask!);
  const apart = differences(gyms);
  const names = gymNames(gyms);

  const head = (
    <View style={styles.headRow}>
      {gyms.map((result) => (
        <View key={result.record.location.id} style={styles.head}>
          <Pressable
            onPress={() => router.push({ pathname: '/gym/[id]', params: { id: result.record.location.id } })}
            accessibilityRole="link"
            style={styles.flex}
          >
            <Txt variant="headline" numberOfLines={3}>
              {result.record.location.name}
            </Txt>
            <Txt variant="footnote" color={color.labelSecondary} numberOfLines={1}>
              {result.record.location.address.suburb}
            </Txt>
          </Pressable>
          <Pressable
            onPress={() => toggleCompare(result.record.location.id)}
            accessibilityRole="button"
            accessibilityLabel={`Remove ${result.record.location.name}`}
            hitSlop={8}
            style={styles.remove}
          >
            <Icon name="close" size={11} color={color.labelSecondary} weight="bold" />
          </Pressable>
        </View>
      ))}
    </View>
  );

  const summary = apart.length > 0 && (
    <View style={[styles.group, styles.apart]}>
      <Txt variant="headline" accessibilityRole="header" level={2}>
        What sets them apart
      </Txt>
      {apart.map((item) => (
        <View key={item.text} style={styles.apartRow}>
          <Icon name={item.icon} size={16} color={color.brand} />
          <Txt variant="subhead" style={styles.flex}>
            {item.text}
          </Txt>
        </View>
      ))}
    </View>
  );

  const asking = toAsk.length > 0 && (
    <View style={[styles.group, styles.asking]}>
      <Txt variant="headline" accessibilityRole="header" level={2}>
        {gyms.length === 2 ? 'Ask them both' : 'Ask them all'}
      </Txt>
      <Txt variant="footnote" color={color.labelSecondary}>
        {gyms.length === 2 ? 'Neither has' : 'None of them has'} published this.
      </Txt>
      {toAsk.map((item) => (
        <View key={item} style={styles.askRow}>
          <View style={styles.askDot} />
          <Txt variant="subhead" style={styles.flex}>
            {item}
          </Txt>
        </View>
      ))}
      {gyms.some((result) => result.record.location.phone) && (
        <View style={styles.calls}>
          {gyms.map((result, index) => {
            const { id, phone } = result.record.location;
            return phone ? (
              <Pressable
                key={id}
                onPress={() => void Linking.openURL(`tel:${phone.replace(/\s+/g, '')}`).catch(() => undefined)}
                accessibilityRole="button"
                accessibilityLabel={`Call ${names[index]}`}
                style={({ pressed }) => [styles.call, pressed && { opacity: 0.7 }]}
              >
                <Icon name="call" size={14} color={color.brand} />
                <Txt variant="subhead" color={color.brand} numberOfLines={1} style={[face('semibold'), styles.callName]}>
                  {names[index]}
                </Txt>
              </Pressable>
            ) : (
              <View key={id} style={styles.noCall}>
                <Txt variant="footnote" color={color.labelSecondary} style={styles.center}>
                  No phone listed for {names[index]}
                </Txt>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );

  const body = [entry.filter(known), place.filter(known)].filter((group) => group.length > 0).map((group, at) => (
    <View key={at} style={styles.group}>
      {group.map((row, index) => (
        <Fragment key={row.label}>
          {index > 0 && <View style={styles.rule} />}
          <View style={styles.row}>
            {/* A heading inside a card: sentence case, as the app's other cards. */}
            <Txt variant="label" color={color.labelSecondary}>
              {row.label}
            </Txt>
            <View style={styles.cells}>
              {row.cells.map((cell, column) => (
                <Txt key={column} variant="subhead" color={cell.ink ?? color.label} style={[styles.cell, cell.strong && face('semibold')]}>
                  {cell.star && (
                    <Txt variant="subhead" color={cell.ink ?? color.label} aria-hidden>
                      {'★ '}
                    </Txt>
                  )}
                  {cell.text}
                </Txt>
              ))}
            </View>
          </View>
        </Fragment>
      ))}
    </View>
  ));

  return (
    <>
      <ScreenOptions
        options={{
          title: 'Compare',
          // Clear takes the right, where a sheet's Done goes on iPhone (components/SheetDone.tsx), so Done moves left.
          ...(Platform.OS === 'ios' ? { headerLeft: () => <SheetDone /> } : {}),
          headerRight: () => (
            <Pressable
              onPress={() => {
                clearCompare();
                if (router.canGoBack()) router.back();
                else router.replace('/saved');
              }}
              accessibilityRole="button"
              // What it clears, heard on its own in the top bar (the visible word first, for Voice Control).
              accessibilityLabel="Clear Compare"
              hitSlop={8}
              style={styles.clear}
            >
              <Txt variant="body" color={color.brand}>
                Clear
              </Txt>
            </Pressable>
          ),
        }}
      />
      <PageScroll
        style={styles.page}
        contentContainerStyle={styles.content}
        // When every gym fits across, their names stay at the top as the rows scroll under them.
        stickyHeaderIndices={fits ? [1] : undefined}
        onScroll={(event) => {
          scrolled.current = event.nativeEvent.contentOffset.y;
          if (fits) setStuck(scrolled.current > headAt.current);
        }}
      >
        <View style={styles.tableFits} onLayout={(event) => (headAt.current = event.nativeEvent.layout.y + event.nativeEvent.layout.height)}>
          <Txt variant="footnote" color={color.labelSecondary}>
            {/* Only when there's a bold price to point at: none is bold while no price is confirmed. */}
            {`For a visit ${visitWhen(filters.visitMinuteOfDay, visitIsLater(filters))}.${prices.some((price) => price !== null) ? ' The cheapest confirmed price is in bold.' : ''}`}
          </Txt>
          {summary}
        </View>
        {fits ? (
          // A phone moves a pinned header's own style onto a wrapper, so the
          // padding sits inside, where the glass behind reaches it.
          <View style={styles.stickyHead}>
            {/* Nothing behind the names until rows pass under them (the page's glow shows), then frosted glass, or the page's grey when nothing is glass. */}
            {stuck && (solidSurfaces() ? <View style={[styles.stickyGlass, styles.stickySolid]} /> : <Glass kind="bar" style={styles.stickyGlass} />)}
            <View style={styles.stickyPad}>{head}</View>
          </View>
        ) : (
          // Wider than the screen (four gyms on a phone): it scrolls sideways, names and all.
          <ScrollView {...rubberBand()} horizontal showsHorizontalScrollIndicator={false} style={styles.tableScroll}>
            <View style={[styles.table, { width: tableWidth }]}>
              {head}
              {body}
            </View>
          </ScrollView>
        )}
        {fits && <View style={styles.tableFits}>{body}</View>}
        {asking}
        {!billing.isPro && (
          <Pressable onPress={() => openPro('compare')} accessibilityRole="button" style={styles.upsell}>
            <Txt variant="subhead" color={color.brand} style={[face('semibold'), styles.center]}>
              {"Compare up to 4 gyms with GymGO\u00a0Pro\u00a0›"}
            </Txt>
          </Pressable>
        )}
      </PageScroll>
    </>
  );
}

const styles = themed(() => StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center', maxWidth: 480 },
  // iOS and Android inset header buttons themselves; a browser doesn't.
  clear: { paddingHorizontal: HEADER_EDGE },
  page: { flex: 1, backgroundColor: color.groupedBackground },
  content: { padding: space[4], gap: space[3], width: '100%', maxWidth: PAGE_COLUMN, alignSelf: 'center', paddingBottom: space[8] },
  tableScroll: { marginHorizontal: -space[4] },
  table: { gap: space[3], marginHorizontal: space[4] },
  tableFits: { gap: space[3] },
  // Covers the rows scrolling under the names, edge to edge of the column.
  stickyHead: { marginVertical: -space[2] },
  stickyPad: { paddingVertical: space[2] },
  stickyGlass: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: radius.md },
  stickySolid: { backgroundColor: color.groupedBackground },
  upsell: { alignSelf: 'center', paddingVertical: space[2] },
  headRow: { flexDirection: 'row', gap: space[3] },
  head: {
    flex: 1,
    flexDirection: 'row',
    gap: space[1],
    padding: space[3],
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    backgroundColor: color.plate,
    ...shadow.plate,
  },
  remove: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: color.fill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  group: { borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: color.plate, overflow: 'hidden', ...shadow.plate },
  apart: { paddingHorizontal: space[3], paddingVertical: space[4], gap: space[3] },
  apartRow: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  asking: { paddingHorizontal: space[3], paddingVertical: space[4], gap: space[2] },
  askRow: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  askDot: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: color.brand },
  // Side by side where their names fit, each on its own line where they don't.
  calls: { flexDirection: 'row', flexWrap: 'wrap', gap: space[3], marginTop: space[2] },
  callName: { flexShrink: 1 },
  call: {
    flexGrow: 1,
    maxWidth: '100%',
    minHeight: 44,
    paddingHorizontal: space[3],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[2],
    borderRadius: radius.button,
    borderCurve: 'continuous',
    backgroundColor: color.brandTint,
  },
  noCall: { flexGrow: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  row: { gap: space[2], padding: space[3] },
  rule: { height: StyleSheet.hairlineWidth, marginLeft: space[3], backgroundColor: color.separator },
  cells: { flexDirection: 'row', gap: space[3] },
  cell: { flex: 1 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space[3], padding: space[6], backgroundColor: color.groupedBackground },
  pickList: { alignSelf: 'stretch', maxWidth: 480, width: '100%', marginHorizontal: 'auto', backgroundColor: color.plate, borderRadius: radius.xl, borderCurve: 'continuous', overflow: 'hidden' },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[4], paddingVertical: space[3] },
  pickRule: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.separator },
  pickText: { flex: 1, minWidth: 0 },
  pickTick: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: color.separator, alignItems: 'center', justifyContent: 'center' },
  pickTickOn: { backgroundColor: color.brandFill, borderColor: color.brand },
}));
