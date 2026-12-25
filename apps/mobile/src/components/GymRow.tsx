/**
 * One gym in the results list: its photo (a demo gym's illustration, badged
 * as one; or a friendly tile when nobody has shared one), the name and how far away it is, then one status chip and the
 * price on the last line, where the eye lands last.
 */

import { memo } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Pressable } from './motion';
import type { GymSearchResult } from '@gymgo/domain';
import { gymDistanceLabel } from '@/lib/places';
import { TIER, accessLine } from '@/lib/copy';
import { photoUrl } from '@/lib/api';
import { demoPicture } from '@/lib/gymPicture';
import { priceLine, priceText } from '@/lib/present';
import { rowFacts, rowWords } from '@/lib/rowFacts';
import { color, face, radius, space, themed } from '@/lib/theme';
import { NEW_ON_MAP, isNewOnMap } from '@/lib/newOnMap';
import { haptic } from '@/lib/haptics';
import { MarkImage, useGymMark } from './BrandLogo';
import { Icon } from './Icon';
import { Illustration } from './Illustration';
import { NoPhoto, TIER_COLOUR, Txt } from './ui';
import { useGlassRedraw } from './Redrawn';

interface GymRowProps {
  result: GymSearchResult;
  visitMinute: number;
  /** Server path of the gym's newest member photo, if it has one. */
  cover: string | null;
  /** What members typically paid, shown only when the gym publishes no price. */
  memberTypicalMinor?: number | null;
  /** The day of the visit, for that day's hours. */
  date: string;
  /** Say Good to go, Call first or Not a match on the row: not in a list where the answer's the same for all and its heading says it. */
  answer?: boolean;
  /** Opens the gym; given its id. */
  onOpen: (id: string) => void;
}

/** Each fact kept in one piece: a line breaks between them ("Members 24 hours" lost its hours to the next). */
const whole = (fact: string) => fact.replaceAll(' ', '\u00a0').replaceAll('–', '–\u2060');

const memberPrice = (props: GymRowProps) =>
  props.memberTypicalMinor == null ? null : { typicalMinor: props.memberTypicalMinor, country: props.result.record.location.address.countryCode };

/**
 * Whether a row would draw the same: by what it shows, not by its result
 * object, which every search makes afresh for every gym (a filter that
 * changed nothing for a gym redrew its row anyway).
 */
function drawsSame(a: GymRowProps, b: GymRowProps): boolean {
  if (a.visitMinute !== b.visitMinute || a.date !== b.date || (a.answer ?? true) !== (b.answer ?? true) || a.cover !== b.cover || (a.memberTypicalMinor ?? null) !== (b.memberTypicalMinor ?? null) || a.onOpen !== b.onOpen) return false;
  if (a.result === b.result) return true;
  return (
    a.result.record === b.result.record &&
    a.result.tier === b.result.tier &&
    a.result.distanceKm === b.result.distanceKm &&
    a.result.rating.average === b.result.rating.average &&
    a.result.rating.count === b.result.rating.count &&
    accessLine(a.result.access.verdict, a.visitMinute) === accessLine(b.result.access.verdict, b.visitMinute) &&
    JSON.stringify(priceLine(a.result.offers, memberPrice(a))) === JSON.stringify(priceLine(b.result.offers, memberPrice(b)))
  );
}

/**
 * Drawn again only when what it shows changes: a list of seventy redrew
 * every row each time the map came to rest, a letter was typed or a filter
 * changed, which a phone feels. So `onOpen` should be a steady function
 * (it's given the gym's id), not a new one for each row or each search.
 */
export const GymRow = memo(function GymRow({ result, visitMinute, cover, memberTypicalMinor = null, date, answer = true, onOpen }: GymRowProps) {
  useGlassRedraw();
  const location = result.record.location;
  const tone = TIER_COLOUR[result.tier];
  const tier = TIER[result.tier];
  const price = priceLine(result.offers, memberTypicalMinor === null ? null : { typicalMinor: memberTypicalMinor, country: location.address.countryCode });
  const access = accessLine(result.access.verdict, visitMinute);
  const facts = rowFacts(result, date);
  const words = rowWords(result, date, price);
  const coverUri = cover ? photoUrl(cover) : null;
  const illustration = coverUri ? null : demoPicture(location);
  const mark = useGymMark(location);
  const suburb = location.address.suburb || null;
  const distance = result.distanceKm !== null ? gymDistanceLabel(result.distanceKm, result.record.location.address.countryCode) : null;
  const isNew = isNewOnMap(location);
  const where = [suburb, distance, isNew && NEW_ON_MAP].filter(Boolean).join(' · ');

  return (
    <Pressable
      onPress={() => {
        haptic.tap();
        onOpen(location.id);
      }}
      accessibilityRole="button"
      accessibilityLabel={`${location.name}, ${where}. ${tier.label}: ${access}. ${priceText(price)}.${facts.length ? ` ${facts.join('. ')}.` : ''}`}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: color.fill }]}
    >
      {coverUri ? (
        <Image source={{ uri: coverUri }} style={styles.thumb} resizeMode="cover" />
      ) : illustration ? (
        <Illustration picture={illustration} style={styles.thumb} />
      ) : mark ? (
        <View style={[styles.thumb, styles.tile, { backgroundColor: color.logoPlate }]}>
          <MarkImage mark={mark} name={location.name} width={52} height={48} area={1500} />
        </View>
      ) : (
        <NoPhoto compact name={location.name} style={styles.thumb} />
      )}

      <View style={styles.middle}>
        {/* A phone leaves this column narrow, so a long name takes more lines
            rather than losing its end (three, for a long one with text
            spacing turned up), and a long suburb gives way before the
            distance does. */}
        <Txt variant="headline" numberOfLines={3}>
          {location.name}
        </Txt>
        <View style={styles.where}>
          {suburb ? (
            <Txt variant="footnote" color={color.labelSecondary} numberOfLines={1} style={styles.shrink}>
              {suburb}
            </Txt>
          ) : null}
          {distance ? (
            // Non-breaking spaces: a plain one at the start of this line is dropped on the web.
            <Txt variant="footnote" color={color.labelSecondary} numberOfLines={1} style={styles.keep}>
              {suburb ? `\u00a0·\u00a0${distance}` : distance}
            </Txt>
          ) : null}
          {isNew ? (
            <Txt variant="footnote" color={color.brand} numberOfLines={1} style={styles.keep}>
              {suburb || distance ? `\u00a0·\u00a0${NEW_ON_MAP}` : NEW_ON_MAP}
            </Txt>
          ) : null}
        </View>
        {/* What it costs, then what's known about it, from the left: at the right edge GymPal's button covered it. */}
        <View style={styles.foot}>
          {answer && (
            <View style={[styles.chip, styles.chipRow, { backgroundColor: tone.tint }]}>
              <Icon name={tone.icon} size={11} color={tone.ink} />
              <Txt variant="caption" color={tone.ink} style={styles.chipText} numberOfLines={1}>
                {tier.label}
              </Txt>
            </View>
          )}
          <View style={styles.words}>
            <View style={styles.facts}>
              {words.price && (
                <View style={styles.fact}>
                  <View style={styles.dot} />
                  <Txt variant="footnote" color={color.labelSecondary} style={styles.shrink}>
                    <Txt variant="subhead" color={words.price.confirmed ? color.label : color.labelSecondary} style={face('semibold')}>
                      {words.price.text}
                    </Txt>
                    {`\u00a0${whole(words.price.note)}`}
                  </Txt>
                </View>
              )}
              {words.rest.map((fact) => (
                <View key={fact} style={styles.fact}>
                  <View style={styles.dot} />
                  <Txt variant="footnote" color={color.labelSecondary} style={styles.shrink}>
                    {whole(fact)}
                  </Txt>
                </View>
              ))}
            </View>
          </View>
        </View>
      </View>
    </Pressable>
  );
}, drawsSame);

/** The room a fact's dot takes, with the gaps either side of it. */
const FACT_DOT = 13;

const styles = themed(() => StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingVertical: space[3],
    paddingHorizontal: space[3],
    borderRadius: 18,
  },
  thumb: {
    width: 62,
    height: 62,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    backgroundColor: color.fill,
  },
  tile: { alignItems: 'center', justifyContent: 'center' },
  middle: { flex: 1, minWidth: 0, gap: 2 },
  where: { flexDirection: 'row', minWidth: 0 },
  shrink: { flexShrink: 1 },
  keep: { flexShrink: 0 },
  chipRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  chip: {
    flexShrink: 1,
    paddingHorizontal: space[2],
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  chipText: face('semibold'),
  // The words drop under the answer when both don't fit (a narrow phone squeezed "Call first" to "C…").
  foot: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space[2], rowGap: 3, marginTop: 3 },
  // Each fact has its dot before it, and the first of every line has its dot cut off at the edge: with the dots in the
  // words, a line that broke ended on one ("A$18 to confirm ·").
  words: { flexShrink: 1, overflow: 'hidden' },
  facts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', marginLeft: -FACT_DOT },
  fact: { flexDirection: 'row', alignItems: 'center', maxWidth: '100%' },
  dot: { width: 2, height: 2, borderRadius: 1, marginLeft: 5, marginRight: FACT_DOT - 7, backgroundColor: color.labelSecondary },
}));
