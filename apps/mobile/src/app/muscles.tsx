/**
 * The muscle map: your body, each muscle lit by when you last trained it or
 * by its sets over 4 weeks (Pro, as Muscle balance is), and your last 12
 * weeks played through. Pick a muscle on the body or from the list to see
 * how you're doing with it and what trains it. In a browser the body is 3D
 * and poses for the muscle picked (components/solid/Body3D).
 *
 * It works without an account or a log too, as a way to find exercises.
 */

import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions, type ViewInstance } from 'react-native';
import { edgeFade } from '@/components/edgeFade';
import { ExerciseTile } from '@/components/ExerciseGlyph';
import { Icon } from '@/components/Icon';
import { Pressable } from '@/components/motion';
import { PageScroll } from '@/components/PageScroll';
import { useGlassRedraw } from '@/components/Redrawn';
import { rubberBand } from '@/components/rubberBand';
import { HEAT, heatShade } from '@/components/RecoveryMap';
import { ScreenOptions } from '@/components/ScreenOptions';
import { Body3D } from '@/components/solid/Body3D';
import type { SkylineHandle } from '@/components/solid/Skyline3D';
import { Chip, LiveLine, PrimaryButton, Segmented, Txt } from '@/components/ui';
import { useApp } from '@/lib/app-state';
import { kitShort } from '@/lib/exerciseLibrary';
import { formatDate } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { muscleBalance } from '@/lib/insights';
import { restLevels, setLevels, trainsIt, weekFrames, type Levels } from '@/lib/muscleMap';
import { usePageTitle } from '@/lib/pageTitle';
import { TAP } from '@/lib/pointer';
import { BANDS, recoveryMap } from '@/lib/recovery';
import { imageShareLine, shareViewAsImage } from '@/lib/shareImage';
import { color, face, radius, shadow, space, themed } from '@/lib/theme';
import { personalRecords } from '@/lib/training';
import { useTrainingLog } from '@/lib/useTraining';
import { MUSCLES, muscleLabel, type Muscle } from '@/lib/workout';

type Mode = 'rest' | 'sets';
const MODES: Array<{ value: Mode; label: string }> = [
  { value: 'rest', label: 'Last trained' },
  { value: 'sets', label: 'Sets in 4 weeks' },
];
const NONE: Levels = new Map();
/** Milliseconds a week shows for as your weeks play. */
const WEEK_MS = 620;
/** Exercises listed for a muscle before the rest. */
const SHOWN = 5;

const ago = (days: number | null) => (days === null ? 'Not in your log' : days === 0 ? 'Trained today' : days === 1 ? 'Trained yesterday' : `Trained ${days} days ago`);
const setsText = (sets: number) => `${Number.isInteger(sets) ? sets : sets.toFixed(1)} ${sets === 1 ? 'set' : 'sets'}`;

export default function MuscleMapScreen() {
  useGlassRedraw();
  usePageTitle('Muscle map');
  const router = useRouter();
  const { muscle: asked } = useLocalSearchParams<{ muscle?: string }>();
  const { account, billing, openPro } = useApp();
  const log = useTrainingLog(account.token);
  const { width } = useWindowDimensions();
  const [chosen, setChosen] = useState<Muscle | null>(MUSCLES.some((item) => item.id === asked) ? (asked as Muscle) : null);
  const [mode, setMode] = useState<Mode>('rest');
  const logged = log.sessions.length > 0;
  const rest = useMemo(() => new Map(recoveryMap(log.sessions).map((item) => [item.muscle, item])), [log.sessions]);
  const sets = useMemo(() => new Map(muscleBalance(log.sessions).muscles.map((item) => [item.muscle, item.sets])), [log.sessions]);
  const frames = useMemo(() => (billing.isPro && mode === 'sets' ? weekFrames(log.sessions) : []), [log.sessions, billing.isPro, mode]);
  // The heat colours of Progress's recovery map: the same facts, so the same colours.
  const shades = useMemo(() => new Map([...rest.values()].filter((item) => item.days !== null).map((item) => [item.muscle, item.days! <= 0 ? HEAT.today : item.days! <= 1 ? HEAT.yesterday : HEAT.days])), [rest]);
  const [week, setWeek] = useState<number | null>(null);
  const still = useMemo(() => (!logged ? NONE : mode === 'sets' ? setLevels(log.sessions) : restLevels(log.sessions)), [logged, mode, log.sessions]);
  const levels = week !== null && frames[week] ? frames[week].levels : still;
  const done = useMemo(() => personalRecords(log.sessions), [log.sessions]);
  const moves = useMemo(() => (chosen ? trainsIt(chosen, done) : []), [chosen, done]);

  // One week after another, then back to all four together.
  useEffect(() => {
    if (week === null) return;
    const next = setTimeout(() => setWeek(week + 1 < frames.length ? week + 1 : null), week + 1 < frames.length ? WEEK_MS : WEEK_MS * 2);
    return () => clearTimeout(next);
  }, [week, frames.length]);

  const choose = useCallback((muscle: Muscle | null) => {
    setWeek(null);
    setChosen(muscle);
  }, []);
  const stage = useRef<SkylineHandle>(null);
  const shot = useRef<ViewInstance>(null);
  const [busy, setBusy] = useState(false);
  const [line, setLine] = useState<string | null>(null);
  const share = async () => {
    setBusy(true);
    setLine(null);
    await stage.current?.hold(true);
    const outcome = await shareViewAsImage(shot, { name: 'muscle-map', title: 'My muscle map on GymGO' });
    await stage.current?.hold(false);
    setBusy(false);
    setLine(imageShareLine(outcome));
  };

  const about = (muscle: Muscle) => (mode === 'sets' ? `${setsText(sets.get(muscle) ?? 0)} in 4 weeks` : ago(rest.get(muscle)?.days ?? null));
  const lately = logged ? [...rest.values()].filter((item) => item.days !== null && item.days <= 3) : [];
  const summary = !logged
    ? `${TAP} a muscle to see what trains it.`
    : mode === 'sets'
      ? 'Brighter means more sets in the last 4 weeks.'
      : 'Brighter means trained more recently.';
  const spoken = logged && lately.length > 0 ? `Your body. Trained in the last 3 days: ${lately.map((item) => item.label).join(', ')}.` : 'A body with its muscles marked.';

  return (
    <PageScroll style={styles.page} contentContainerStyle={styles.content}>
      <ScreenOptions options={{ title: '' }} />
      <View ref={shot} collapsable={false} style={styles.shot}>
        <View style={styles.head}>
          <Txt variant="largeTitle" accessibilityRole="header" level={1}>
            Muscle map
          </Txt>
          <Txt variant="subhead" color={color.labelSecondary} style={styles.tabular}>
            {week !== null && frames[week] ? `Week of ${formatDate(frames[week].start, { day: 'numeric', month: 'long' })}` : summary}
          </Txt>
        </View>
        <Body3D
          ref={stage}
          levels={levels}
          shades={mode === 'rest' && logged ? shades : undefined}
          chosen={chosen}
          onChoose={choose}
          tag={chosen && (logged ? `${muscleLabel(chosen)} · ${about(chosen).replace(/^Trained /, '')}` : muscleLabel(chosen))}
          height={Math.round(Math.min(Math.max(width, 370), 500))}
          turning={week !== null ? (frames.length * WEEK_MS) / 1000 : null}
          label={spoken}
        />
      </View>

      {logged && mode === 'rest' && (
        <View style={styles.legend} aria-hidden>
          {BANDS.map((band) => (
            <View key={band.id} style={styles.key}>
              <View style={[styles.swatch, { backgroundColor: heatShade(band.id) }]} />
              <Txt variant="caption" color={color.labelSecondary}>
                {band.label}
              </Txt>
            </View>
          ))}
        </View>
      )}

      {week !== null && (
        <View style={styles.weeks} aria-hidden>
          {frames.map((frame, at) => (
            <View key={frame.start} style={[styles.week, at <= week && styles.weekOn]} />
          ))}
        </View>
      )}

      <ScrollView {...rubberBand(edgeFade())} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipRow} accessibilityLabel="Muscles">
        {MUSCLES.map((item) => (
          <Chip key={item.id} label={item.label} selected={chosen === item.id} onPress={() => choose(chosen === item.id ? null : item.id)} />
        ))}
      </ScrollView>

      {chosen && (
        <View style={styles.card}>
          <LiveLine>
            <Txt variant="title2" accessibilityRole="header" level={2}>
              {muscleLabel(chosen)}
            </Txt>
            <Txt variant="subhead" color={color.labelSecondary}>
              {logged
                ? `${ago(rest.get(chosen)?.days ?? null)}${billing.isPro ? ` · ${setsText(sets.get(chosen) ?? 0)} in 4 weeks` : ''}`
                : `${moves.length} exercises work it most.`}
            </Txt>
          </LiveLine>
          <View>
            {moves.slice(0, SHOWN).map((exercise, at) => {
              const times = done.get(exercise.id)?.sessions ?? 0;
              return (
                <Pressable
                  key={exercise.id}
                  onPress={() => {
                    haptic.select();
                    router.push({ pathname: '/progress/[exercise]', params: { exercise: exercise.id } });
                  }}
                  accessibilityRole="link"
                  accessibilityLabel={`${exercise.name}. ${kitShort(exercise)}${times ? `, done ${times} ${times === 1 ? 'time' : 'times'}` : ''}`}
                  style={({ pressed }) => [styles.row, at > 0 && styles.rowLine, pressed && { opacity: 0.7 }]}
                >
                  <ExerciseTile exerciseId={exercise.id} size={44} />
                  <View style={styles.flex}>
                    <Txt variant="body" style={face('medium')} numberOfLines={2}>
                      {exercise.name}
                    </Txt>
                    <Txt variant="footnote" color={color.labelSecondary} numberOfLines={1}>
                      {`${kitShort(exercise)}${times ? ` · done ${times}×` : ''}`}
                    </Txt>
                  </View>
                  <Icon name="chevron" size={13} color={color.labelTertiary} />
                </Pressable>
              );
            })}
          </View>
          {moves.length > SHOWN && (
            <PrimaryButton label={`All ${moves.length} for ${muscleLabel(chosen).toLowerCase()}`} tone="quiet" onPress={() => router.push({ pathname: '/exercises', params: { muscle: chosen } })} />
          )}
        </View>
      )}

      {logged && (
        <View style={styles.tools}>
          <Segmented
            options={MODES}
            value={mode}
            onChange={(next: Mode) => {
              haptic.select();
              if (next === 'sets' && !billing.isPro) return openPro('balance');
              setWeek(null);
              setMode(next);
            }}
          />
          {!billing.isPro && (
            <Txt variant="caption" color={color.labelSecondary} style={styles.center}>
              Sets come with GymGO Pro.
            </Txt>
          )}
          {mode === 'sets' && frames.length > 0 && (
            <PrimaryButton
              label={week === null ? 'Play your last 12 weeks' : 'Stop'}
              icon={week === null ? 'play' : 'pause'}
              tone="quiet"
              onPress={() => {
                haptic.select();
                setChosen(null);
                setWeek(week === null ? 0 : null);
              }}
            />
          )}
          <PrimaryButton label={busy ? 'Making the picture…' : 'Share your muscle map'} icon="share" tone="quiet" busy={busy} onPress={() => void share()} />
          <LiveLine>
            {line && (
              <Txt variant="footnote" color={color.labelSecondary} style={styles.center}>
                {line}
              </Txt>
            )}
          </LiveLine>
          <Txt variant="caption" color={color.labelSecondary} style={styles.center}>
            From your workout log. It shows what you trained, not whether a muscle is ready to train again.
          </Txt>
        </View>
      )}
    </PageScroll>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    page: { flex: 1, backgroundColor: color.groupedBackground },
    content: { padding: space[4], gap: space[4], paddingBottom: space[8], width: '100%', maxWidth: 600, alignSelf: 'center' },
    flex: { flex: 1, minWidth: 0 },
    center: { textAlign: 'center' },
    tabular: { fontVariant: ['tabular-nums'] },
    // The picture shared: the page's own gutters go with it.
    shot: { marginHorizontal: -space[4], marginTop: -space[2] },
    head: { gap: 2, paddingHorizontal: space[4], paddingTop: space[2] },
    chipRow: { marginHorizontal: -space[4], flexGrow: 0 },
    chips: { gap: space[2], paddingHorizontal: space[4] },
    legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space[3], rowGap: 6, justifyContent: 'center' },
    key: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    swatch: { width: 12, height: 12, borderRadius: 4, borderWidth: StyleSheet.hairlineWidth, borderColor: color.separator },
    weeks: { flexDirection: 'row', gap: 4 },
    week: { flex: 1, height: 4, borderRadius: 2, backgroundColor: color.fillStrong },
    weekOn: { backgroundColor: color.brand },
    card: { gap: space[3], padding: space[4], borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: color.plate, ...shadow.plate },
    row: { flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: 60, paddingVertical: space[2] },
    rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.separator },
    tools: { gap: space[3] },
  }),
);
