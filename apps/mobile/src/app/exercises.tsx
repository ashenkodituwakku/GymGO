/**
 * Exercises: every move GymGO plans, found by name or muscle and by the kit
 * you have (lib/exerciseLibrary.ts). Each opens its own page: how to do it,
 * what it works, what it needs, swaps for the same muscle, and your sets.
 * Your own exercises (Pro) head the list, with a way to make one; a search
 * or filter finds them among GymGO's.
 */

import { useRouter } from 'expo-router';
import { memo, startTransition, useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Halves, useWideContent } from '@/components/Columns';
import { ExerciseTile } from '@/components/ExerciseGlyph';
import { Icon } from '@/components/Icon';
import { Pressable, Pressy } from '@/components/motion';
import { PageScroll } from '@/components/PageScroll';
import { useGlassRedraw } from '@/components/Redrawn';
import { Chip, Txt, useAnnouncer } from '@/components/ui';
import { ScreenOptions } from '@/components/ScreenOptions';
import { useApp } from '@/lib/app-state';
import { KIT_FILTERS, groupLabel, kitShort, kitText, libraryGroups, type KitFilter } from '@/lib/exerciseLibrary';
import { usePageTitle } from '@/lib/pageTitle';
import { color, face, radius, shadow, space, themed } from '@/lib/theme';
import { personalRecords } from '@/lib/training';
import { useTrainingLog } from '@/lib/useTraining';
import { useOwnTraining } from '@/lib/ownTraining';
import { EXERCISES, MUSCLES, exerciseById, exerciseName, ownExercises, type Muscle } from '@/lib/workout';
import { edgeFade } from '@/components/edgeFade';
import { rubberBand } from '@/components/rubberBand';
import { SearchField } from '@/components/SearchField';

export default function ExercisesScreen() {
  useGlassRedraw();
  const wide = useWideContent();
  usePageTitle('Exercises');
  const router = useRouter();
  const { account, billing, openPro } = useApp();
  const log = useTrainingLog(account.token);
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<Muscle | null>(null);
  const [kit, setKit] = useState<KitFilter>('any');
  // The list follows the search and the chips a moment behind them, so each letter shows as you type it, and a chip
  // lights under your finger, before the list (up to 96 moves with their pictures) is drawn again.
  const listQuery = useDeferredValue(query);
  const listMuscle = useDeferredValue(muscle);
  const listKit = useDeferredValue(kit);
  const browsing = listQuery.trim() === '' && listMuscle === null && listKit === 'any';
  // Yours: listed at the top while browsing, found among GymGO's by a search or filter.
  const ownState = useOwnTraining();
  const mine = useMemo(() => ownExercises(), [ownState]);
  const groups = useMemo(
    () => libraryGroups({ query: listQuery, muscle: listMuscle, kit: listKit }, browsing ? EXERCISES : [...mine, ...EXERCISES]),
    [listQuery, listMuscle, listKit, browsing, mine],
  );
  const count = groups.reduce((sum, group) => sum + group.exercises.length, 0);
  // In a browser, the count under the filters changed without a screen reader hearing it: once you pause
  // after searching or choosing a muscle or kit, it's read out.
  const countLine = count === 0 ? 'No exercises match.' : `${count} exercise${count === 1 ? '' : 's'}`;
  const { say, region: countSaid } = useAnnouncer();
  const filtered = query.trim() !== '' || muscle !== null || kit !== 'any';
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (filtered) setTouched(true);
  }, [filtered]);
  useEffect(() => {
    if (Platform.OS !== 'web' || !touched) return;
    const timer = setTimeout(() => say(countLine), 700);
    return () => clearTimeout(timer);
  }, [touched, countLine, query, muscle, kit, say]);
  // How many times you've done each, for a quiet "Done 4 times".
  const done = useMemo(() => personalRecords(log.sessions), [log.sessions]);
  // Your most-done moves, first: a strip to jump straight back to them.
  const yours = useMemo(
    () =>
      [...done]
        // GymGO's exercises and yours (a deleted one of yours no longer offered).
        .filter(([id]) => { const exercise = exerciseById(id); return exercise !== undefined && !exercise.own?.archived; })
        .sort(([, a], [, b]) => b.sessions - a.sessions)
        .slice(0, 8)
        .map(([id, record]) => ({ id, name: exerciseName(id), sessions: record.sessions })),
    [done],
  );
  // The same function from one letter to the next, for the memoised list (ExerciseGroups).
  const open = useCallback((id: string) => router.push({ pathname: '/progress/[exercise]', params: { exercise: id } }), [router]);
  const makeOwn = () => (billing.isPro ? router.push('/exercise-edit') : openPro('exercises'));

  return (
    <PageScroll style={styles.page} contentContainerStyle={[styles.content, wide]} keyboardShouldPersistTaps="handled">
      <ScreenOptions options={{ title: 'Exercises' }} />
      <SearchField value={query} onChange={setQuery} placeholder="Search by name or muscle" accessibilityLabel="Search exercises by name or muscle" cancel />

      {browsing && yours.length > 0 && (
        <View style={styles.section}>
          <Txt variant="eyebrow" color={color.labelSecondary} accessibilityRole="header" level={2} style={styles.eyebrow}>
            DONE MOST
          </Txt>
          <ScrollView {...rubberBand(edgeFade())} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.yours}>
            {yours.map((item) => (
              <Pressy
                key={item.id}
                onPress={() => open(item.id)}
                accessibilityRole="button"
                accessibilityLabel={`${item.name}, done ${item.sessions} time${item.sessions === 1 ? '' : 's'}`}
                style={styles.yourCard}
              >
                <ExerciseTile exerciseId={item.id} size={48} />
                {/* Three lines and a wider card: at two, "Incline dumbbell press" lost its "press". */}
                <Txt variant="footnote" style={face('semibold')} numberOfLines={3}>
                  {item.name}
                </Txt>
                <Txt variant="caption" color={color.labelSecondary}>
                  {`${item.sessions}×`}
                </Txt>
              </Pressy>
            ))}
          </ScrollView>
        </View>
      )}

      {browsing && (
        <View style={styles.section}>
          <Txt variant="eyebrow" color={color.labelSecondary} accessibilityRole="header" level={2} style={styles.eyebrow}>
            {mine.length > 0 ? `YOUR OWN · ${mine.length}` : 'YOUR OWN'}
          </Txt>
          <View style={styles.group}>
            {mine.map((exercise, index) => (
              <Pressable
                key={exercise.id}
                onPress={() => open(exercise.id)}
                accessibilityRole="button"
                accessibilityLabel={`${exercise.name}, your own. ${kitText(exercise)}`}
                style={({ pressed }) => [styles.row, index > 0 && styles.rowLine, pressed && { backgroundColor: color.fill }]}
              >
                <ExerciseTile exerciseId={exercise.id} size={44} />
                <View style={styles.flex}>
                  <Txt variant="body" style={face('medium')} numberOfLines={2}>
                    {exercise.name}
                  </Txt>
                  <Txt variant="footnote" color={color.labelSecondary} numberOfLines={2}>
                    {kitShort(exercise)}
                  </Txt>
                </View>
                <Icon name="chevron" size={13} color={color.labelTertiary} />
              </Pressable>
            ))}
            <Pressable
              onPress={makeOwn}
              accessibilityRole="button"
              accessibilityLabel={billing.isPro ? 'Make your own exercise' : 'Make your own exercise, with GymGO Pro'}
              style={({ pressed }) => [styles.row, mine.length > 0 && styles.rowLine, pressed && { backgroundColor: color.fill }]}
            >
              <View style={styles.plus}>
                <Icon name="plus" size={18} color={color.brandOnTint} />
              </View>
              <View style={styles.flex}>
                <Txt variant="body" color={color.brand} style={face('semibold')}>
                  {billing.isPro ? 'Make your own exercise' : 'Make your own exercise · Pro'}
                </Txt>
                <Txt variant="footnote" color={color.labelSecondary}>
                  For a move GymGO doesn’t list, with its own records and history
                </Txt>
              </View>
            </Pressable>
          </View>
        </View>
      )}

      <ScrollView {...rubberBand(edgeFade())} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} accessibilityLabel="Kit">
        {KIT_FILTERS.filter((item) => item.id !== 'yours' || mine.length > 0).map((item) => (
          <Chip key={item.id} label={item.label} selected={kit === item.id} onPress={() => setKit(item.id)} />
        ))}
      </ScrollView>
      <ScrollView {...rubberBand(edgeFade())} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} accessibilityLabel="Muscle">
        <Chip label="Every muscle" selected={muscle === null} onPress={() => setMuscle(null)} />
        {MUSCLES.map((item) => (
          <Chip key={item.id} label={item.label} selected={muscle === item.id} onPress={() => setMuscle(muscle === item.id ? null : item.id)} />
        ))}
      </ScrollView>

      <Txt variant="footnote" color={color.labelSecondary}>
        {countLine}
      </Txt>
      {countSaid}

      {count === 0 && (
        <View style={styles.empty}>
          <Icon name="search" size={28} color={color.labelTertiary} />
          <Txt variant="subhead" color={color.labelSecondary} style={styles.centre}>
            Try fewer words, another muscle or Any kit.
          </Txt>
        </View>
      )}

      <ExerciseGroups groups={groups} done={done} onOpen={open} />
    </PageScroll>
  );
}

/** Moves drawn the first time before the rest (ExerciseGroups): more than a tall screen's worth. */
const FIRST_ROWS = 20;

/**
 * GymGO's moves, by muscle: up to 96 rows with their pictures. Memoised: a letter typed in the search redraws the box at
 * once and this only when the search behind it (useDeferredValue) catches up. Drawn with every letter, the first ones
 * took a quarter of a second each on a slowed-down iPhone.
 */
const ExerciseGroups = memo(function ExerciseGroups({
  groups,
  done,
  onOpen,
}: {
  groups: ReturnType<typeof libraryGroups>;
  done: ReturnType<typeof personalRecords>;
  onOpen: (id: string) => void;
}) {
  useGlassRedraw();
  // The first time, the first screenfuls of moves come at once and the rest a frame later, as a transition (as
  // Explore's list does): every move and its picture together held the page back on opening.
  const [allRows, setAllRows] = useState(false);
  useEffect(() => {
    if (allRows) return;
    const frame = requestAnimationFrame(() => startTransition(() => setAllRows(true)));
    return () => cancelAnimationFrame(frame);
  }, [allRows]);
  const shown = useMemo(() => {
    if (allRows) return groups;
    let left = FIRST_ROWS;
    const first: typeof groups = [];
    for (const group of groups) {
      if (left <= 0) break;
      first.push({ ...group, exercises: group.exercises.slice(0, left) });
      left -= group.exercises.length;
    }
    return first;
  }, [groups, allRows]);
  const section = (group: (typeof shown)[number]) => (
        <View key={group.muscle} style={styles.section}>
          <Txt variant="eyebrow" color={color.labelSecondary} accessibilityRole="header" level={2} style={styles.eyebrow}>
            {`${groupLabel(group.muscle).toUpperCase()} · ${(groups.find((full) => full.muscle === group.muscle) ?? group).exercises.length}`}
          </Txt>
          <View style={styles.group}>
            {group.exercises.map((exercise, index) => {
              const times = done.get(exercise.id)?.sessions ?? 0;
              return (
                <Pressable
                  key={exercise.id}
                  onPress={() => onOpen(exercise.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`${exercise.name}. ${kitText(exercise)}${times ? `. Done ${times} time${times === 1 ? '' : 's'}` : ''}`}
                  style={({ pressed }) => [styles.row, index > 0 && styles.rowLine, pressed && { backgroundColor: color.fill }]}
                >
                  <ExerciseTile exerciseId={exercise.id} size={44} />
                  <View style={styles.flex}>
                    <Txt variant="body" style={face('medium')} numberOfLines={2}>
                      {exercise.name}
                    </Txt>
                    <Txt variant="footnote" color={color.labelSecondary} numberOfLines={2}>
                      {kitShort(exercise)}
                    </Txt>
                  </View>
                  {times > 0 && (
                    <View style={styles.badge}>
                      <Txt variant="caption" color={color.brandOnTint} style={face('semibold')}>
                        {`${times}×`}
                      </Txt>
                    </View>
                  )}
                  <Icon name="chevron" size={13} color={color.labelTertiary} />
                </Pressable>
              );
            })}
          </View>
        </View>
  );
  // Two columns, each about as long, read down one and then the other.
  const all = groups.reduce((sum, group) => sum + group.exercises.length + 1, 0);
  let before = 0;
  const half = groups.findIndex((group) => (before += group.exercises.length + 1) >= all / 2) + 1;
  if (groups.length < 2) return <>{shown.map(section)}</>;
  return <Halves gap={space[3]} first={shown.slice(0, half).map(section)} second={shown.slice(half).map(section)} />;
});

const styles = themed(() =>
  StyleSheet.create({
    page: { flex: 1, backgroundColor: color.groupedBackground },
    content: { padding: space[4], paddingBottom: space[8], gap: space[3], width: '100%', maxWidth: 640, alignSelf: 'center' },
    chips: { gap: space[2], paddingRight: space[4] },
    yours: { gap: space[2], paddingRight: space[4], paddingBottom: space[1] },
    yourCard: {
      width: 148,
      gap: space[1],
      padding: space[3],
      borderRadius: radius.lg,
      borderCurve: 'continuous',
      backgroundColor: color.plate,
      ...shadow.plate,
    },
    badge: { paddingHorizontal: space[2], paddingVertical: 3, borderRadius: radius.pill, backgroundColor: color.brandTint },
    plus: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: color.brandTint },
    section: { gap: space[2] },
    eyebrow: { marginTop: space[2], marginLeft: space[4] },
    group: { backgroundColor: color.plate, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden', ...shadow.plate },
    row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[4], paddingVertical: space[2] + 2, minHeight: 60 },
    rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.separator },
    flex: { flex: 1, minWidth: 0, gap: 2 },
    empty: { alignItems: 'center', gap: space[2], paddingVertical: space[6] },
    centre: { textAlign: 'center' },
  }),
);
