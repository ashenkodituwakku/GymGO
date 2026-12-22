/**
 * Your training year as a city (lib/solid/skyline.ts): each month a block
 * laid out as its calendar, each day you trained a tower, taller the more
 * you did, and a gold roof on a day you broke a record. In a browser it's 3D
 * and turns as you drag it. Pick a day by its tower, or step from one to the
 * next, to see what you did and open the workout. Opened from Progress, the
 * calendar's year and the year in review. Free.
 */

import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions, type ViewInstance } from 'react-native';
import { ExerciseTile } from '@/components/ExerciseGlyph';
import { HeroMark } from '@/components/HeroMark';
import { Icon } from '@/components/Icon';
import { Pressable } from '@/components/motion';
import { PageScroll } from '@/components/PageScroll';
import { useGlassRedraw, useThemeVersion } from '@/components/Redrawn';
import { ScreenOptions } from '@/components/ScreenOptions';
import { ListSkeleton } from '@/components/Skeleton';
import { Skyline3D, TURNS, type SkylineHandle } from '@/components/solid/Skyline3D';
import { LiveLine, PrimaryButton, Segmented, Txt } from '@/components/ui';
import { useApp } from '@/lib/app-state';
import { dayFromKey, dayWords, sessionsByDay, shortDay, yearsWithTraining } from '@/lib/calendar';
import { leadExercise } from '@/lib/exerciseGlyphs';
import { haptic } from '@/lib/haptics';
import { LIMITED } from '@/lib/limited';
import { usePageTitle } from '@/lib/pageTitle';
import { TAP } from '@/lib/pointer';
import { imageShareLine, shareViewAsImage } from '@/lib/shareImage';
import { skyline, trainedDays, type SkylineMeasure } from '@/lib/solid/skyline';
import { skylineColours } from '@/lib/solid/skylineColours';
import { color, face, radius, shadow, space, themed } from '@/lib/theme';
import { durationLabel, fromKg, setCount, unitFor } from '@/lib/training';
import { useTrainingLog } from '@/lib/useTraining';

const MEASURES: Array<{ value: SkylineMeasure; label: string }> = [
  { value: 'lifted', label: 'Weight' },
  { value: 'sets', label: 'Sets' },
  { value: 'minutes', label: 'Time' },
];

export default function SkylineScreen() {
  useGlassRedraw();
  const theme = useThemeVersion();
  const router = useRouter();
  const { year: asked } = useLocalSearchParams<{ year?: string }>();
  const { account, prefs } = useApp();
  const log = useTrainingLog(account.token);
  const unit = unitFor(prefs.country);
  const span = useMemo(() => yearsWithTraining(log.sessions), [log.sessions]);
  const [chosen, setYear] = useState<number | null>(typeof asked === 'string' && /^\d{4}$/.test(asked) ? Number(asked) : null);
  const year = Math.min(span.last, chosen ?? span.last);
  usePageTitle(`Your ${year} skyline`);
  const [measure, setMeasure] = useState<SkylineMeasure>('lifted');
  const [picked, setPicked] = useState<string | null>(null);
  const { width } = useWindowDimensions();
  const wide = width >= 560;
  const city = useMemo(() => skyline(log.sessions, year, measure, new Date(), wide ? 4 : 3), [log.sessions, year, measure, wide]);
  const colours = useMemo(skylineColours, [theme]);
  const days = useMemo(() => trainedDays(city), [city]);
  const at = days.findIndex((day) => day.key === picked);
  const day = days[at] ?? null;
  const byDay = useMemo(() => sessionsByDay(log.sessions), [log.sessions]);
  const stage = useRef<SkylineHandle>(null);
  const shot = useRef<ViewInstance>(null);
  const [busy, setBusy] = useState(false);
  const [line, setLine] = useState<string | null>(null);

  const amount = (value: number) =>
    measure === 'lifted'
      ? `${Math.round(fromKg(value, unit)).toLocaleString('en')} ${unit}`
      : measure === 'sets'
        ? `${value} ${value === 1 ? 'set' : 'sets'}`
        : durationLabel(value * 60_000);
  const step = (by: number) => {
    haptic.select();
    setPicked(days[at + by]?.key ?? null);
  };
  const turnYear = (by: number) => {
    haptic.select();
    setPicked(null);
    setYear(year + by);
  };
  const share = async () => {
    setBusy(true);
    setLine(null);
    await stage.current?.hold(true);
    const outcome = await shareViewAsImage(shot, { name: `skyline-${year}`, title: `My ${year} on GymGO` });
    await stage.current?.hold(false);
    setBusy(false);
    setLine(imageShareLine(outcome));
  };

  // Nobody signed in, nothing logged, or a log that couldn't be loaded (which says nothing about your year).
  if (!account.token || (log.status !== 'loading' && log.sessions.length === 0)) {
    return (
      <PageScroll style={styles.page} contentContainerStyle={[styles.content, styles.centred]}>
        <ScreenOptions options={{ title: '' }} />
        <HeroMark icon="chart" />
        <Txt variant="title2" accessibilityRole="header" level={1} style={styles.center}>
          Your skyline
        </Txt>
        <Txt variant="subhead" color={color.labelSecondary} style={styles.center}>
          {!account.token
            ? LIMITED
              ? 'Your training year as a city, a tower for each day you trained, comes with the full version of GymGO.'
              : 'Sign in to see your training year as a city, a tower for each day you trained.'
            : (log.error ?? 'Every day you train becomes a tower here, taller the more you do. Finish a workout to start building.')}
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
          Your skyline
        </Txt>
        <ListSkeleton rows={3} label="Loading your log" />
      </PageScroll>
    );
  }

  const total = days.reduce((sum, each) => sum + each.value, 0);
  const trained = `${city.daysTrained} ${city.daysTrained === 1 ? 'day' : 'days'} trained`;
  const summary = city.tallest ? `${trained} · ${amount(total)}` : `Nothing logged in ${year}.`;
  const tallest = city.tallest && `${shortDay(dayFromKey(city.tallest.key)!)}, ${amount(city.tallest.value)}`;

  return (
    <PageScroll style={styles.page} contentContainerStyle={styles.content}>
      <ScreenOptions options={{ title: '' }} />
      <View ref={shot} collapsable={false} style={styles.shot}>
        <View style={styles.head}>
          <View style={styles.flex}>
            <Txt variant="largeTitle" accessibilityRole="header" level={1} style={styles.tabular}>
              {`Your ${year}`}
            </Txt>
            <Txt variant="subhead" color={color.labelSecondary} style={styles.tabular}>
              {summary}
            </Txt>
          </View>
          {span.first < span.last && !busy && (
            <View style={styles.years}>
              {([-1, 1] as const).map((by) => {
                const off = by < 0 ? year <= span.first : year >= span.last;
                return (
                  <Pressable
                    key={by}
                    disabled={off}
                    onPress={() => turnYear(by)}
                    accessibilityRole="button"
                    accessibilityLabel={by < 0 ? 'Earlier year' : 'Later year'}
                    accessibilityState={{ disabled: off }}
                    style={({ pressed }) => [styles.step, off && styles.off, pressed && { opacity: 0.6 }]}
                  >
                    <View style={by < 0 && styles.flip}>
                      <Icon name="chevron" size={14} color={color.brand} />
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
        <Skyline3D
          ref={stage}
          city={city}
          colours={colours}
          ink={color.labelSecondary}
          height={Math.round(Math.min(width * 0.88, 430))}
          picked={picked}
          pickedColour={colours.picked}
          tag={day && amount(day.value)}
          onPick={setPicked}
          label={`Your ${year} as a city, a tower for each day you trained. ${trained}.${tallest ? ` The tallest: ${tallest}.` : ''}`}
        />
      </View>

      <Segmented
        options={MEASURES}
        value={measure}
        onChange={(next: SkylineMeasure) => {
          haptic.select();
          setMeasure(next);
        }}
      />

      {days.length > 0 && (
        <View style={styles.card}>
          <View style={styles.dayHead}>
            <View style={styles.flex}>
              <LiveLine>
                <Txt variant="headline">{day ? dayWords(dayFromKey(day.key)!) : 'Pick a day'}</Txt>
                <Txt variant="footnote" color={color.labelSecondary}>
                  {day
                    ? `${amount(day.value)}${day.records > 0 ? ` · ${day.records} ${day.records === 1 ? 'record' : 'records'}` : ''}`
                    : TURNS
                      ? `${TAP} a tower, or step through them here. Drag the city to turn it.`
                      : 'Step through your year here.'}
                </Txt>
              </LiveLine>
            </View>
            <Pressable
              disabled={day !== null && at === 0}
              onPress={() => (day ? step(-1) : setPicked(days.at(-1)!.key))}
              accessibilityRole="button"
              accessibilityLabel={day ? 'The day you trained before' : 'Your latest day'}
              accessibilityState={{ disabled: day !== null && at === 0 }}
              style={({ pressed }) => [styles.step, styles.stepOnCard, day !== null && at === 0 && styles.off, pressed && { opacity: 0.6 }]}
            >
              <View style={styles.flip}>
                <Icon name="chevron" size={14} color={color.brand} />
              </View>
            </Pressable>
            <Pressable
              disabled={day !== null && at === days.length - 1}
              onPress={() => (day ? step(1) : setPicked(days[0]!.key))}
              accessibilityRole="button"
              accessibilityLabel={day ? 'The next day you trained' : 'Your first day'}
              accessibilityState={{ disabled: day !== null && at === days.length - 1 }}
              style={({ pressed }) => [styles.step, styles.stepOnCard, day !== null && at === days.length - 1 && styles.off, pressed && { opacity: 0.6 }]}
            >
              <Icon name="chevron" size={14} color={color.brand} />
            </Pressable>
          </View>
          {(day ? (byDay.get(day.key) ?? []) : []).map((session) => {
            const sets = setCount(session);
            const about = `${durationLabel(Date.parse(session.finishedAt) - Date.parse(session.startedAt))} · ${sets} ${sets === 1 ? 'set' : 'sets'}${session.gymName ? ` · ${session.gymName}` : ''}`;
            return (
              <Pressable
                key={session.id}
                onPress={() => {
                  haptic.select();
                  router.push({ pathname: '/feed/[id]', params: { id: session.id } });
                }}
                accessibilityRole="link"
                accessibilityLabel={`${session.name}, ${about}`}
                style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
              >
                <ExerciseTile exerciseId={leadExercise(session.exercises.map((logged) => logged.exerciseId))} size={36} />
                <View style={styles.flex}>
                  <Txt variant="headline" numberOfLines={1}>
                    {session.name}
                  </Txt>
                  <Txt variant="footnote" color={color.labelSecondary} numberOfLines={1}>
                    {about}
                  </Txt>
                </View>
                <Icon name="chevron" size={12} color={color.labelTertiary} />
              </Pressable>
            );
          })}
          {!day && city.tallest && (
            <Pressable
              onPress={() => {
                haptic.select();
                setPicked(city.tallest!.key);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Your biggest day: ${tallest}. Show it`}
              style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
            >
              <View style={styles.badge}>
                <Icon name="trophy" size={18} color={color.brand} />
              </View>
              <View style={styles.flex}>
                <Txt variant="footnote" color={color.labelSecondary}>
                  Your biggest day
                </Txt>
                <Txt variant="headline" numberOfLines={1}>
                  {tallest}
                </Txt>
              </View>
              <Icon name="chevron" size={12} color={color.labelTertiary} />
            </Pressable>
          )}
        </View>
      )}

      {days.some((each) => each.records > 0) && (
        <View style={styles.key}>
          <View style={[styles.swatch, { backgroundColor: colours.gold }]} />
          <Txt variant="footnote" color={color.labelSecondary}>
            A gold roof is a day you broke a record.
          </Txt>
        </View>
      )}

      {days.length > 0 && (
        <View style={styles.button}>
          <PrimaryButton label={busy ? 'Making the picture…' : 'Share your skyline'} icon="share" tone="quiet" busy={busy} onPress={() => void share()} />
          <LiveLine>
            {line && (
              <Txt variant="footnote" color={color.labelSecondary} style={styles.center}>
                {line}
              </Txt>
            )}
          </LiveLine>
        </View>
      )}
    </PageScroll>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    page: { flex: 1, backgroundColor: color.groupedBackground },
    content: { padding: space[4], gap: space[4], paddingBottom: space[8], width: '100%', maxWidth: 600, alignSelf: 'center' },
    centred: { flexGrow: 1, justifyContent: 'center', alignItems: 'center' },
    center: { textAlign: 'center' },
    flex: { flex: 1, minWidth: 0 },
    tabular: { fontVariant: ['tabular-nums'] },
    button: { alignSelf: 'stretch', gap: space[2] },
    // The picture shared: the page's own gutters go with it.
    shot: { marginHorizontal: -space[4], marginTop: -space[2] },
    head: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[4], paddingTop: space[2] },
    years: { flexDirection: 'row', gap: space[2] },
    step: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: color.plate, ...shadow.plate },
    stepOnCard: { backgroundColor: color.brandWash, shadowOpacity: 0, boxShadow: 'none' },
    off: { opacity: 0.35 },
    flip: { transform: [{ rotate: '180deg' }] },
    card: { gap: space[2], padding: space[4], borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: color.plate, ...shadow.plate },
    dayHead: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
    row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingTop: space[3], borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.separator },
    badge: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: color.brandWash },
    key: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space[2] },
    swatch: { width: 12, height: 12, borderRadius: 3 },
  }),
);
