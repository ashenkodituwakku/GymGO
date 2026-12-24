/**
 * Profile: your account, laid out like iOS Settings. Sign in or create an
 * account; see your saved and recent gyms; moderate if you're a moderator;
 * switch haptics; and read where GymGO's facts come from.
 */

import Constants from 'expo-constants';
import { LEGAL_VERSION, formatPlanPrice, type LegalDocId } from '@gymgo/domain';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Activity, Fragment, memo, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { AppBadge, Wordmark } from '@/components/BrandMark';
import { Icon } from '@/components/Icon';
import { ARRIVE_CURVE, FADE_IN, Pressy, useCalm } from '@/components/motion';
import { useGlassRedraw } from '@/components/Redrawn';
import { ServerAwayCard } from '@/components/ServerAwayCard';
import { OrDivider, SocialButtons, type TokenHandler } from '@/components/SocialSignIn';
import { Group, ROW, Row, TILE, TabScreen } from '@/components/ios';
import { GymPalMark } from '@/components/GymPal';
import { openGymPal } from '@/lib/gymPalBus';
import { PrimaryButton, Txt, LiveLine } from '@/components/ui';
import { ApiError, api } from '@/lib/api';
import { holdPendingSignIn } from '@/lib/ageGate';
import { setAlwaysShowGoogle, useAlwaysShowGoogle } from '@/lib/googleConsent';
import { COUNTS_REPS } from '@/components/RepCamera';
import { useApp } from '@/lib/app-state';
import { countryName } from '@/lib/country';
import { useThemeChoice } from '@/lib/themePrefs';
import { useCollection } from '@/lib/useCollection';
import { useTrainingLog } from '@/lib/useTraining';
import { BrandFill } from '@/components/BrandFill';
import { CAN_BUY_HERE, manageSubscription } from '@/lib/purchase';
import { color, face, radius, shadow, space, themed } from '@/lib/theme';
import { Avatar } from '@/components/Avatar';
import { haptic } from '@/lib/haptics';
import { usePageTitle } from '@/lib/pageTitle';
import { useLegalInfo } from '@/lib/legal';
import { LegalText } from '@/components/LegalText';
import { openPrivacyChoices, useAdsState } from '@/components/AdCard';
import { Bone, Skeleton } from '@/components/Skeleton';
import { LIMITED } from '@/lib/limited';
import { CITY_LIST } from '@/lib/places';
import { loadReminders, reminderDays } from '@/lib/reminders';
import { TAP, FINE_POINTER } from '@/lib/pointer';
import { SearchField } from '@/components/SearchField';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { searchSettings, type SettingEntry, type SettingSwitch } from '@/lib/settingsSearch';

/** The real cities built into the app (the invented demo city aside). */
const BUILT_IN_CITIES = CITY_LIST.filter((city) => !city.demo).length;

export default function Profile() {
  useGlassRedraw();
  usePageTitle('Profile');
  const { account, recents, compare, prefs, setPref, billing, openPro } = useApp();
  const themeChoice = useThemeChoice();
  const alwaysGoogle = useAlwaysShowGoogle();
  const collection = useCollection();
  // The same copy of your log Home and the workout screen read: no extra request.
  const log = useTrainingLog(account.token);
  const router = useRouter();
  const params = useLocalSearchParams<{ checkout?: string }>();
  const [about, setAbout] = useState<AboutKey | null>(null);
  const [error, setError] = useState<string | null>(null);
  const me = account.state === 'signed_in' ? account.account : null;
  const moderator = me?.role === 'moderator' || me?.role === 'admin';
  // How much is waiting, for the Moderation row: refreshed each time Profile comes back into view.
  const [waiting, setWaiting] = useState<number | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (!moderator || !account.token) return;
      api
        .moderationCounts(account.token)
        .then((counts) => setWaiting(counts.reviews + counts.photos + counts.ownerUpdates + (counts.claims ?? 0)))
        .catch(() => setWaiting(null));
    }, [moderator, account.token]),
  );

  // The Reminders row's summary, read again each time Profile comes back into view (after the Reminders page).
  const [reminders, setReminders] = useState<string | undefined>(undefined);
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'web') return;
      void loadReminders().then((kept) => setReminders(kept.on ? reminderDays(kept.days) : 'Off'));
    }, []),
  );

  const toggle = useCallback((key: AboutKey) => setAbout((current) => (current === key ? null : key)), []);
  const openLegal = (doc: LegalDocId) => router.push({ pathname: '/legal/[doc]', params: { doc } });
  const explainer = (key: AboutKey) => <AboutExplainer kind={key} />;

  const adsState = useAdsState();

  // Back from Stripe's manage page in a browser: pick up any change.
  const { refresh } = billing;
  useEffect(() => {
    if (params.checkout === 'portal' && account.state === 'signed_in') void refresh(true);
  }, [params.checkout, account.state, refresh]);

  const manage = async () => {
    if (!account.token) return;
    setError(null);
    try {
      const outcome = await manageSubscription(account.token, billing.subscription);
      if (outcome !== 'left') await refresh(true);
    } catch (problem) {
      setError(problem instanceof ApiError ? problem.message : 'Couldn’t connect to GymGO.');
    }
  };

  const sub = billing.subscription;
  // Pro can be bought from here: a build that may sell it (lib/purchase.ts), and the server selling it.
  const canBuy = CAN_BUY_HERE && billing.sale === 'on';
  // The plan only once the server has said (a guess said FREE to a Pro subscriber on a new phone).
  const plan = billing.planKnown ? (billing.isPro ? 'GymGO Pro' : 'Free plan') : null;
  const short = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  const proLine = billing.isPro
    ? sub?.trial && sub.renewsAt && !sub.endsAt
      ? `Free trial · first payment ${short(sub.renewsAt)}`
      : sub?.endsAt
        ? `Cancelled · Pro until ${new Date(sub.endsAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`
        : sub?.amountMinor && sub.currency
          ? `${formatPlanPrice(sub.amountMinor, sub.currency)} a ${sub.interval ?? 'period'}${sub.renewsAt ? ` · renews ${short(sub.renewsAt)}` : ''}`
          : 'On for this account'
    : billing.trial && canBuy
      ? `Try Pro free for ${billing.trial.days} days`
      : `Up to ${billing.limits.savedGyms} saved gyms, and ${billing.limits.compare} side by side to compare`;

  // Your numbers at a glance, on your account card. Workouts show a dash until
  // your log has loaded (or if it couldn't), so the three columns never jump.
  const workouts = log.status === 'ready' ? log.sessions.length : null;
  const meStats = [
    { value: workouts === null ? '–' : String(workouts), label: workouts === 1 ? 'workout' : 'workouts', spoken: workouts === null ? 'workouts not loaded' : undefined },
    { value: String(account.saved.length), label: 'saved' },
    { value: String(Object.keys(collection.gyms).length), label: 'collected' },
  ];

  // Search (lib/settingsSearch.ts): every row here and the settings a level down, found by name or the words
  // people use for them. While something's typed, the results take the place of the groups.
  const [query, setQuery] = useState('');
  const searching = query.trim() !== '';
  // The groups' fade back after a search: clear while they're hidden, so they start from there without a flash.
  const calm = useCalm();
  const groupsShown = useSharedValue(1);
  useEffect(() => {
    if (searching) groupsShown.value = 0;
    else groupsShown.value = calm ? 1 : withTiming(1, { duration: Platform.OS === 'web' ? 220 : 240, easing: ARRIVE_CURVE });
  }, [searching, calm, groupsShown]);
  const groupsFade = useAnimatedStyle(() => ({ opacity: groupsShown.value }));
  const subscribed = billing.isPro && Boolean(me) && CAN_BUY_HERE && billing.subscription?.manageable !== false;
  const found = useMemo(
    () =>
      searchSettings(query, {
        signedIn: Boolean(me),
        phone: Platform.OS !== 'web',
        full: !LIMITED,
        moderator,
        subscribed,
        gymPalOn: prefs.gymPal,
        privacyChoices: Boolean(adsState.privacyChoices),
      }),
    [query, me, moderator, subscribed, prefs.gymPal, adsState.privacyChoices],
  );
  const switchOn = (key: SettingSwitch) => (key === 'google' ? alwaysGoogle : prefs[key]);
  const flip = (key: SettingSwitch, value: boolean) => (key === 'google' ? setAlwaysShowGoogle(value) : setPref(key, value));
  const choose = (entry: SettingEntry) => {
    const go = entry.go;
    if ('route' in go) return router.push({ pathname: go.route, params: go.params } as never);
    if (!('action' in go)) return;
    const action = go.action;
    if (action === 'pro') openPro();
    else if (action === 'manage') void manage();
    else if (action === 'gymPal') openGymPal();
    else if (action === 'yourWorkouts' && me) router.push({ pathname: '/feed', params: { person: me.id, name: 'You' } });
    else if (action === 'facts' || action === 'sources' || action === 'copyright') toggle(action);
    else if (action === 'privacyChoices') void openPrivacyChoices();
    else if (action === 'terms' || action === 'privacy' || action === 'refunds' || action === 'community') openLegal(action);
  };
  // The words suggested when nothing matches find something: "password" only with an account (signed out, and on the
  // limited version, it matched nothing, as it had just said).
  const results = (
    <>
      <Group header={found.length ? `${found.length} ${found.length === 1 ? 'result' : 'results'}` : undefined} footer={found.length ? undefined : `Nothing matches “${query.trim()}”. Try another word, like “dark”, “rest” or “${me ? 'password' : 'map'}”.`}>
        {found.flatMap((entry) => {
          const go = entry.go;
          const aboutKey = 'action' in go && (go.action === 'facts' || go.action === 'sources' || go.action === 'copyright') ? go.action : null;
          const row =
            'toggle' in go ? (
              <Row key={entry.id} icon={entry.icon} tile={TILE[entry.tile]} title={entry.title} subtitle={entry.where} toggle={{ value: switchOn(go.toggle), onChange: (value) => flip(go.toggle, value) }} />
            ) : (
              <Row key={entry.id} icon={entry.icon} tile={TILE[entry.tile]} title={entry.title} subtitle={entry.where} expanded={aboutKey ? about === aboutKey : undefined} onPress={() => choose(entry)} />
            );
          return aboutKey && about === aboutKey ? [row, <Fragment key={`${entry.id}-more`}>{explainer(aboutKey)}</Fragment>] : [row];
        })}
      </Group>
    </>
  );

  return (
    <TabScreen title="Profile" glow>
      <SearchField value={query} onChange={setQuery} placeholder="Search" accessibilityLabel="Search settings and tools" cancel />
      {/* The results and Profile's groups fade into each other's place, as the search starts and ends. */}
      {searching && (
        <Animated.View key="results" entering={FADE_IN} style={styles.swap}>
          {results}
        </Animated.View>
      )}
      {/* Profile's groups stay drawn while a search is on, only hidden (React's Activity): building them all again as
          the search ended took a phone a third of a second. They fade back in as they did when they were built anew. */}
      <Activity mode={searching ? 'hidden' : 'visible'}>
        <Animated.View entering={FADE_IN}>
        <Animated.View style={[styles.swap, groupsFade]}>
        {me ? (
          <Pressy
            onPress={() => router.push('/account')}
            accessibilityRole="button"
            accessibilityLabel={`${me.displayName}, ${me.email}${plan ? `, ${plan}` : ''}${moderator ? ', moderator' : ''}. ${meStats.map((stat) => stat.spoken ?? `${stat.value} ${stat.label}`).join(', ')}. Account settings`}
            style={styles.meCard}
          >
            <View style={styles.meTop}>
              <Avatar account={me} size={64} variant="title" ring={billing.isPro ? color.plateSolid : undefined} />
              <View style={styles.flex}>
                <Txt variant="title2" numberOfLines={2}>
                  {me.displayName}
                </Txt>
                <Txt variant="subhead" color={color.labelSecondary} numberOfLines={1}>
                  {me.email}
                </Txt>
                <View style={styles.badges}>
                  {plan && <Badge label={billing.isPro ? 'Pro' : 'Free'} strong={billing.isPro} />}
                  {moderator && <Badge label="Moderator" />}
                </View>
              </View>
              <Icon name="chevron" size={14} color={color.labelTertiary} />
            </View>
            <View style={styles.meStats}>
              {meStats.map((stat, at) => (
                <View key={stat.label} style={[styles.meStat, at > 0 && styles.meStatLine]}>
                  <Txt variant="figure">{stat.value}</Txt>
                  <Txt variant="caption" color={color.labelSecondary}>
                    {stat.label}
                  </Txt>
                </View>
              ))}
            </View>
          </Pressy>
        ) : account.state === 'unreachable' ? (
          <ServerAwayCard />
        ) : account.state === 'loading' ? (
          <MeCardSkeleton />
        ) : LIMITED ? (
          <LimitedCard />
        ) : (
          <SignInCard />
        )}

        {me && me.termsVersion !== undefined && me.termsVersion !== LEGAL_VERSION && <NewTermsCard />}

        <TrainingGroup meId={me?.id ?? null} isPro={billing.isPro} />

        {plan && !LIMITED && <ProCard isPro={billing.isPro} line={proLine} trial={Boolean(billing.trial)} canBuy={canBuy} onOpen={() => openPro()} />}
        {billing.isPro && me && CAN_BUY_HERE && billing.subscription?.manageable !== false && (
          <Group>
            <Row icon="settings" tile={TILE.grey} title="Manage subscription" subtitle="Change plan, payment or cancel" onPress={() => void manage()} />
          </Group>
        )}

        <YourGymsGroup signedIn={Boolean(me)} saved={account.saved.length} collected={Object.keys(collection.gyms).length} recents={recents.length} compare={compare.length} />

        {/* Friends and leaderboards live on the server, which the limited website hasn't got. */}
        {!LIMITED && <FriendsGroup />}

        {moderator && account.token && (
          <Group header="Moderation">
            <Row
              icon="check"
              tile={TILE.red}
              title="Moderation"
              subtitle="Reviews, photos, owners’ updates and reports"
              value={waiting === null ? undefined : waiting === 0 ? 'All clear' : `${waiting} waiting`}
              onPress={() => router.push('/moderation')}
            />
          </Group>
        )}

        <Group header="Settings" footer={Platform.OS === 'web' ? undefined : 'Sounds follow your phone’s silent switch, and play over your music without stopping it.'}>
          <Row
            icon="globe"
            tile={TILE.blue}
            title="Country"
            value={prefs.country ? countryName(prefs.country) : 'Choose'}
            subtitle={LIMITED ? 'Where GymGO opens' : billing.isPro ? 'Every country is open with Pro' : 'GymGO Free covers this country'}
            onPress={() => router.push('/country')}
          />
          {/* A country's gyms for offline use come from the server, which the limited website hasn't got, and which
              answers only to an account (a guest on the website was told "Couldn't save. Tap to try again"). */}
          {prefs.country && !prefs.demo && !LIMITED && account.token !== null && <PackRow />}
          <Row
            icon="palette"
            tile={TILE.indigo}
            title="Appearance"
            value={themeChoice.appearance === 'system' ? 'Automatic' : themeChoice.appearance === 'light' ? 'Light' : themeChoice.dark === 'dim' && themeChoice.look === 'standard' ? 'Dim' : 'Dark'}
            onPress={() => router.push('/appearance')}
          />
          {/* A browser can't wake itself to remind you. */}
          {Platform.OS !== 'web' && (
            <Row icon="bell" tile={TILE.red} title="Reminders" value={reminders} onPress={() => router.push('/reminders')} />
          )}
          <Row
            icon="haptics"
            tile={TILE.pink}
            title="Haptics"
            // A browser can't tap back: say so where the switch is.
            subtitle={Platform.OS === 'web' ? 'The small taps you feel on a phone; a browser has none' : undefined}
            toggle={{ value: prefs.haptics, onChange: (value) => setPref('haptics', value) }}
          />
          <Row
            icon="sound"
            tile={TILE.orange}
            title="Sounds"
            subtitle={
              Platform.OS === 'web'
                ? `Card reveals, check-ins, new records and the timers, once you’ve ${FINE_POINTER ? 'clicked' : 'tapped'} the page`
                : 'Card reveals, check-ins, new records and the timers'
            }
            toggle={{ value: prefs.sounds, onChange: (value) => setPref('sounds', value) }}
          />
          <Row icon="workout" tile={TILE.green} title="Workouts" subtitle="Rest timer, RPE and more" onPress={() => router.push('/workout-settings')} />
          <Row
            icon="locate"
            tile={TILE.blue}
            title="Location"
            subtitle={
              prefs.location
                ? 'Used for nearby gyms, check-ins and busy reports. Stays on your device'
                : 'Off. Search for a place instead'
            }
            toggle={{ value: prefs.location, onChange: (value) => setPref('location', value) }}
          />
          <Row
            leading={<GymPalMark size={ROW.tile} still />}
            title="GymPal"
            subtitle={prefs.gymPal ? 'GymGO’s AI assistant, and Ask GymPal on screens' : 'Off'}
            toggle={{ value: prefs.gymPal, onChange: (value) => setPref('gymPal', value) }}
          />
          <Row
            icon="globe"
            tile={TILE.blue}
            title="Google content"
            subtitle="Load Street View and Google’s photos without asking"
            // Kept outside React (lib/googleConsent.ts), so it goes at once (Row's `now`).
            toggle={{ value: alwaysGoogle, onChange: (value) => setAlwaysShowGoogle(value), now: true }}
          />
          {!LIMITED && (
            <Row
              icon="flask"
              tile={TILE.orange}
              title="Demo mode"
              subtitle={
                prefs.demo
                  ? 'Showing made-up gyms only. Turn off for real ones'
                  : 'Made-up gyms in inner Sydney, to show how GymGO works'
              }
              toggle={{ value: prefs.demo, onChange: (value) => setPref('demo', value) }}
            />
          )}
        </Group>

        <AboutGroup about={about} gymPal={prefs.gymPal} onToggle={toggle} />

        <LegalGroup about={about} privacyChoices={Boolean(adsState.privacyChoices)} onToggle={toggle} />

        <LiveLine>
          {error && (
            <Txt variant="footnote" color={color.dangerInk} style={styles.center}>
              {error}
            </Txt>
          )}
        </LiveLine>

        <View style={styles.colophon}>
          <Wordmark height={24} />
          <Txt variant="footnote" color={color.labelSecondary}>
            The truthful gym finder
          </Txt>
        </View>
        </Animated.View>
        </Animated.View>
      </Activity>
    </TabScreen>
  );
}

/** A small capital label on your account card: your plan, or Moderator. */
type AboutKey = 'facts' | 'sources' | 'copyright';

// Profile's groups that a switch in Settings doesn't change, each drawn again only when what it shows does: a switch
// drew the whole page again, some 1,150 parts for one toggle (a fifth of a second on a slower phone). Memoised, each
// follows Liquid Glass's level itself (useGlassRedraw).

const TrainingGroup = memo(function TrainingGroup({ meId, isPro }: { meId: string | null; isPro: boolean }) {
  useGlassRedraw();
  const router = useRouter();
  return (
    <>
      {/* Three short lists: as one it ran to sixteen rows. */}
      <Group header="Training">
        <Row icon="chart" tile={TILE.green} title="Progress" subtitle="Your log, records and streak" onPress={() => router.push('/progress')} />
        <Row icon="target" tile={TILE.red} title="Goals" subtitle="A lift you’re working towards, and how close you are" onPress={() => router.push('/goals')} />
        <Row icon="compare" tile={TILE.teal} title="Check-up" subtitle={isPro ? 'What’s moving, what isn’t and what to try' : 'What’s moving and what isn’t, with Pro'} onPress={() => router.push('/checkup')} />
        {meId !== null && <Row icon="calendar" tile={TILE.red} title="Calendar" subtitle="Every day you trained" onPress={() => router.push('/calendar')} />}
        {/* Your workouts as your friends see them, with your last 12 weeks in a chart. */}
        {meId !== null && <Row icon="workout" tile={TILE.indigo} title="Your workouts" subtitle="As friends see them, with your weeks" onPress={() => router.push({ pathname: '/feed', params: { person: meId, name: 'You' } })} />}
        {!LIMITED && <Row icon="trophy" tile={TILE.pink} title="Lifetime" subtitle={isPro ? 'Every kilo, rep and hour, added up' : 'Every kilo, rep and hour, added up, with Pro'} onPress={() => router.push('/lifetime')} />}
        {!LIMITED && <Row icon="target" tile={TILE.red} title="Monthly challenge" subtitle="Training days this month, with friends" onPress={() => router.push('/challenges')} />}
        <Row icon="photo" tile={TILE.pink} title="Progress photos" subtitle="Kept on this device only" onPress={() => router.push('/photos')} />
      </Group>
      <Group header="Workouts">
        <Row icon="workout" tile={TILE.orange} title="My workouts" subtitle="Ones you built or made, to start again" onPress={() => router.push('/workouts')} />
        <Row icon="calendar" tile={TILE.blue} title="Training programme" subtitle="Weeks planned for you, with easier weeks" onPress={() => router.push('/programme')} />
        <Row icon="book" tile={TILE.indigo} title="Exercises" subtitle="How to do each one, what it works and what it needs" onPress={() => router.push('/exercises')} />
      </Group>
      <Group header="Tools">
        <Row icon="flame" tile={TILE.orange} title="Guided warm-up" subtitle="Easy moves for what you’re about to train" onPress={() => router.push('/warm-up')} />
        {COUNTS_REPS && <Row icon="eye" tile={TILE.indigo} title="Count my reps" subtitle="Your phone’s camera counts and times each one" onPress={() => router.push('/rep-counter')} />}
        <Row icon="timer" tile={TILE.red} title="Interval timer" subtitle="Tabata and EMOM, or your own with Pro" onPress={() => router.push('/timer')} />
        <Row icon="plates" tile={TILE.teal} title="Plate calculator" subtitle="What to put on each side of the bar" onPress={() => router.push('/plates')} />
        <Row icon="target" tile={TILE.blue} title="1-rep max" subtitle="From any set, and the weights to train at" onPress={() => router.push('/strength')} />
      </Group>
    </>
  );
});

const YourGymsGroup = memo(function YourGymsGroup({ signedIn, saved, collected, recents, compare }: { signedIn: boolean; saved: number; collected: number; recents: number; compare: number }) {
  useGlassRedraw();
  const router = useRouter();
  return (
    <Group header="Your gyms">
      <Row icon="saved" tile={TILE.orange} title="Saved" value={String(saved)} onPress={() => router.navigate('/saved')} />
      <Row icon="cards" tile={TILE.orange} title="Collection" subtitle={signedIn ? 'Gyms you’ve checked in at, on your account' : 'Gyms you’ve checked in at'} value={String(collected)} onPress={() => router.push('/collection')} />
      <Row icon="globe" tile={TILE.blue} title="Trips" subtitle="Gyms that let visitors in where you’re going" onPress={() => router.push('/trips')} />
      <Row icon="history" tile={TILE.blue} title="Recently viewed" value={String(recents)} onPress={() => router.navigate('/')} />
      <Row
        icon="compare"
        tile={TILE.teal}
        title="Compare"
        value={compare ? `${compare} picked` : 'None picked'}
        onPress={() => router.push('/compare')}
      />
      <Row icon="calendar" tile={TILE.blue} title="Planned visits" subtitle="The day, what to ask and what to pack" onPress={() => router.push('/visits')} />
      <Row icon="people" tile={TILE.teal} title="Meet in the middle" subtitle="A gym that’s fair for you and a friend" onPress={() => router.push('/meet')} />
      <Row icon="money" tile={TILE.green} title="What you pay" subtitle="What each visit really costs" onPress={() => router.push('/spend')} />
    </Group>
  );
});

const FriendsGroup = memo(function FriendsGroup() {
  useGlassRedraw();
  const router = useRouter();
  return (
    <Group header="Friends">
      <Row icon="workout" tile={TILE.orange} title="Feed" subtitle="Like, comment and share workouts with friends" onPress={() => router.push('/feed')} />
      <Row icon="people" tile={TILE.indigo} title="Friends" subtitle="Add by code, see their cards, invite to train" onPress={() => router.push('/friends')} />
      <Row icon="trophy" tile={TILE.teal} title="Leaderboard" subtitle="Most gyms collected, if you join" onPress={() => router.push('/leaderboard')} />
    </Group>
  );
});

const AboutGroup = memo(function AboutGroup({ about, gymPal, onToggle }: { about: AboutKey | null; gymPal: boolean; onToggle: (key: AboutKey) => void }) {
  useGlassRedraw();
  const router = useRouter();
  return (
    <Group header="About GymGO">
      <Row icon="good" tile={TILE.green} title="How we check facts" expanded={about === 'facts'} onPress={() => onToggle('facts')} />
      {about === 'facts' && <AboutExplainer kind="facts" />}
      <Row icon="source" tile={TILE.indigo} title="Where the data comes from" expanded={about === 'sources'} onPress={() => onToggle('sources')} />
      {about === 'sources' && <AboutExplainer kind="sources" />}
      {gymPal && (
        <Row
          leading={<GymPalMark size={ROW.tile} still />}
          title="Ask GymPal"
          subtitle="Questions about GymGO, workouts or training"
          onPress={() => openGymPal()}
        />
      )}
      {/* A report goes to the server, which the limited website hasn't got. */}
      {!LIMITED && (
        <Row
          icon="bug"
          tile={TILE.red}
          title="Report a bug"
          subtitle="Something not working? Tell the team"
          onPress={() => router.push({ pathname: '/report-bug', params: { from: 'Profile' } })}
        />
      )}
      <Row icon="info" tile={TILE.grey} title="Version" value={Constants.expoConfig?.version ?? '1.0.0'} chevron={false} />
    </Group>
  );
});

const LegalGroup = memo(function LegalGroup({ about, privacyChoices, onToggle }: { about: AboutKey | null; privacyChoices: boolean; onToggle: (key: AboutKey) => void }) {
  useGlassRedraw();
  const router = useRouter();
  const openLegal = (doc: LegalDocId) => router.push({ pathname: '/legal/[doc]', params: { doc } });
  return (
    <Group header="Legal">
      <Row icon="source" tile={TILE.grey} title="Terms of Service" onPress={() => openLegal('terms')} />
      <Row icon="lock" tile={TILE.grey} title="Privacy Policy" subtitle="No ads, no analytics, and your location stays on your phone" onPress={() => openLegal('privacy')} />
      {/* Google requires a way back to its consent form wherever its consent message applies (a phone build with ads, in Europe or the UK). */}
      {privacyChoices && <Row icon="lock" tile={TILE.grey} title="Privacy choices" subtitle="What you agreed to for ads" onPress={() => void openPrivacyChoices()} />}
      <Row icon="refresh" tile={TILE.grey} title="Refunds and Cancelling" onPress={() => openLegal('refunds')} />
      <Row icon="people" tile={TILE.grey} title="Community Guidelines" subtitle="The rules for reviews, photos and reports" onPress={() => openLegal('community')} />
      {/* About members' photos and reviews, which the limited website has none of. */}
      {!LIMITED && <Row icon="photo" tile={TILE.grey} title="Copyright and takedowns" expanded={about === 'copyright'} onPress={() => onToggle('copyright')} />}
      {about === 'copyright' && <AboutExplainer kind="copyright" />}
    </Group>
  );
});

/** How we check facts, where the data comes from, copyright: under their rows here, and under a search's result. */
function AboutExplainer({ kind }: { kind: AboutKey }) {
  const router = useRouter();
  return kind === 'facts' ? (
    <Explainer>
      Every price, opening hour and piece of equipment shows where it came from, such as the gym’s website, OpenStreetMap
      or members who train there, and when it was checked. Details a gym hasn’t published show as unknown, which is why
      most gyms say “Call first”.
    </Explainer>
  ) : kind === 'sources' ? (
    <Explainer>
      Gym names, map positions and most opening hours: © OpenStreetMap contributors (ODbL), read on 24 September 2026
      and again since, or live when you search an area. Towns you type are found with Photon, from the same map; each country’s biggest
      cities come from GeoNames (CC BY 4.0). For Melbourne’s 23
      researched gyms, prices, hours and equipment come from each gym’s own website, read on 23 September 2026. Logos:
      Wikimedia Commons for ten chains, otherwise the icon on the gym’s own website. Maps: Apple Maps on iPhone,
      OpenFreeMap elsewhere. The Google page shows Google’s own map and Street View, straight from Google. Photos,
      reviews, what members paid and machine reports: GymGO members. Flags: Noto 3D by Google, under the SIL Open
      Font License 1.1. Weather: MET Norway’s forecast (CC BY 4.0), with its symbols, © 2015–2017 Yr, under the
      MIT License. Counting reps by camera: MediaPipe by Google, under the Apache License 2.0, running on your device.
    </Explainer>
  ) : (
    <CopyrightExplainer onNotice={() => router.push({ pathname: '/report-bug', params: { topic: 'copyright', from: 'Profile' } })} />
  );
}

function Badge({ label, strong = false }: { label: string; strong?: boolean }) {
  return (
    <View style={[styles.badge, strong && styles.badgeStrong]}>
      {strong && <BrandFill round={radius.pill} />}
      <Txt variant="eyebrow" color={strong ? color.onBrand : color.labelSecondaryOnFill} style={styles.badgeCaps}>
        {label}
      </Txt>
    </View>
  );
}

/**
 * Your plan, as a card of the accent: Pro and when it renews, or what Free
 * covers and a way to see Pro.
 */
function ProCard({ isPro, line, trial, canBuy, onOpen }: { isPro: boolean; line: string; trial: boolean; canBuy: boolean; onOpen: () => void }) {
  const title = isPro ? 'GymGO Pro' : 'GymGO Free';
  // A way to buy only where Pro can be bought: a store build that can't sell it offers nothing.
  const action = isPro || !canBuy ? null : trial ? 'See the free trial' : 'See what’s in Pro';
  return (
    <Pressy
      onPress={onOpen}
      accessibilityRole="button"
      // The words on the card, so a voice command that names them finds it.
      accessibilityLabel={['Your plan', title, line, action].filter(Boolean).join('. ')}
      style={styles.proCard}
    >
      <BrandFill round={radius.lg} />
      <View style={styles.proTop}>
        <View style={styles.proMark}>
          <Icon name="crown" size={26} color={color.onBrand} />
        </View>
        <View style={styles.flex}>
          <Txt variant="label" color={color.onBrandSoft}>
            Your plan
          </Txt>
          <Txt variant="title2" color={color.onBrand} numberOfLines={2}>
            {title}
          </Txt>
        </View>
        {/* Something to say it opens, where there's no button doing so. */}
        {!action && <Icon name="chevron" size={14} color={color.onBrandSoft} />}
      </View>
      <Txt variant="subhead" color={color.onBrandSoft}>
        {line}
      </Txt>
      {action && (
        <View style={styles.proCta}>
          <Txt variant="subhead" color={color.brandFill} style={face('semibold')}>
            {action}
          </Txt>
        </View>
      )}
    </Pressy>
  );
}

/** Signed out: Apple and Google where they're set up, then email. */
/** On the limited website (lib/limited.ts), in place of signing in: what this version carries, and what the full one adds. */
function LimitedCard() {
  return (
    <View style={styles.signInCard}>
      <View style={styles.signInHead}>
        <AppBadge size={52} />
        <View style={styles.flex}>
          <Txt variant="title2">GymGO limited version</Txt>
          <Txt variant="subhead" color={color.labelSecondary}>
            {`Real gyms in ${BUILT_IN_CITIES} major cities from OpenStreetMap, with no account needed. Accounts, reviews, member prices, worldwide search and Pro come with the full version.`}
          </Txt>
        </View>
      </View>
    </View>
  );
}

function SignInCard() {
  const { account } = useApp();
  const router = useRouter();
  const [problem, setProblem] = useState<string | null>(null);
  const withProvider: TokenHandler = async (provider, idToken, nonce, name) => {
    setProblem(null);
    try {
      await account.signInWith(provider, idToken, nonce, name);
      haptic.success();
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === 'age_needed') {
        // A new account: the sign-in screen asks the age question, then finishes this same sign-in.
        holdPendingSignIn({ provider, idToken, nonce, name: name ?? null });
        router.push({ pathname: '/sign-in', params: { mode: 'create' } });
        return;
      }
      haptic.warn();
      setProblem(caught instanceof ApiError ? caught.message : 'Couldn’t connect to GymGO. Try again.');
    }
  };
  return (
    <View style={styles.signInCard}>
      <View style={styles.signInHead}>
        <AppBadge size={52} />
        <View style={styles.flex}>
          <Txt variant="title2">Sign in to GymGO</Txt>
          <Txt variant="subhead" color={color.labelSecondary}>
            Your saved gyms, workouts and training log, on every device.
          </Txt>
        </View>
      </View>
      <SocialButtons onToken={withProvider} onError={setProblem} />
      <OrDivider label="or" />
      <PrimaryButton label="Sign in with email" icon="mail" onPress={() => router.push('/sign-in')} />
      <PrimaryButton label="Create an account" tone="quiet" onPress={() => router.push({ pathname: '/sign-in', params: { mode: 'create' } })} />
      <LiveLine>
        {problem && (
          <Txt variant="footnote" color={color.dangerInk}>
            {problem}
          </Txt>
        )}
      </LiveLine>
    </View>
  );
}

/**
 * How someone whose photo or words were posted here without permission gets
 * them taken down (the US DMCA's notice and takedown), and where to send the
 * notice: GymGO's registered agent once there is one, else Report a problem.
 */
function CopyrightExplainer({ onNotice }: { onNotice: () => void }) {
  const { copyrightAgent: agent } = useLegalInfo();
  return (
    <View style={styles.copyright}>
      <Explainer>
        Photos and reviews on GymGO are posted by members, who confirm they took or wrote them. If something here is yours and
        was posted without your permission, send a notice. Say who you are and how to reach you; what the work is; where it is
        on GymGO (the gym, and the photo or review); that you believe in good faith its use isn’t authorised; and that the
        notice is accurate and, under penalty of perjury, that you own the work or act for its owner, signed with your full
        name. GymGO takes the item down and tells the member who posted it, who can send a counter-notice. A member who
        keeps posting other people’s work loses their account.
      </Explainer>
      {agent ? (
        <Txt variant="footnote" color={color.labelSecondary} style={styles.explainer}>
          GymGO’s designated copyright agent: {[agent.name, agent.address, agent.email].filter(Boolean).join(', ')}.
        </Txt>
      ) : null}
      <View style={styles.copyrightButton}>
        <PrimaryButton label="Send a copyright notice" tone="quiet" icon="mail" onPress={onNotice} />
      </View>
    </View>
  );
}

/** Your account card's shape while the sign-in is checked, so the sign-in card doesn't flash up first. */
function MeCardSkeleton() {
  const { billing } = useApp();
  // A Pro picture is 10 points bigger, for its ring: the same here, so nothing jumps.
  const picture = billing.isPro ? 74 : 64;
  return (
    <Skeleton label="Loading your account" style={styles.meCard}>
      <View style={styles.meTop}>
        <Bone width={picture} height={picture} round={picture / 2} />
        <View style={styles.meLines}>
          <Bone width="55%" height={20} />
          <Bone width="72%" height={14} />
          <Bone width="22%" height={16} round={8} />
        </View>
      </View>
      <Bone width="100%" height={58} round={radius.md} />
    </Skeleton>
  );
}

/** The terms or privacy policy have changed since this account agreed to them. */
function NewTermsCard() {
  const { account } = useApp();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const agree = async () => {
    setBusy(true);
    setProblem(null);
    try {
      await account.agreeToTerms(LEGAL_VERSION);
      haptic.success();
    } catch (caught) {
      setProblem(caught instanceof ApiError ? caught.message : 'Couldn’t connect to GymGO. Try again.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={styles.newTerms}>
      <Txt variant="headline">GymGO’s terms have changed</Txt>
      <LegalText
        variant="subhead"
        tint={color.labelSecondary}
        text="Have a look at the new [Terms of Service](terms) and [Privacy Policy](privacy). Agree to keep using your account; if you’d rather not, you can delete it in Account settings."
      />
      <LiveLine>
        {problem && (
          <Txt variant="footnote" color={color.dangerInk}>
            {problem}
          </Txt>
        )}
      </LiveLine>
      <PrimaryButton label="Agree" busy={busy} onPress={() => void agree()} />
    </View>
  );
}

function Explainer({ children }: { children: ReactNode }) {
  return (
    <Txt variant="subhead" color={color.labelSecondary} style={styles.explainer}>
      {children}
    </Txt>
  );
}

/** Your country's gyms kept on this device, for instant area searches. */
function PackRow() {
  const { pack, prefs } = useApp();
  const { state } = pack;
  const name = prefs.country ? countryName(prefs.country) : 'your country';
  const size = state.bytes >= 1024 * 1024 ? `${(state.bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(state.bytes / 1024))} KB`;
  // Two lines at most beside the count, so each says only what matters.
  const subtitle =
    state.status === 'ready'
      ? `Kept here, ${size}: area searches work offline`
      : state.status === 'building'
        ? `Reading ${name}’s gyms from the map${state.progress && state.progress.total ? ` (${state.progress.done} of ${state.progress.total})` : ''}…`
        : state.status === 'loading'
          ? 'Checking…'
          : state.failure === 'map'
            ? 'Couldn’t save. The map service didn’t respond, so try again later.'
            : `Couldn’t save. ${TAP} to try again.`;
  return (
    <Row
      icon="download"
      tile={TILE.green}
      title="Offline gyms"
      value={state.status === 'ready' ? `${state.gyms.toLocaleString()} gyms` : state.status === 'building' ? 'Saving…' : undefined}
      subtitle={subtitle}
      onPress={state.status === 'failed' ? pack.retry : undefined}
    />
  );
}

const styles = themed(() => StyleSheet.create({
  // The groups (or the results) in one view, spaced as the page spaces its blocks (components/ios.tsx TabScreen).
  swap: { gap: space[5] },
  settings: { paddingHorizontal: space[4], paddingBottom: space[4] },
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  copyright: { paddingBottom: space[3] },
  copyrightButton: { paddingLeft: 16 + 29 + 12, paddingRight: 16 },
  colophon: { alignItems: 'center', gap: space[1], paddingTop: space[2], paddingBottom: space[4] },
  meCard: {
    gap: space[4],
    padding: space[4],
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    backgroundColor: color.plate,
    ...shadow.plate,
  },
  meTop: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: space[1] + 2, marginTop: space[1] + 2 },
  // No clipping: a clipped view hides its own glow (BrandFill takes the corners itself).
  badge: { paddingHorizontal: space[2], paddingVertical: 3, borderRadius: radius.pill, backgroundColor: color.fill },
  // Drawn in capitals, written as words: VoiceOver can spell out a word typed in capitals.
  badgeCaps: { textTransform: 'uppercase' },
  badgeStrong: { backgroundColor: color.brandFill },
  // Under a fine rule, on the card's own face.
  meStats: { flexDirection: 'row', paddingTop: space[4], borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.separator },
  meStat: { flex: 1, alignItems: 'center', gap: 1 },
  meStatLine: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: color.separator },
  proCard: { gap: space[2], padding: space[4], borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: color.brandFill },
  proTop: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  proMark: { width: 32, height: 40, alignItems: 'center', justifyContent: 'center' },
  proCta: { alignSelf: 'flex-start', marginTop: space[1], paddingHorizontal: space[4], paddingVertical: space[2], borderRadius: radius.pill, backgroundColor: color.onBrand },
  meLines: { flex: 1, gap: 8 },
  newTerms: { gap: space[2], padding: space[4], borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: color.plate, ...shadow.plate },
  signInCard: { gap: space[3], padding: space[4], borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: color.plate, ...shadow.plate },
  signInHead: { flexDirection: 'row', alignItems: 'center', gap: space[3], marginBottom: space[1] },
  moderation: { gap: 6 },
  caps: { paddingHorizontal: space[4], letterSpacing: 0.3 },
  card: { backgroundColor: color.plate, borderRadius: radius.lg, borderCurve: 'continuous', padding: space[4], gap: space[4], ...shadow.plate },
  explainer: { paddingHorizontal: 16, paddingBottom: space[3], paddingLeft: 16 + 29 + 12 },
}));
