/**
 * A gym's own page, pushed on top of the tabs the way iOS apps open a
 * detail screen: back button (and swipe back) top left; share, compare and
 * save top right; the same card as the map shows, with room to breathe.
 *
 * Its verdict comes from the current search (time, budget, what you need),
 * so it always agrees with the map and the lists.
 */

import { useLocalSearchParams, useRouter } from 'expo-router';
import { startTransition, useEffect, useMemo, useOptimistic, useRef, useState } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View, type ViewInstance } from 'react-native';
import { MOVE_CURVE, Pressable, damp, useArrival } from '@/components/motion';
import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated';
import { LogoPlate, useGymMark } from '@/components/BrandLogo';
import { useGlassLevel } from '@/components/Glass';
import { GoogleEmbed } from '@/components/GoogleEmbed';
import { GoogleModal } from '@/components/GoogleModal';
import { GoogleSection, useGooglePlace } from '@/components/GoogleSection';
import { GooglePhotos } from '@/components/GooglePage';
import { Icon, type IconName } from '@/components/Icon';
import { HeroMark } from '@/components/HeroMark';
import { MemberAccess } from '@/components/MemberAccess';
import { MemberKit } from '@/components/MemberKit';
import { MemberPrices } from '@/components/MemberPrices';
import { MemberStatus, StatusWarning } from '@/components/MemberStatus';
import { GymPhotos, PhotoHero, PhotoRow } from '@/components/PhotoHero';
import { useGlassRedraw } from '@/components/Redrawn';
import { demoPicture } from '@/lib/gymPicture';
import { PlaceCard, TRAINING } from '@/components/PlaceCard';
import { GymNotes } from '@/components/GymNotes';
import { CollectCard } from '@/components/CollectCard';
import { MemberBusy } from '@/components/MemberBusy';
import { DayPass } from '@/components/DayPass';
import { GymOwner } from '@/components/GymOwner';
import { Elsewhere, ReviewsSection } from '@/components/ReviewsSection';
import { WorkoutFit } from '@/components/WorkoutFit';
import { ClassTimetable } from '@/components/ClassTimetable';
import { Fold, LinkRow, NoPhoto, PrimaryButton, Txt } from '@/components/ui';
import { GymPageSkeleton } from '@/components/Skeleton';
import { slideAway, slides } from '@/components/stackSlide';
import { shareGym } from '@/lib/actions';
import { googleStreetViewEmbedUrl } from '@/lib/present';
import { useApp } from '@/lib/app-state';
import type { AccountWho } from '@/lib/useAccount';
import { useAlwaysShowGoogle } from '@/lib/googleConsent';
import { NEW_ON_MAP, isNewOnMap } from '@/lib/newOnMap';
import { haptic } from '@/lib/haptics';
import { gymDistanceLine } from '@/lib/copy';
import { resultFor } from '@/lib/results';
import type { GymLocation, GymRecord } from '@gymgo/domain';
import { HEADER_EDGE, PAGE_COLUMN, color, radius, shadow, space, themed } from '@/lib/theme';
import { usePageTitle } from '@/lib/pageTitle';
import { PageScroll } from '@/components/PageScroll';
import { ScreenOptions } from '@/components/ScreenOptions';
import { FullVersionNote } from '@/components/FullVersionNote';
import { LIMITED } from '@/lib/limited';

/** The pop-up growing into the page: the page rises from where the pop-up sat, still when Reduce Motion is on. */
const EXPAND_IN =
  Platform.OS === 'web'
    ? FadeInDown.duration(280).easing(MOVE_CURVE).reduceMotion(ReduceMotion.System)
    : FadeInDown.springify().damping(damp(1, 260, 1)).stiffness(260).withInitialValues({ opacity: 0, transform: [{ translateY: 60 }] }).reduceMotion(ReduceMotion.System);

/** How far down the page its name has gone under the bar. */
const NAME_GONE = 120;
/** What the back button and the three on the right take of the bar, with the gaps round them. */
const HEADER_TAKEN = 268;

export default function GymPage() {
  useGlassRedraw();
  // `from=map`: opened full screen from the map's pop-up, so it opens with
  // a zoom and its top-left button shrinks it back onto the map.
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const fromMap = from === 'map';
  const { data, account, filters, addRecent, requestExplore, compare, toggleCompare, prefsReady, billing, openPro } = useApp();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [googleOpen, setGoogleOpen] = useState(false);
  const shrink = useRef<ViewInstance>(null);
  // Its name moves up into the bar once the one on the page has scrolled away.
  const [named, setNamed] = useState(false);

  const asOf = useMemo(() => new Date(), [filters, data.records]);
  const result = useMemo(() => resultFor(filters, data.records, id, asOf, data.ratings), [id, filters, data.records, asOf, data.ratings]);
  usePageTitle(result?.record.location.name ?? 'Gym');

  const place = useGooglePlace(result?.record);
  // Chosen once, on any of Google's parts: open here without asking again.
  const alwaysGoogle = useAlwaysShowGoogle();
  const googlePhotos = Boolean(place && place.photos.length > 0);

  useEffect(() => {
    if (id) addRecent(id);
  }, [id, addRecent]);

  // A gym found by searching an area isn't in the app's own data: opened
  // from a link, it's fetched first. "Not found" only once that's failed.
  const [looking, setLooking] = useState(true);
  const { ensureGyms } = data;
  const known = Boolean(result);
  useEffect(() => {
    if (!id || known) return;
    let live = true;
    setLooking(true);
    void ensureGyms([id]).finally(() => {
      if (live) setLooking(false);
    });
    return () => {
      live = false;
    };
  }, [id, known, ensureGyms]);

  // Its distance and the answer for your visit are worked out from your
  // settings, so a link opened cold waits the moment it takes to read them.
  const waiting = !prefsReady || (!result && looking);
  // Once found, the page fades in where its skeleton was.
  const arrival = useArrival(waiting);
  // The page under its top bar, drawn again only for what it shows: saving the gym, or adding it to Compare, in the
  // bar drew all of it again (some 760 parts) before the button could answer, about a fifth of a second on a slower
  // phone. Its parts ask your account only who you are, so your saved gyms changing doesn't reach them; and the
  // Liquid Glass level, which the page drawing again carried to its cards (useGlassRedraw), is followed here.
  const cardWidth = Math.min(width, PAGE_COLUMN);
  const who = useMemo<AccountWho>(() => ({ state: account.state, token: account.token, account: account.account }), [account.state, account.token, account.account]);
  const glassNow = useGlassLevel();
  const { visitMinuteOfDay, visitDate, placeName } = filters;
  const isPro = billing.isPro;
  const { ratingsRead } = data;
  const page = useMemo(() => {
    if (!result) return null;
    const location = result.record.location;
    const subtitle = [TRAINING[location.trainingTypes[0] ?? 'full_gym'] ?? 'Gym', location.address.suburb, result.distanceKm !== null ? gymDistanceLine(result.distanceKm, location.address.countryCode, placeName) : null, isNewOnMap(location) ? NEW_ON_MAP : null]
      .filter(Boolean)
      .join(' · ');

    // Street View or Google's photos, as a row of the place's details. Nothing from Google loads until it's opened,
    // and it says first who it comes from (see lib/googleConsent.ts).
    const fromGoogle = location.isDemoData ? null : (
      // Drawn afresh once the setting has been read, a moment after the page.
      <Fold key={String(alwaysGoogle)} icon="eye" title={googlePhotos ? 'Photos on Google' : 'Street View'} summary="From Google, which sees your IP address" initiallyOpen={alwaysGoogle}>
        {googlePhotos ? (
          <GooglePhotos photos={place!.photos} width={cardWidth - space[4] * 4} />
        ) : (
          <GoogleEmbed
            url={googleStreetViewEmbedUrl(result.record)}
            height={220}
            what="Street View"
            caption={
              <Txt variant="caption" color={color.labelSecondary}>
                Google Street View near the gym. It may not show the entrance.
              </Txt>
            }
          />
        )}
      </Fold>
    );
    const onMap = (
      <LinkRow
        icon="map"
        title="Show on the map"
        onPress={() => {
          requestExplore({ gymId: location.id });
          router.navigate('/explore');
        }}
      />
    );

    const card = (
      <PlaceCard
        result={result}
        visitMinute={visitMinuteOfDay}
        visitDate={visitDate}
        saveAndShareElsewhere
        onOpenGoogle={() => setGoogleOpen(true)}
        onOpenWorkout={() => router.push({ pathname: '/workout/[id]', params: { id: location.id } })}
        asOf={asOf}
        reviewsKnown={ratingsRead}
        photos={LIMITED ? null : <PhotoHero width={cardWidth} />}
        place={
          <>
            {onMap}
            {!LIMITED && <PhotoRow width={cardWidth} />}
            {fromGoogle}
          </>
        }
        memberKit={LIMITED ? null : (
          <MemberKit
            gymId={location.id}
            isDemo={location.isDemoData}
            account={who}
            inSheet={false}
            onSignIn={() => router.push('/sign-in')}
          />
        )}
        classes={
          result.record.classes && result.record.classes.classes.length > 0
            ? {
                node: <ClassTimetable timetable={result.record.classes} today={new Date().getDay()} />,
                summary: `${result.record.classes.classes.length} a week, from the gym`,
              }
            : null
        }
        workoutFit={LIMITED || location.isDemoData ? null : <WorkoutFit record={result.record} account={who} onSignIn={() => router.push('/sign-in')} />}
        statusWarning={LIMITED ? null : <StatusWarning gymId={location.id} isDemo={location.isDemoData} token={who.state === 'signed_in' ? who.token : null} />}
        memberStatus={LIMITED ? null : <MemberStatus gymId={location.id} isDemo={location.isDemoData} account={who} onSignIn={() => router.push('/sign-in')} />}
        memberAccess={LIMITED ? null : (
          <MemberAccess gymId={location.id} isDemo={location.isDemoData} account={who} onSignIn={() => router.push('/sign-in')} />
        )}
        memberPrices={LIMITED ? null : (
          <MemberPrices
            gymId={location.id}
            isDemo={location.isDemoData}
            country={location.address.countryCode}
            account={who}
            inSheet={false}
            onSignIn={() => router.push('/sign-in')}
          />
        )}
        reviews={LIMITED ? (
          <View style={styles.limitedReviews}>
            <FullVersionNote what="GymGO’s own reviews" />
            {!location.isDemoData && <Elsewhere record={result.record} live />}
          </View>
        ) : <ReviewsSection gymId={location.id} record={result.record} account={who} inSheet={false} onSignIn={() => router.push('/sign-in')} />}
        notes={LIMITED ? null : location.isDemoData ? null : <GymNotes gymId={location.id} isPro={isPro} inSheet={false} onPro={() => openPro('notes')} />}
        collect={location.isDemoData ? null : <CollectCard record={result.record} onOpenCollection={() => router.push('/collection')} />}
        dayPass={
          location.isDemoData ? null : (
            <>
              <View style={styles.plan}>
                <LinkRow icon="calendar" title="Plan a visit" detail="Pick a day, note what they say, add it to your calendar" onPress={() => router.push({ pathname: '/visits/[id]', params: { id: 'new', gym: location.id } })} />
              </View>
              {!LIMITED && <DayPass gymId={location.id} timezone={location.timezone} account={who} onSignIn={() => router.push('/sign-in')} />}
            </>
          )
        }
        busy={LIMITED || location.isDemoData ? null : <MemberBusy location={location} account={who} onSignIn={() => router.push('/sign-in')} />}
        owner={LIMITED || location.isDemoData ? null : <GymOwner record={result.record} account={who} onSignIn={() => router.push('/sign-in')} />}
      />
    );

    return (
      <PageScroll
        style={styles.page}
        contentContainerStyle={styles.content}
        onScroll={(event) => setNamed(event.nativeEvent.contentOffset.y > NAME_GONE)}
      >
        <Animated.View entering={fromMap ? (slides() ? undefined : EXPAND_IN) : arrival} style={[styles.column, { width: cardWidth }]}>
          <View style={styles.title}>
            <GymFace location={location} />
            <Txt variant="largeTitle" accessibilityRole="header" level={1}>
              {location.name}
            </Txt>
            <Txt variant="subhead" color={color.labelSecondary}>
              {subtitle}
            </Txt>
          </View>
          <GymPhotos gymId={location.id} isDemo={location.isDemoData} website={location.website} account={who} onSignIn={() => router.push('/sign-in')}>
            {card}
          </GymPhotos>
          <GoogleSection place={place} photosAbove={googlePhotos} />
        </Animated.View>
      </PageScroll>
    );
    // The glass level too: a change of it alone draws the page again in place (useGlassRedraw), not afresh.
  }, [result, fromMap, arrival, cardWidth, visitMinuteOfDay, visitDate, placeName, asOf, ratingsRead, place, googlePhotos, who, isPro, openPro, router, requestExplore, glassNow, alwaysGoogle]);

  if (waiting) {
    return (
      <>
        <ScreenOptions options={{ title: 'Gym' }} />
        <GymPageSkeleton />
      </>
    );
  }

  if (!result) {
    return (
      <View style={styles.missing}>
        <ScreenOptions options={{ title: 'Gym' }} />
        <HeroMark icon="search" />
        {/* The limited version has only its built-in gyms to look in: a link from the full version may be to one it lacks. */}
        <Txt variant="title2" style={styles.center}>
          {LIMITED ? 'This gym isn’t in this version' : 'This gym isn’t in GymGO'}
        </Txt>
        <Txt variant="subhead" color={color.labelSecondary} style={styles.center}>
          {LIMITED
            ? 'It isn’t among the gyms built in here. The link may be to one found on the full version, or an old one. Search the map for it.'
            : 'The link may be old, or the gym taken off GymGO. Search the map for it.'}
        </Txt>
        {/* What the words suggest: the map. Back did nothing from a shared link, with nowhere to go back to. */}
        <PrimaryButton label="Search the map" icon="map" onPress={() => router.replace('/explore')} />
      </View>
    );
  }

  const location = result.record.location;
  const saved = account.saved.includes(location.id);
  const comparing = compare.includes(location.id);

  return (
    <>
      <ScreenOptions
        options={{
          title: named ? location.name : '',
          // Beside the back button, cut short before the buttons on the right: centred, a long name ran under them.
          headerTitleAlign: 'left',
          ...(Platform.OS === 'web' && named
            ? {
                headerTitle: () => (
                  <Txt variant="headline" numberOfLines={1} aria-hidden style={{ maxWidth: Math.max(72, width - HEADER_TAKEN) }}>
                    {location.name}
                  </Txt>
                ),
              }
            : null),
          ...(fromMap
            ? {
                headerLeft: () => (
                  <View ref={shrink} style={styles.headerLeft}>
                    <HeaderButton
                      icon="collapse"
                      label="Back to the map"
                      onPress={() => {
                        // Back to the map with this gym's pop-up open, however the page was reached.
                        requestExplore({ gymId: location.id });
                        slideAway(shrink.current, () => router.navigate('/explore'));
                      }}
                    />
                  </View>
                ),
              }
            : null),
          headerRight: () => (
            <View style={styles.headerButtons}>
              {!location.isDemoData && <ShareButton record={result.record} />}
              <HeaderToggle
                on={comparing}
                icon={() => 'compare'}
                label={(on) => (on ? 'Remove from Compare' : 'Add to Compare')}
                onToggle={() => toggleCompare(location.id)}
              />
              <HeaderToggle
                on={saved}
                icon={(on) => (on ? 'saved' : 'save')}
                label={(on) => (on ? 'Remove from Saved' : 'Save')}
                onToggle={(turningOn) => {
                  if (turningOn) haptic.success();
                  account.toggleSave(location.id);
                }}
              />
            </View>
          ),
        }}
      />
      {page}
      <GoogleModal record={googleOpen ? result.record : undefined} onClose={() => setGoogleOpen(false)} />
    </>
  );
}

/**
 * Compare or Save, in the header: it changes under your finger at once (useOptimistic) and the change follows as a
 * transition React can pause, as what it changes is the whole app's and redraws most of it (up to a fifth of a second
 * before the button changed, with the CPU slowed).
 */
function HeaderToggle({
  on,
  icon,
  label,
  onToggle,
}: {
  on: boolean;
  icon: (on: boolean) => IconName;
  label: (on: boolean) => string;
  onToggle: (turningOn: boolean) => void;
}) {
  const [onNow, show] = useOptimistic(on);
  return (
    <HeaderButton
      icon={icon(onNow)}
      label={label(onNow)}
      on={onNow}
      onPress={() =>
        startTransition(() => {
          show(!onNow);
          onToggle(!onNow);
        })
      }
    />
  );
}

function HeaderButton({ icon, label, onPress, on = false }: { icon: IconName; label: string; onPress: () => void; on?: boolean }) {
  return (
    <Pressable
      onPress={() => {
        haptic.select();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: on }}
      hitSlop={8}
      style={({ pressed }) => [styles.headerButton, pressed && { opacity: 0.6 }]}
    >
      <Icon name={icon} size={19} color={on ? color.brand : Platform.OS === 'ios' ? color.label : color.brand} />
    </Pressable>
  );
}

/**
 * Share, in the header. In a browser with no share sheet (most on a
 * computer) the gym is copied instead, and the button says so for a moment
 * with a tick, as there's nowhere else on the page to say it.
 */
function ShareButton({ record }: { record: GymRecord }) {
  const [said, setSaid] = useState<'copied' | 'failed' | null>(null);
  useEffect(() => {
    if (!said) return;
    const timer = setTimeout(() => setSaid(null), 2500);
    return () => clearTimeout(timer);
  }, [said]);
  return (
    <HeaderButton
      icon={said === 'copied' ? 'check' : 'share'}
      label={said === 'copied' ? 'Copied, ready to paste' : said === 'failed' ? 'Sharing isn’t available here' : 'Share'}
      onPress={() =>
        void shareGym(record).then((outcome) => {
          if (outcome === 'copied' || outcome === 'failed') setSaid(outcome);
        })
      }
    />
  );
}

/**
 * The gym's own logo when GymGO has it; its initials otherwise, so every
 * gym's page has a face. A demo gym's illustration, just below, is its face
 * already: initials over it looked like a placeholder left in.
 */
function GymFace({ location }: { location: GymLocation }) {
  const mark = useGymMark(location);
  if (mark) return <LogoPlate location={location} />;
  if (demoPicture(location)) return null;
  return <NoPhoto compact name={location.name} style={styles.monogram} />;
}

const styles = themed(() => StyleSheet.create({
  page: { flex: 1, backgroundColor: color.groupedBackground },
  content: { alignItems: 'center', paddingBottom: space[8] },
  column: { maxWidth: '100%' },
  title: { gap: 2, paddingHorizontal: space[4], paddingTop: space[2], paddingBottom: space[3] },
  monogram: { width: 52, height: 52, borderRadius: radius.lg, borderCurve: 'continuous', marginBottom: space[2] },
  limitedReviews: { gap: space[2] },
  plan: { borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: color.plate, overflow: 'hidden', ...shadow.plate },
  // The last icon's own padding (4) plus this puts its edge where the back arrow's is on the left.
  // Each button 44 points square (Apple's default target; hitSlop doesn't reach a browser), side by side, so the icons sit as far apart as before.
  headerButtons: { flexDirection: 'row', alignItems: 'center', paddingRight: Math.max(0, HEADER_EDGE - 12) },
  headerButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerLeft: { paddingLeft: Math.max(space[1], HEADER_EDGE - 4) },
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space[3], padding: space[6], backgroundColor: color.groupedBackground },
  center: { textAlign: 'center' },
}));
