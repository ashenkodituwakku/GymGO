/**
 * Adding an exercise to a workout in progress: a search by name or muscle,
 * or, with nothing typed, moves for the muscles the workout already trains
 * (lib/exerciseLibrary.ts addableExercises). The one picked joins the end
 * of the workout, planned as the builder would plan it. Your own exercises
 * (Pro) are offered with GymGO's; at the foot, a way to make one.
 *
 * The same picker replaces an exercise (its menu's Replace exercise), in
 * that exercise's place, suggesting moves for the same muscles first
 * (replacementsFor).
 */

import { useRouter } from 'expo-router';
import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View, type TextInputInstance, type ViewInstance } from 'react-native';
import { edgeFade } from './edgeFade';
import { rubberBand } from './rubberBand';
import { KIT_FILTERS, addableExercises, fitsKit, kitShort, kitText, replacementsFor, type KitFilter, type RecentExercise } from '@/lib/exerciseLibrary';
import { setsSummary } from '@/lib/training';
import { haptic } from '@/lib/haptics';
import { firstInList, searchList, useSearchListKeys } from '@/lib/searchListKeys';
import { FIELD_FRAME, color, face, radius, shadow, space, themed } from '@/lib/theme';
import { useApp } from '@/lib/app-state';
import { useOwnTraining } from '@/lib/ownTraining';
import { EXERCISES, addsWeight, exerciseName, ownExercises, type Exercise } from '@/lib/workout';
import { ExerciseTile } from './ExerciseGlyph';
import { Icon } from './Icon';
import { Pressable } from './motion';
import { Chip, Input, PrimaryButton, Txt, useAnnouncer } from './ui';
import { formatDate } from '@/lib/dates';

export function AddExercise({
  inWorkout,
  onAdd,
  startOpen = false,
  recent = [],
}: {
  inWorkout: string[];
  onAdd: (exercise: Exercise) => void;
  startOpen?: boolean;
  /** What you've done lately, offered first (lib/exerciseLibrary.ts recentExercises). */
  recent?: RecentExercise[];
}) {
  const [open, setOpen] = useState(startOpen);
  // Closing hands keyboard focus back to the button that opened it, rather than to the page.
  const button = useRef<ViewInstance>(null);
  const close = () => {
    setOpen(false);
    requestAnimationFrame(() => (button.current as unknown as { focus?: () => void } | null)?.focus?.());
  };

  if (!open) {
    return (
      <PrimaryButton
        focusRef={button}
        label="Add an exercise"
        icon="plus"
        tone="quiet"
        onPress={() => {
          haptic.tap();
          setOpen(true);
        }}
      />
    );
  }
  return <ExercisePicker inWorkout={inWorkout} recent={recent} onPick={onAdd} onClose={close} />;
}

/** The picker itself: adding to the workout, or, with `replacing`, putting one in that exercise's place. */
export function ExercisePicker({
  inWorkout,
  replacing,
  recent = [],
  onPick,
  onClose,
}: {
  inWorkout: string[];
  /** The exercise being replaced, if this is Replace exercise. */
  replacing?: string;
  /** Adding with nothing typed: what you've done lately, first, with how it went. */
  recent?: RecentExercise[];
  onPick: (exercise: Exercise) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const searchBox = useRef<TextInputInstance>(null);
  // Its own name for the arrow keys (lib/searchListKeys.ts): Replace's picker and Add's can both be open.
  const LIST = `exercise-picker${useId()}`;
  useSearchListKeys(LIST, searchBox);
  // Only moves for the kit you have to hand (dumbbells, a cable…), as the exercise library filters.
  const [kit, setKit] = useState<KitFilter>('any');
  const router = useRouter();
  const { billing, openPro } = useApp();
  // Yours first, then GymGO's; read again when yours change.
  const own = useOwnTraining();
  const pool = useMemo(() => [...ownExercises(), ...EXERCISES].filter((exercise) => fitsKit(exercise, kit)), [own, kit]);
  // The list a moment behind the search box, so a letter shows as it's typed and the list is drawn after.
  const listQuery = useDeferredValue(query);
  const found = useMemo(
    () => (replacing ? replacementsFor(listQuery, inWorkout, replacing, 8, pool) : addableExercises(listQuery, inWorkout, 8, pool)),
    [listQuery, inWorkout, replacing, pool],
  );
  const oldName = replacing ? exerciseName(replacing) : null;
  // In a browser, the list changes as you type or pick a kit, which a screen reader didn't mention: once
  // you pause, it hears how many match, or the line that says nothing does.
  const { say, region: matchesSaid } = useAnnouncer();
  const searched = query.trim() !== '' || kit !== 'any';
  const noMatch = kit !== 'any' ? 'No exercise matches with that kit. Try Any kit, or fewer letters.' : 'No exercise matches. Try fewer letters, or a muscle, like “back”.';
  useEffect(() => {
    if (Platform.OS !== 'web' || !searched) return;
    const timer = setTimeout(() => say(found.length ? `${found.length} match${found.length === 1 ? '' : 'es'} below.` : noMatch), 700);
    return () => clearTimeout(timer);
  }, [searched, query, kit, found.length, noMatch, say]);
  // Recent first while browsing to add; the suggestions under them leave those out.
  const lately = !replacing && !query.trim() ? recent.filter((item) => fitsKit(item.exercise, kit)) : [];
  const lateIds = new Set(lately.map((item) => item.exercise.id));
  const suggested = found.filter((exercise) => !lateIds.has(exercise.id));
  const close = () => {
    setQuery('');
    onClose();
  };
  /** One to pick: its picture, name, and its kit (or, for one done lately, how it went last time). */
  const pickRow = (exercise: Exercise, index: number, last?: string) => (
    <Pressable
      key={exercise.id}
      onPress={() => {
        haptic.success();
        onPick(exercise);
        close();
      }}
      accessibilityRole="button"
      accessibilityLabel={`${oldName ? 'Use' : 'Add'} ${exercise.name}. ${last ? `Last time ${last}` : kitText(exercise)}`}
      style={({ pressed }) => [styles.row, index > 0 && styles.line, pressed && { backgroundColor: color.fill }]}
    >
      <ExerciseTile exerciseId={exercise.id} size={36} />
      <View style={styles.flex}>
        <Txt variant="subhead" style={face('semibold')} numberOfLines={2}>
          {exercise.name}
        </Txt>
        <Txt variant="caption" color={color.labelSecondary} numberOfLines={1}>
          {last ?? kitShort(exercise)}
        </Txt>
      </View>
      <Icon name={oldName ? 'shuffle' : 'plus'} size={16} color={color.brand} />
    </Pressable>
  );

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Txt variant="headline" style={styles.flex}>
          {oldName ? `Replace ${oldName}` : 'Add an exercise'}
        </Txt>
        <Pressable
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel={oldName ? `Keep ${oldName}` : 'Close without adding'}
          hitSlop={10}
          style={({ pressed }) => [styles.close, pressed && { opacity: 0.6 }]}
        >
          <Icon name="close" size={14} color={color.labelSecondary} />
        </Pressable>
      </View>
      <View {...FIELD_FRAME} style={styles.search}>
        <Icon name="search" size={16} color={color.labelSecondary} />
        <Input
          ref={searchBox}
          value={query}
          onChangeText={setQuery}
          placeholder="Search by name or muscle"
          accessibilityLabel={oldName ? `Search exercises to use instead of ${oldName}, by name or muscle` : 'Search exercises to add, by name or muscle'}
          autoFocus
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          // With a keyboard, Escape does what it does in a search box: clears what's typed, and, with
          // nothing typed, closes the picker as its × does (focus goes back to what opened it).
          onKeyPress={
            Platform.OS === 'web'
              ? (event) => {
                  // The down arrow goes into the list (lib/searchListKeys.ts).
                  if (event.nativeEvent.key === 'ArrowDown') return void firstInList(LIST);
                  if (event.nativeEvent.key !== 'Escape') return;
                  if (query) setQuery('');
                  else close();
                }
              : undefined
          }
          style={styles.input}
        />
      </View>
      <ScrollView {...rubberBand(edgeFade())} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} accessibilityLabel="Kit">
        {KIT_FILTERS.map((item) => (
          <Chip key={item.id} label={item.label} selected={kit === item.id} onPress={() => setKit(item.id)} />
        ))}
      </ScrollView>
      {lately.length > 0 && (
        <>
          <Txt variant="eyebrow" color={color.labelSecondary}>
            RECENT
          </Txt>
          <View {...searchList(LIST)}>
            {lately.map((item, index) =>
              pickRow(item.exercise, index, `${setsSummary(item.sets, item.unit, addsWeight(item.exercise.id))} · ${formatDate(item.date, { day: 'numeric', month: 'short' })}`),
            )}
          </View>
        </>
      )}
      <Txt variant="eyebrow" color={color.labelSecondary}>
        {found.length === 0 && (query.trim() || kit !== 'any') ? 'NO MATCHES' : query.trim() ? 'MATCHES' : oldName ? 'FOR THE SAME MUSCLES' : 'FOR THE MUSCLES YOU’RE TRAINING'}
      </Txt>
      {(query.trim() !== '' || kit !== 'any') && found.length === 0 && (
        <Txt variant="footnote" color={color.labelSecondary}>
          {noMatch}
        </Txt>
      )}
      <View {...searchList(LIST)}>{suggested.map((exercise, index) => pickRow(exercise, index))}</View>
      {matchesSaid}
      <Pressable
        onPress={() => {
          haptic.select();
          if (!billing.isPro) return openPro('exercises');
          router.push('/exercise-edit');
        }}
        accessibilityRole="button"
        accessibilityLabel={billing.isPro ? 'Make your own exercise' : 'Make your own exercise, with GymGO Pro'}
        style={({ pressed }) => [styles.make, pressed && { opacity: 0.6 }]}
      >
        <Icon name="plus" size={13} color={color.brand} />
        <Txt variant="footnote" color={color.brand} style={face('semibold')}>
          {billing.isPro ? 'Not here? Make your own exercise' : 'Not here? Make your own exercise · Pro'}
        </Txt>
      </Pressable>
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    card: { gap: space[2], padding: space[4], borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: color.plate, ...shadow.plate },
    head: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
    close: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: color.fill },
    search: { flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: space[3], minHeight: 44, borderRadius: radius.pill, backgroundColor: color.fill },
    input: { flex: 1, minWidth: 0, fontSize: 17, paddingVertical: space[2], color: color.label, borderWidth: 0 },
    row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[2], paddingHorizontal: space[1], borderRadius: radius.md },
    line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.separator },
    flex: { flex: 1, minWidth: 0 },
    chips: { gap: space[2], paddingVertical: 2 },
    make: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingVertical: space[1] },
  }),
);
