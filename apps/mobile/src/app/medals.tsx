/**
 * Your medals (lib/medals.ts): one for each milestone, bronze for the first
 * step of each kind and rarer metals up from there. The one picked stands at
 * the top, in 3D in a browser, with the day it was earned on its back and the
 * workout that earned it below. Opened from Progress's milestones and a
 * finished workout. Free.
 */

import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type ViewInstance } from 'react-native';
import { HeroMark } from '@/components/HeroMark';
import { Icon } from '@/components/Icon';
import { Pressable } from '@/components/motion';
import { PageScroll } from '@/components/PageScroll';
import { useGlassRedraw } from '@/components/Redrawn';
import { ScreenOptions } from '@/components/ScreenOptions';
import { ListSkeleton } from '@/components/Skeleton';
import { Medal3D } from '@/components/solid/Medal3D';
import { MedalFlat } from '@/components/solid/MedalFlat';
import type { SkylineHandle } from '@/components/solid/Skyline3D';
import { LiveLine, PrimaryButton, Txt } from '@/components/ui';
import { useApp } from '@/lib/app-state';
import { fullDay } from '@/lib/calendar';
import { haptic } from '@/lib/haptics';
import { LIMITED } from '@/lib/limited';
import { firstMedal, medalShelves, promiseMedal, type Medal } from '@/lib/medals';
import { promiseStore } from '@/lib/promise';
import { usePageTitle } from '@/lib/pageTitle';
import { imageShareLine, shareViewAsImage } from '@/lib/shareImage';
import { color, radius, shadow, space, themed } from '@/lib/theme';
import { useTrainingLog } from '@/lib/useTraining';

const dayOf = (iso: string) => fullDay(new Date(iso));

export default function MedalsScreen() {
  useGlassRedraw();
  usePageTitle('Your medals');
  const router = useRouter();
  const { m } = useLocalSearchParams<{ m?: string }>();
  const { account } = useApp();
  const log = useTrainingLog(account.token);
  const shelves = useMemo(() => medalShelves(log.sessions), [log.sessions]);
  const all = useMemo(() => shelves.flatMap((shelf) => shelf.medals), [shelves]);
  // Made by this account, on this device.
  const kept = promiseStore.use();
  const promise = useMemo(() => (kept && account.token && kept.accountId === (account.account?.id ?? null) ? promiseMedal(kept) : null), [kept, account.token, account.account?.id]);
  const [picked, setPicked] = useState<string | null>(typeof m === 'string' ? m : null);
  const medal = useMemo(() => (picked === 'promise' ? promise : all.find((each) => each.id === picked)) ?? (promise && !all.some((each) => each.earned) ? promise : firstMedal(shelves)), [all, shelves, picked, promise]);
  const scroll = useRef<ViewInstance>(null);
  const shot = useRef<ViewInstance>(null);
  const stage = useRef<SkylineHandle>(null);
  const [busy, setBusy] = useState(false);
  const [line, setLine] = useState<string | null>(null);

  if (!account.token || (log.status !== 'loading' && log.sessions.length === 0 && (log.error || !promise))) {
    return (
      <PageScroll style={styles.page} contentContainerStyle={[styles.content, styles.centred]}>
        <ScreenOptions options={{ title: '' }} />
        <HeroMark icon="trophy" />
        <Txt variant="title2" accessibilityRole="header" level={1} style={styles.center}>
          Your medals
        </Txt>
        <Txt variant="subhead" color={color.labelSecondary} style={styles.center}>
          {!account.token
            ? LIMITED
              ? 'Medals for your workouts, records and weeks in a row come with the full version of GymGO.'
              : 'Sign in to see the medals your workouts have earned.'
            : (log.error ?? 'Your first workout earns your first medal.')}
        </Txt>
        <View style={styles.button}>
          {!account.token ? (
            // The limited version has no accounts to sign in to (lib/limited.ts).
            !LIMITED && <PrimaryButton label="Sign in" onPress={() => router.push('/sign-in')} />
          ) : log.error ? (
            <PrimaryButton label="Try again" icon="refresh" tone="quiet" onPress={log.reload} />
          ) : (
            <PrimaryButton label="Start workout" icon="play" onPress={() => router.push('/train')} />
          )}
        </View>
      </PageScroll>
    );
  }
  if (log.status === 'loading' && log.sessions.length === 0) {
    return (
      <PageScroll style={styles.page} contentContainerStyle={styles.content}>
        <ScreenOptions options={{ title: '' }} />
        <Txt variant="largeTitle" accessibilityRole="header" level={1}>
          Your medals
        </Txt>
        <ListSkeleton rows={3} label="Loading your log" />
      </PageScroll>
    );
  }

  const earned = all.filter((each) => each.earned).length;
  const status = medal.kind === 'promise' ? `Promised ${dayOf(medal.earned!.at)}` : medal.earned ? `Earned ${dayOf(medal.earned.at)}` : `${(medal.step - medal.have).toLocaleString('en')} to go`;
  const pick = (next: Medal) => {
    haptic.select();
    setLine(null);
    setPicked(next.id);
    // Back up to it, from a shelf further down.
    (scroll.current as unknown as HTMLElement | null)?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  };
  const share = async () => {
    setBusy(true);
    setLine(null);
    await stage.current?.hold(true);
    const outcome = await shareViewAsImage(shot, { name: `medal-${medal.id}`, title: `My ${medal.name} medal on GymGO` });
    await stage.current?.hold(false);
    setBusy(false);
    setLine(imageShareLine(outcome));
  };

  return (
    <PageScroll style={styles.page} contentContainerStyle={styles.content}>
      <ScreenOptions options={{ title: '' }} />
      <View ref={scroll}>
        <Txt variant="largeTitle" accessibilityRole="header" level={1}>
          Your medals
        </Txt>
        <Txt variant="subhead" color={color.labelSecondary} style={styles.tabular}>
          {`${earned} of ${all.length} earned`}
        </Txt>
      </View>

      <View style={styles.card}>
        <View ref={shot} collapsable={false} style={styles.shot}>
          <Medal3D ref={stage} medal={medal} height={248} back={medal.earned ? dayOf(medal.earned.at).toUpperCase() : `${Math.floor((medal.have / medal.step) * 100)}% THERE`} />
          <LiveLine>
            <Txt variant="title2" style={styles.center}>
              {medal.name}
            </Txt>
            <Txt variant="subhead" color={color.labelSecondary} style={styles.center}>
              {status}
            </Txt>
          </LiveLine>
        </View>
        {medal.earned && (
          <View style={styles.actions}>
            {medal.earned.sessionId && <View style={styles.flex}>
              <PrimaryButton label="Workout" icon="workout" tone="quiet" onPress={() => router.push({ pathname: '/feed/[id]', params: { id: medal.earned!.sessionId! } })} />
            </View>}
            <View style={styles.flex}>
              <PrimaryButton label="Share" icon="share" tone="quiet" busy={busy} onPress={() => void share()} />
            </View>
          </View>
        )}
        <LiveLine>
          {line && (
            <Txt variant="footnote" color={color.labelSecondary} style={styles.center}>
              {line}
            </Txt>
          )}
        </LiveLine>
      </View>

      {promise && (
        <View style={styles.card}>
          <Txt variant="headline" accessibilityRole="header" level={2}>
            Your promise
          </Txt>
          <Pressable
            onPress={() => pick(promise)}
            accessibilityRole="button"
            aria-pressed={medal.id === promise.id}
            accessibilityLabel={`${promise.name}, promised ${dayOf(promise.earned!.at)}`}
            style={({ pressed }) => [styles.promise, pressed && { opacity: 0.7 }]}
          >
            <View style={[styles.slot, medal.id === promise.id && styles.slotOn]}>
              <MedalFlat medal={promise} size={60} />
            </View>
            <View style={styles.flex}>
              <Txt variant="body">{promise.name}</Txt>
              <Txt variant="footnote" color={color.labelSecondary}>
                {`Since ${dayOf(promise.earned!.at)}`}
              </Txt>
            </View>
          </Pressable>
        </View>
      )}

      {shelves.map((shelf) => (
        <View key={shelf.kind} style={styles.card}>
          <View style={styles.head}>
            <Txt variant="headline" accessibilityRole="header" level={2} style={styles.flex}>
              {shelf.title}
            </Txt>
            <Txt variant="footnote" color={color.labelSecondary} style={styles.tabular}>
              {`${shelf.medals.filter((each) => each.earned).length} of ${shelf.medals.length}`}
            </Txt>
          </View>
          <View style={styles.shelf}>
            {shelf.medals.map((each) => {
              const on = each.id === medal.id;
              return (
                <Pressable
                  key={each.id}
                  onPress={() => pick(each)}
                  accessibilityRole="button"
                  aria-pressed={on}
                  accessibilityLabel={`${each.name}, ${each.earned ? `earned ${dayOf(each.earned.at)}` : `${(each.step - each.have).toLocaleString('en')} to go`}`}
                  style={({ pressed }) => [styles.slot, on && styles.slotOn, pressed && { opacity: 0.7 }]}
                >
                  <MedalFlat medal={each} size={60} />
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
      <View style={styles.note}>
        <Icon name="info" size={14} color={color.labelSecondary} />
        <Txt variant="footnote" color={color.labelSecondary} style={styles.flex}>
          Worked out from your log, so a workout you delete takes the medal it earned with it.
        </Txt>
      </View>
    </PageScroll>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    page: { flex: 1, backgroundColor: color.groupedBackground },
    content: { padding: space[4], gap: space[4], paddingBottom: space[8], width: '100%', maxWidth: 560, alignSelf: 'center' },
    centred: { flexGrow: 1, justifyContent: 'center', alignItems: 'center' },
    center: { textAlign: 'center' },
    flex: { flex: 1, minWidth: 0 },
    tabular: { fontVariant: ['tabular-nums'] },
    button: { alignSelf: 'stretch' },
    card: { gap: space[3], padding: space[4], borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: color.plate, ...shadow.plate },
    shot: { gap: space[1], paddingBottom: space[2] },
    actions: { flexDirection: 'row', gap: space[2] },
    head: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
    shelf: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2], marginHorizontal: -space[1] },
    slot: { padding: 5, borderRadius: 40 },
    slotOn: { backgroundColor: color.brandTint },
    promise: { flexDirection: 'row', alignItems: 'center', gap: space[3], marginHorizontal: -space[1] },
    note: { flexDirection: 'row', gap: space[2], paddingHorizontal: space[2] },
  }),
);
