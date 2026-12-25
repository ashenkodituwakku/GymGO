/**
 * "Collect this gym" on a gym's page. At the gym, tap I'm here: GymGO takes
 * one location fix, compares it with the gym's map position on the phone,
 * and adds the gym to your collection (or a visit, once a day). Your
 * position is never sent or kept. Collected, the card shows the gym's tier
 * and how far the next one is.
 *
 * The dev Pro account on a local server (GYMGO_DEV_PRO=on) can collect from
 * anywhere, to try the collection without going to gyms. The server marks
 * only that account, and never makes it on a hosted GymGO.
 */

import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import type { GymRecord } from '@gymgo/domain';
import { useApp } from '@/lib/app-state';
import { TIERS, checkIn, collectionStats, localDay, tierFor } from '@/lib/collection';
import { cardFor, cardName, rarityLabel, rarityRank, rollFor, type Rarity } from '@/lib/rarity';
import { focusFromCode, focusKeyWhenDrawn } from '@/lib/focusNext';
import { haptic } from '@/lib/haptics';
import { currentFix, type Fix } from '@/lib/location';
import { distanceLabel } from '@/lib/places';
import { color, face, radius, shadow, space, themed } from '@/lib/theme';
import { useCollection } from '@/lib/useCollection';
import { CardReveal, type Pull } from './CardReveal';
import { playSound } from '@/lib/sounds';
import { SetReward } from './SetCard';
import { setsFinished, type GymSet } from '@/lib/sets';
import { GymScan, type ScanPhase } from './GymScan';
import { TIER_METAL } from './GemCard';
import { Icon } from './Icon';
import { CardShapeIcon } from './CardShapeIcon';
import { FADE_IN, FADE_OUT, GLIDE, POP_IN, Pressable, Pressy } from './motion';
import { stackHover } from './craft';
import { GroupLine, PrimaryButton, Txt } from './ui';

/** The scan stays up at least this long, so an instant answer still reads as a check. */
const MIN_SCAN_MS = 1400;
const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

type Step =
  | { kind: 'idle' }
  | { kind: 'checking' }
  | { kind: 'problem'; text: string }
  | { kind: 'collected'; fresh: 'new' | 'visit' | 'again-today'; rolled: Rarity | null; finished: GymSet[] };

export function CollectCard({ record, onOpenCollection }: { record: GymRecord; onOpenCollection: () => void }) {
  const { gyms, collect } = useCollection();
  const { account, data } = useApp();
  const [pull, setPull] = useState<Pull | null>(null);
  // The local dev account skips the "are you there?" check.
  const anywhere = account.account?.devTools === true;
  const [step, setStep] = useState<Step>({ kind: 'idle' });
  const [scan, setScan] = useState<ScanPhase | null>(null);
  const location = record.location;
  const mine = gyms[location.id];
  const visits = mine?.days.length ?? 0;
  // While the check runs its button gives way to the scan, and in a browser focus went with it, to the page itself:
  // the buttons take it back when it's done (I'm here again, to retry, or Collection).
  const buttonsKey = `collect-${location.id}`;
  const tier = visits ? tierFor(visits) : null;

  const add = () => {
    const before = mine ? cardFor(mine) : null;
    const result = collect({
      id: location.id,
      name: location.name,
      suburb: location.address.suburb,
      countryCode: location.address.countryCode,
      brand: location.brand ?? null,
      position: location.position,
    });
    haptic.success();
    const after = cardFor(result.entry);
    const today = result.entry.days[result.entry.days.length - 1]!;
    // A new gym can finish a suburb or city set: its reward card shows here.
    const finished = result.fresh === 'new' ? setsFinished(gyms, result.collection, data.listed) : [];
    setStep({ kind: 'collected', fresh: result.fresh, rolled: result.fresh === 'visit' ? rollFor(result.entry, today) : null, finished });
    // A finished set's fanfare, once the new card's own sound has had its moment.
    if (finished.length > 0) playSound('set-complete', 1800);
    // A new card, or a visit that rolled better than the card was: show it off.
    if (result.fresh === 'new') setPull({ entry: result.entry, upgradedFrom: null });
    else if (result.fresh === 'visit' && before && rarityRank(after.rarity) > rarityRank(before.rarity)) setPull({ entry: result.entry, upgradedFrom: before.rarity });
  };

  const tryCollect = async () => {
    // Trying again after "not there yet": ask the phone anew, not the position that said so.
    const again = step.kind === 'problem';
    setStep({ kind: 'checking' });
    setScan('locating');
    haptic.select();
    playSound('scan');
    const started = Date.now();
    const stop = (text: string) => {
      setScan(null);
      setStep({ kind: 'problem', text });
      focusKeyWhenDrawn(buttonsKey);
    };
    const fix = anywhere ? null : await currentFix(true, again);
    await pause(MIN_SCAN_MS - (Date.now() - started));
    if (fix === 'denied') return stop(`To collect this card, allow location once so we can check you’re at the gym. It stays on your ${Platform.OS === 'web' ? 'device' : 'phone'}.`);
    if (fix === 'off') return stop('To collect this card, turn on location in Profile → Settings so we can check you’re at the gym.');
    if (fix === 'unavailable') return stop('Couldn’t find your location. Move near a window or outside and try again.');
    setScan('checking');
    await pause(450);
    if (fix) {
      const where = checkIn(fix, location.position);
      if (where.kind === 'far') {
        haptic.warn();
        return stop(`You’re ${distanceLabel(where.metres / 1000, location.address.countryCode)} away. Collect it when you’re there.`);
      }
      if (where.kind === 'rough') {
        return stop(`Your location is only good to about ${distanceLabel(where.accuracyM / 1000, location.address.countryCode)} here, which isn’t precise enough to confirm you’re there. Try again in a moment.`);
      }
    }
    setScan('done');
    playSound('checkin');
    await pause(650);
    setScan(null);
    add();
    focusKeyWhenDrawn(buttonsKey);
  };

  const celebrate = step.kind === 'collected' && step.fresh !== 'again-today';
  const look = mine ? cardFor(mine) : null;
  const title =
    step.kind === 'collected' && step.fresh === 'new'
      ? 'Collected'
      : step.kind === 'collected' && step.fresh === 'visit'
        ? `Visit ${visits} logged`
        : mine
          ? 'In your collection'
          : 'Collect this gym';
  const detail = tier
    ? `${tier.label} · ${visits} visit${visits === 1 ? '' : 's'}${tier.next ? ` · ${tier.next.visits} more to ${tier.next.label}` : ''}`
    : anywhere
      ? 'Dev account: you can collect from anywhere for testing.'
      : 'At the gym? Check in to add it.';

  // Not collected and nothing going on (most gyms, most of the time): one row, with its button at the end.
  const slim = !mine && step.kind === 'idle' && !scan;
  const go = (
    <Pressable
      onPress={() => void tryCollect()}
      accessibilityRole="button"
      accessibilityLabel={anywhere ? 'Collect this gym' : 'I’m here: collect this gym'}
      hitSlop={8}
      style={({ pressed }) => [styles.here, pressed && { opacity: 0.7 }]}
    >
      <Txt variant="footnote" color={color.brandOnTint} style={face('semibold')}>
        {anywhere ? 'Collect' : 'I’m here'}
      </Txt>
    </Pressable>
  );

  return (
    <View>
      <GroupLine />
      <View style={styles.card}>
      <View style={styles.head}>
        <Animated.View
          key={celebrate ? 'pop' : 'still'}
          entering={celebrate ? POP_IN : undefined}
          style={[styles.medal, tier && { backgroundColor: TIER_METAL[tier.tier] }]}
        >
          <Icon name={tier ? 'trophy' : 'cards'} size={tier ? 17 : 20} color={tier ? color.onBrand : color.brand} />
        </Animated.View>
        <View style={styles.flex}>
          <Txt variant="headline">{title}</Txt>
          <Txt variant="footnote" color={color.labelSecondary}>
            {detail}
          </Txt>
        </View>
        {slim && go}
      </View>

      {look && (
        <Pressable
          onPress={() => setPull({ entry: mine!, upgradedFrom: null, viewing: true })}
          accessibilityRole="button"
          accessibilityLabel={`Your card: ${cardName(look)}. Show it`}
          style={styles.cardLine}
        >
          <CardShapeIcon rarity={look.rarity} height={22} />
          <Txt variant="subhead" style={[styles.flex, face('semibold')]}>
            {`${cardName(look)} card`}
          </Txt>
          <Txt variant="footnote" color={color.brand}>
            Show
          </Txt>
        </Pressable>
      )}
      {step.kind === 'collected' && step.rolled && look && step.rolled !== look.rarity && (
        <Txt variant="footnote" color={color.labelSecondary}>
          {`Today’s roll: ${rarityLabel(step.rolled)}. Your card keeps its best, ${rarityLabel(look.rarity)}.`}
        </Txt>
      )}
      {scan && (
        <Animated.View entering={FADE_IN} exiting={FADE_OUT} layout={GLIDE}>
          <GymScan phase={scan} gymName={location.name} />
        </Animated.View>
      )}
      {step.kind === 'problem' && (
        <Txt variant="footnote" color={color.maybeInk}>
          {step.text}
        </Txt>
      )}
      {anywhere && mine && step.kind !== 'collected' && (
        <Txt variant="footnote" color={color.labelSecondary}>
          Dev account: you can check in from anywhere.
        </Txt>
      )}
      {step.kind === 'collected' &&
        step.finished.map((set) => (
          <View key={set.key} style={styles.finished}>
            <Txt variant="subhead" color={color.brand} style={face('semibold')}>
              {`You’ve finished the ${set.name} ${set.kind} set`}
            </Txt>
            <SetReward set={set} fresh />
          </View>
        ))}
      {step.kind === 'collected' && step.fresh === 'again-today' && (
        <Txt variant="footnote" color={color.labelSecondary}>
          Already checked in here today. One visit a day counts.
        </Txt>
      )}

      {!slim && (
      <Animated.View layout={GLIDE} style={styles.buttons}>
        {!(step.kind === 'collected') && !scan && (
          <View style={styles.slot} {...focusFromCode(buttonsKey)}>
            <PrimaryButton
              // Short, so two buttons side by side fit on a phone without wrapping.
              label={step.kind === 'checking' ? 'Checking…' : mine ? 'Check in' : anywhere ? 'Collect' : 'I’m here'}
              icon={anywhere ? 'flask' : 'pin'}
              busy={step.kind === 'checking'}
              onPress={() => void tryCollect()}
            />
          </View>
        )}
        {(mine || step.kind === 'collected') && (
          <View style={styles.slot} {...focusFromCode(buttonsKey)}>
            <PrimaryButton label="Collection" icon="cards" tone="quiet" onPress={onOpenCollection} />
          </View>
        )}
      </Animated.View>
      )}
      </View>
      <CardReveal
        pull={pull}
        record={record}
        cover={data.covers[location.id] ?? null}
        onClose={() => {
          setPull(null);
          // Back to the card it was collected from (its Collection button), not the page itself, as the reveal goes.
          focusKeyWhenDrawn(buttonsKey);
        }}
        onOpenCollection={() => {
          setPull(null);
          onOpenCollection();
        }}
      />
    </View>
  );
}

/** Home's line about your collection, once it has a gym in it. */
export function CollectionStrip({ onPress, tile = false }: { onPress: () => void; /** A half-width tile beside another (Home, beside your week). */ tile?: boolean }) {
  const { gyms } = useCollection();
  const stats = collectionStats(gyms);
  if (stats.gyms === 0) return null;
  const metal = stats.topTier ? TIER_METAL[stats.topTier] : color.labelSecondary;
  const best = TIERS.find((item) => item.tier === stats.topTier)?.label;
  const line = `${stats.gyms} gym${stats.gyms === 1 ? '' : 's'} · ${stats.cities} cit${stats.cities === 1 ? 'y' : 'ies'} · ${stats.countries} countr${stats.countries === 1 ? 'y' : 'ies'}`;
  // Your three rarest cards, rarest last (in front of the stack); the rarest is the one named.
  const best3 = Object.values(gyms)
    .map((entry) => cardFor(entry).rarity)
    .sort((a, b) => rarityRank(a) - rarityRank(b))
    .slice(-3);
  const rarest: Rarity | null = best3.at(-1) ?? null;
  if (tile) {
    // The gyms collected big, then the cities and countries, and your rarest card; the icon is the best tier's metal.
    const places = `${stats.cities} cit${stats.cities === 1 ? 'y' : 'ies'} · ${stats.countries} countr${stats.countries === 1 ? 'y' : 'ies'}`;
    return (
      <Pressy
        onPress={() => {
          haptic.select();
          onPress();
        }}
        accessibilityRole="button"
        accessibilityLabel={`Your collection: ${line}${best ? `, best tier ${best}` : ''}${rarest ? `, best card ${rarityLabel(rarest)}` : ''}`}
        style={styles.tile}
      >
        <View style={styles.tileHead}>
          <Icon name="cards" size={20} color={metal} />
          <Icon name="chevron" size={12} color={color.labelTertiary} />
        </View>
        <View style={styles.tileFigure}>
          <Txt variant="title2">{String(stats.gyms)}</Txt>
          {/* Two lines before they shorten: in a half-width tile with the largest text, one line read "gyms coll…". */}
          <Txt variant="caption" color={color.labelSecondary} numberOfLines={2} style={styles.tileShrink}>
            {stats.gyms === 1 ? 'gym collected' : 'gyms collected'}
          </Txt>
        </View>
        <Txt variant="footnote" color={color.labelSecondary} numberOfLines={2}>
          {places}
        </Txt>
        {rarest && (
          <View style={styles.tileBest}>
            <CardStack rarities={best3} height={14} />
            <Txt variant="footnote" color={color.labelSecondary} numberOfLines={1} style={styles.tileShrink}>
              {/* The card's shape beside it says it's your best card (the label says so in words). */}
              {rarityLabel(rarest)}
            </Txt>
          </View>
        )}
      </Pressy>
    );
  }
  return (
    <Pressy
      onPress={() => {
        haptic.select();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={`Your collection: ${line}${best ? `, best ${best}` : ''}`}
      style={styles.strip}
    >
      <Icon name="cards" size={22} color={metal} />
      <View style={styles.flex}>
        <Txt variant="headline">Your collection</Txt>
        <Txt variant="footnote" color={color.labelSecondary} numberOfLines={1}>
          {line}
        </Txt>
      </View>
      <Icon name="chevron" size={14} color={color.labelTertiary} />
    </Pressy>
  );
}

/**
 * On Home, when your last known position puts you at a real gym you haven't
 * checked in at today: a nudge to collect it. Its page takes a fresh fix
 * before collecting, so an old position can't collect anything by itself.
 */
export function HereNudge({ here, records, onOpen }: { here: Fix | null; records: GymRecord[]; onOpen: (id: string) => void }) {
  const { gyms } = useCollection();
  if (!here) return null;
  const today = localDay(new Date());
  let best: { record: GymRecord; metres: number } | null = null;
  for (const record of records) {
    if (record.location.isDemoData) continue;
    const where = checkIn(here, record.location.position);
    if (where.kind !== 'here') continue;
    if (gyms[record.location.id]?.days.includes(today)) continue;
    if (!best || where.metres < best.metres) best = { record, metres: where.metres };
  }
  if (!best) return null;
  const { location } = best.record;
  const collected = Boolean(gyms[location.id]);
  return (
    <Pressy
      onPress={() => {
        haptic.select();
        onOpen(location.id);
      }}
      accessibilityRole="button"
      accessibilityLabel={`You’re at ${location.name}. ${collected ? 'Check in for today' : 'Collect it'}`}
      style={[styles.strip, styles.nudge]}
    >
      <Icon name="pin" size={22} color={color.brand} />
      <View style={styles.flex}>
        <Txt variant="headline" numberOfLines={1}>{`You’re at ${location.name}`}</Txt>
        <Txt variant="footnote" color={color.labelSecondary}>
          {collected ? 'Check in to count today’s visit' : 'Collect it for your collection'}
        </Txt>
      </View>
      <Icon name="chevron" size={14} color={color.labelTertiary} />
    </Pressy>
  );
}

/**
 * Your rarest cards as a small stack, the rarest in front: fanned a little,
 * and further, with a spring, under the mouse (craft.tsx).
 */
function CardStack({ rarities, height }: { rarities: Rarity[]; height: number }) {
  const width = (height * 120) / 160;
  return (
    // Room either side for the cards to fan into, so they never reach the words beside them.
    <View style={[styles.stack, { width: width + (rarities.length > 1 ? 16 : 0), height: height + 2 }]} {...(rarities.length > 1 ? stackHover() : null)}>
      {rarities.map((rarity, index) => (
        <View key={index} style={[styles.stackCard, { left: rarities.length > 1 ? 8 : 0 }]}>
          <CardShapeIcon rarity={rarity} height={height} />
        </View>
      ))}
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    // A row of the card about being there (PlaceCard).
    card: { gap: space[3], paddingHorizontal: space[4], paddingVertical: space[3] },
    here: { paddingHorizontal: space[3], paddingVertical: 6, borderRadius: radius.pill, backgroundColor: color.brandTint },
    head: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
    medal: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    flex: { flex: 1, gap: 2 },
    // Side by side where they fit; one above the other on a narrow phone, where "Check in" wrapped onto two lines.
    buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
    slot: { flexGrow: 1, flexBasis: 140, gap: 2 },
    strip: { flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[3], borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: color.plate, ...shadow.plate },
    tile: { flex: 1, minWidth: 0, gap: 2, padding: space[3], borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: color.plate, ...shadow.plate },
    tileHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space[1] },
    tileFigure: { flexDirection: 'row', alignItems: 'baseline', minWidth: 0 },
    // A margin, as a leading space between two texts is dropped in a browser.
    tileShrink: { flexShrink: 1, marginLeft: 4 },
    tileBest: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
    stack: { position: 'relative' },
    stackCard: { position: 'absolute', top: 1 },
    nudge: { borderWidth: 2, borderColor: color.brand },
    cardLine: { flexDirection: 'row', alignItems: 'center', gap: space[2], paddingVertical: 2 },
    finished: { gap: space[2] },
  }),
);
