/**
 * Meet in the middle: where each of you sets out from, and the gyms fair to
 * all of you (lib/meet.ts), each with GymGO's usual answer for the time you
 * pick. Two people free; up to five with Pro. Where you set out from isn't
 * kept or sent anywhere.
 */

import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { GymSearchResult } from '@gymgo/domain';
import { HeroMark } from '@/components/HeroMark';
import { Icon } from '@/components/Icon';
import { Pressable } from '@/components/motion';
import { PageScroll } from '@/components/PageScroll';
import { PlaceField } from '@/components/PlaceField';
import { useGlassRedraw } from '@/components/Redrawn';
import { ScreenOptions } from '@/components/ScreenOptions';
import { LiveLine, PrimaryButton, TIER_COLOUR, Txt } from '@/components/ui';
import { WhenPicker } from '@/components/WhenPicker';
import { shareLine, shareText } from '@/lib/actions';
import { useApp } from '@/lib/app-state';
import { TIER, accessLine, timeLabel } from '@/lib/copy';
import { haptic } from '@/lib/haptics';
import { FREE_PEOPLE, PRO_PEOPLE, TOO_FAR_KM, apart, isEven, meetGyms, middleOf, type MeetGym } from '@/lib/meet';
import { usePageTitle } from '@/lib/pageTitle';
import { cityNear, distanceLabel } from '@/lib/places';
import { YOUR_LOCATION, defaultVisit, moveTo, nowIn, type Whereabouts } from '@/lib/query';
import { resultsById } from '@/lib/results';
import { color, face, radius, shadow, space, themed } from '@/lib/theme';
import { visitDay } from '@/lib/visits';

const FIRST = 5;
const nameOf = (index: number, count: number) => (index === 0 ? 'You' : count === 2 ? 'Your friend' : `Friend ${index}`);
/** Short, for a line's end. */
const shortOf = (index: number, count: number) => (index === 0 ? 'You' : count === 2 ? 'Them' : `Friend ${index}`);

export default function MeetScreen() {
  useGlassRedraw();
  usePageTitle('Meet in the middle');
  const router = useRouter();
  const { data, filters, setFilters, prefs, billing, openPro } = useApp();
  const [people, setPeople] = useState<Array<Whereabouts | null>>([null, null]);
  const set = people.filter((where): where is Whereabouts => where !== null);
  const all = set.length === people.length;
  const zone = set[0]?.timezone ?? filters.timezone;
  const [picked, setPicked] = useState<{ date: string; minute: number } | null>(null);
  const when = picked ?? defaultVisit(new Date(), zone);
  const today = nowIn(zone).date;
  const [shown, setShown] = useState(FIRST);

  const points = useMemo(() => people.flatMap((where) => (where ? [where.centre] : [])), [people]);
  const far = apart(points);
  const found = useMemo(() => (all && far <= TOO_FAR_KM ? meetGyms(data.records.filter((record) => !record.location.isDemoData), points, 30) : []), [all, far, data.records, points]);
  const results = useMemo(() => {
    if (found.length === 0 || !set[0]) return new Map<string, GymSearchResult>();
    // The usual answer for each, at the time you'd go; none of your other filters.
    const plain = { ...moveTo(filters, set[0]), visitDate: when.date, visitMinuteOfDay: when.minute, budgetMinor: null, equipment: [], hours: null, access: [] };
    return resultsById(plain, data.records, new Date(), data.ratings, found.map((gym) => gym.record.location.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [found, when.date, when.minute, data.records, data.ratings]);
  // What can't work then goes last, still there to see why.
  const sorted = useMemo(() => [...found].sort((a, b) => Number(results.get(a.record.location.id)?.tier === 'ruled_out') - Number(results.get(b.record.location.id)?.tier === 'ruled_out')), [found, results]);

  const change = (at: number, where: Whereabouts | null) => {
    setPeople((now) => now.map((each, k) => (k === at ? where : each)));
    setShown(FIRST);
  };
  const more = () => {
    if (people.length >= FREE_PEOPLE && !billing.isPro) return openPro('meet');
    haptic.select();
    setPeople((now) => [...now, null]);
  };
  const searchMiddle = () => {
    const centre = middleOf(points);
    const city = cityNear(centre);
    setFilters((now) => moveTo(now, { centre, placeName: 'halfway', timezone: city?.timezone ?? set[0]!.timezone, countryCode: city?.country ?? set[0]!.countryCode }));
    router.navigate('/explore');
  };
  return (
    <PageScroll style={styles.page} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <ScreenOptions options={{ title: 'Meet in the middle' }} />
      <Txt variant="subhead" color={color.labelSecondary} style={styles.intro}>
        Say where each of you sets out from, and see the gyms that are fair to everyone.
      </Txt>
      <View style={styles.card}>
        {people.map((where, at) => (
          <PlaceField
            key={at}
            focusKey={`meet-${at}`}
            label={nameOf(at, people.length)}
            where={where}
            onChange={(next) => change(at, next)}
            country={prefs.country}
            canLocate={at === 0}
            onRemove={at >= 2 ? () => setPeople((now) => now.filter((_, k) => k !== at)) : undefined}
          />
        ))}
        {people.length < PRO_PEOPLE && (
          <Pressable onPress={more} accessibilityRole="button" accessibilityLabel={billing.isPro ? 'Add another friend' : 'Add another friend, with GymGO Pro'} style={({ pressed }) => [styles.add, pressed && { opacity: 0.6 }]}>
            <Icon name={billing.isPro ? 'plus' : 'crown'} size={15} color={color.brand} />
            <Txt variant="subhead" color={color.brand} style={face('semibold')}>
              Add another friend
            </Txt>
          </Pressable>
        )}
      </View>

      {all && far > TOO_FAR_KM && (
        <View style={styles.empty}>
          <HeroMark icon="map" />
          <Txt variant="title2" accessibilityRole="header" level={2} style={styles.centre}>
            {`You’re ${distanceLabel(far, set[0]!.countryCode)} apart`}
          </Txt>
          <Txt variant="subhead" color={color.labelSecondary} style={styles.centre}>
            Too far for a gym halfway to suit either of you. One of you could plan a trip.
          </Txt>
          <PrimaryButton label="Plan a trip" icon="globe" tone="quiet" onPress={() => router.push('/trips')} />
        </View>
      )}

      {all && far <= TOO_FAR_KM && (
        <>
          <View style={styles.card}>
            <WhenPicker today={today} date={when.date} minute={when.minute} onChange={(date, minute) => setPicked({ date, minute })} />
          </View>
          {sorted.length === 0 ? (
            <View style={styles.empty}>
              <HeroMark icon="search" />
              <Txt variant="title2" accessibilityRole="header" level={2} style={styles.centre}>
                No gyms on GymGO’s map there yet
              </Txt>
              <Txt variant="subhead" color={color.labelSecondary} style={styles.centre}>
                Open the map halfway between you and search that area.
              </Txt>
              <PrimaryButton label="Open the map halfway" icon="map" tone="quiet" onPress={searchMiddle} />
            </View>
          ) : (
            <>
              <Txt variant="section" color={color.labelSecondary} accessibilityRole="header" level={2} style={styles.heading}>
                Fairest first
              </Txt>
              {sorted.slice(0, shown).map((gym) => (
                <MeetCard
                  key={gym.record.location.id}
                  gym={gym}
                  result={results.get(gym.record.location.id) ?? null}
                  minute={when.minute}
                  country={set[0]!.countryCode}
                  onOpen={() => router.push({ pathname: '/gym/[id]', params: { id: gym.record.location.id } })}
                  onPlan={() => router.push({ pathname: '/visits/[id]', params: { id: 'new', gym: gym.record.location.id, date: when.date, minute: String(when.minute) } })}
                  message={shareWords(gym, people, `${visitDay(when.date, today)}, ${timeLabel(when.minute)}`)}
                />
              ))}
              {sorted.length > shown && <PrimaryButton label="Show more" tone="quiet" onPress={() => setShown((now) => now + 10)} />}
              <Txt variant="footnote" color={color.labelSecondary} style={styles.foot}>
                Distances are in a straight line, so check the trip in your maps app. Where you set out from isn’t kept or sent anywhere.
              </Txt>
            </>
          )}
        </>
      )}
    </PageScroll>
  );
}

/** To send to the friend. Your own location is never in it: only a place you typed. */
function shareWords(gym: MeetGym, people: ReadonlyArray<Whereabouts | null>, when: string): string {
  const { name, address, countryCode } = { name: gym.record.location.name, address: gym.record.location.address, countryCode: gym.record.location.address.countryCode };
  const trips = people.flatMap((where, k) => (where && where.placeName !== YOUR_LOCATION ? [`${distanceLabel(gym.km[k]!, countryCode)} from ${where.placeName}`] : []));
  return [`Train together? ${name}, ${[address.line1, address.suburb].filter(Boolean).join(', ')}.`, `${when}.`, trips.length ? `${trips.join(', ')}.` : '', `https://gymgo.site/gym/${encodeURIComponent(gym.record.location.id)}`].filter(Boolean).join(' ');
}

function MeetCard({ gym, result, minute, country, onOpen, onPlan, message }: { gym: MeetGym; result: GymSearchResult | null; minute: number; country: string; onOpen: () => void; onPlan: () => void; message: string }) {
  const [said, setSaid] = useState<string | null>(null);
  const { location } = gym.record;
  const count = gym.km.length;
  const two = count === 2;
  const tone = result ? TIER_COLOUR[result.tier] : null;
  const trips = gym.km.map((km, k) => `${shortOf(k, count)} ${distanceLabel(km, country)}`);
  const fair = isEven(gym) ? 'About even' : `${distanceLabel(gym.gap, country)} further for ${gym.km.indexOf(gym.longest) === 0 ? 'you' : two ? 'them' : `friend ${gym.km.indexOf(gym.longest)}`}`;
  // Where the gym sits between you, as a share of the way from you to them.
  const share = two ? gym.km[0]! / Math.max(0.01, gym.km[0]! + gym.km[1]!) : 0.5;
  return (
    <View style={styles.gym}>
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`${location.name}, ${location.address.suburb}. ${trips.join(', ')}. ${fair}.${result ? ` ${TIER[result.tier].label}` : ''}. Open the gym`}
        style={({ pressed }) => [styles.gymHead, pressed && { opacity: 0.6 }]}
      >
        <View style={styles.flex}>
          <Txt variant="headline">{location.name}</Txt>
          <Txt variant="footnote" color={color.labelSecondary}>
            {[location.address.suburb, fair].filter(Boolean).join(' · ')}
          </Txt>
        </View>
        <Icon name="chevron" size={13} color={color.labelTertiary} />
      </Pressable>
      {two ? (
        <View style={styles.between} aria-hidden>
          <View style={styles.line}>
            <View style={styles.rail} />
            <View style={[styles.dot, styles.dotEnd, { left: 0 }]} />
            <View style={[styles.dot, styles.dotEnd, { right: 0 }]} />
            <View style={[styles.gymDot, { left: `${Math.min(94, Math.max(6, share * 100))}%` }]}>
              <Icon name="workout" size={12} color={color.onBrand} />
            </View>
          </View>
          <View style={styles.ends}>
            {trips.map((trip) => (
              <Txt key={trip} variant="footnote" style={face('medium')}>
                {trip}
              </Txt>
            ))}
          </View>
        </View>
      ) : (
        <View style={styles.bars} aria-hidden>
          {gym.km.map((km, k) => (
            <View key={k} style={styles.bar}>
              <Txt variant="footnote" color={color.labelSecondary} style={styles.barName}>
                {shortOf(k, count)}
              </Txt>
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { width: `${Math.max(3, (km / Math.max(0.01, gym.longest)) * 100)}%` }]} />
              </View>
              <Txt variant="footnote" style={styles.barKm}>
                {distanceLabel(km, country)}
              </Txt>
            </View>
          ))}
        </View>
      )}
      {result && tone && (
        <View style={styles.answer}>
          <Icon name={tone.icon} size={14} color={tone.ink} />
          <Txt variant="footnote" color={tone.ink} style={[face('semibold'), styles.flex]}>
            {`${TIER[result.tier].label} · ${accessLine(result.access.verdict, minute)}`}
          </Txt>
        </View>
      )}
      <View style={styles.actions}>
        <View style={styles.flex}>
          <PrimaryButton label="Plan it" icon="calendar" tone="quiet" onPress={onPlan} />
        </View>
        <View style={styles.flex}>
          <PrimaryButton label="Send" icon="share" tone="quiet" onPress={() => void shareText(message, location.name).then((outcome) => setSaid(shareLine(outcome)))} />
        </View>
      </View>
      <LiveLine>
        {said && (
          <Txt variant="footnote" color={color.labelSecondary}>
            {said}
          </Txt>
        )}
      </LiveLine>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  page: { flex: 1, backgroundColor: color.groupedBackground },
  content: { padding: space[4], gap: space[4], paddingBottom: space[8], width: '100%', maxWidth: 560, alignSelf: 'center' },
  intro: { paddingHorizontal: space[1] },
  flex: { flex: 1, minWidth: 0 },
  centre: { textAlign: 'center' },
  card: { gap: space[4], padding: space[4], borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: color.plate, ...shadow.plate },
  add: { flexDirection: 'row', alignItems: 'center', gap: space[2], minHeight: 36, alignSelf: 'flex-start' },
  empty: { alignItems: 'center', gap: space[3], paddingVertical: space[5], paddingHorizontal: space[3] },
  heading: { marginLeft: space[4], marginBottom: -space[2] },
  foot: { paddingHorizontal: space[3] },
  gym: { gap: space[3], padding: space[4], borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: color.plate, ...shadow.plate },
  gymHead: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  between: { gap: space[2] },
  line: { height: 24, justifyContent: 'center', marginHorizontal: 2 },
  rail: { height: 2, borderRadius: 1, backgroundColor: color.fill },
  dot: { position: 'absolute', top: 8, width: 8, height: 8, borderRadius: 4 },
  dotEnd: { backgroundColor: color.labelTertiary },
  gymDot: { position: 'absolute', top: 0, width: 24, height: 24, marginLeft: -12, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: color.brandFill },
  ends: { flexDirection: 'row', justifyContent: 'space-between', gap: space[3] },
  bars: { gap: 6 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  barName: { width: 60 },
  barTrack: { flex: 1, height: 6, borderRadius: 3, backgroundColor: color.fill, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3, backgroundColor: color.brand },
  barKm: { minWidth: 56, textAlign: 'right', fontVariant: ['tabular-nums'] },
  answer: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  actions: { flexDirection: 'row', gap: space[2] },
}));
