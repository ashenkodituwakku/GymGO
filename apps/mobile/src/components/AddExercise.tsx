/**
 * Adding exercises to a workout in progress: a search by name or muscle,
 * or, with nothing typed, moves for the muscles the workout already trains
 * (lib/exerciseLibrary.ts addableExercises). Tick as many as you like,
 * across searches (each shows as a chip under the search, to untick), then
 * Add: they join the end of the workout in the order ticked, planned as the
 * builder would plan them. Your own exercises (Pro) are offered with
 * GymGO's; at the foot, a way to make one.
 *
 * The same picker replaces an exercise (its menu's Replace exercise), in
 * that exercise's place, suggesting moves for the same muscles first
 * (replacementsFor).
 */

import { useRouter } from 'expo-router';
import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View, type TextInputInstance, type ViewInstance } from 'react-native';
import { SearchField } from './SearchField';
import { edgeFade } from './edgeFade';
import { rubberBand } from './rubberBand';
import { KIT_FILTERS, addableExercises, fitsKit, kitShort, kitText, replacementsFor, type KitFilter, type RecentExercise } from '@/lib/exerciseLibrary';
import { setsSummary } from '@/lib/training';
import { haptic } from '@/lib/haptics';
import { firstInList, searchList, useSearchListKeys } from '@/lib/searchListKeys';
import { color, face, radius, shadow, space, themed } from '@/lib/theme';
import { useApp } from '@/lib/app-state';
import { useOwnTraining } from '@/lib/ownTraining';
import { EXERCISES, addsWeight, exerciseName, ownExercises, type Exercise } from '@/lib/workout';
import { ExerciseTile } from './ExerciseGlyph';
import { Icon } from './Icon';
import Animated, { ZoomIn, ZoomOut, ReduceMotion } from 'react-native-reanimated';
import { FADE_IN, Pressable } from './motion';
import { Chip, PrimaryButton, Txt, useAnnouncer } from './ui';
import { formatDate } from '@/lib/dates';

// A chip for one ticked: it grows in, and shrinks away when unticked.
const CHIP_IN = ZoomIn.duration(180).reduceMotion(ReduceMotion.System);
const CHIP_OUT = ZoomOut.duration(120).reduceMotion(ReduceMotion.System);

export function AddExercise({
  inWorkout,
  onAdd,
  startOpen = false,
  recent = [],
  canGroup = false,
}: {
  inWorkout: string[];
  /** The exercises ticked, in the order they were ticked; `asGroup` when they're to be one superset or circuit. */
  onAdd: (exercises: Exercise[], asGroup?: boolean) => void;
  /** Several ticked can go in as one superset (a workout and the builder, where supersets are). */
  canGroup?: boolean;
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
  return <ExercisePicker inWorkout={inWorkout} recent={recent} onAddMany={onAdd} canGroup={canGroup} onPick={(exercise) => onAdd([exercise])} onClose={close} />;
}

/** The picker itself: adding to the workout, or, with `replacing`, putting one in that exercise's place. */
export function ExercisePicker({
  inWorkout,
  replacing,
  recent = [],
  onPick,
  onAddMany,
  canGroup = false,
  onClose,
}: {
  inWorkout: string[];
  /** The exercise being replaced, if this is Replace exercise. */
  replacing?: string;
  /** Adding with nothing typed: what you've done lately, first, with how it went. */
  recent?: RecentExercise[];
  /** Replace exercise's choice, made in one tap. */
  onPick: (exercise: Exercise) => void;
  /** Adding: every exercise ticked, in the order ticked, once Add is pressed. Without it, a tap adds one. */
  onAddMany?: (exercises: Exercise[], asGroup?: boolean) => void;
  /** Two or more ticked can be added as one superset or circuit. */
  canGroup?: boolean;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  // Adding several: the ones ticked so far, kept across searches and kit chips.
  const [ticked, setTicked] = useState<Exercise[]>([]);
  const many = !replacing && !!onAddMany;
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
  // The Yours chip shows while you have some of your own.
  const hasOwn = useMemo(() => ownExercises().some((exercise) => !exercise.own?.archived), [own]);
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
  const isTicked = (exercise: Exercise) => ticked.some((each) => each.id === exercise.id);
  const toggle = (exercise: Exercise) => {
    haptic.select();
    const on = !isTicked(exercise);
    setTicked((now) => (on ? [...now, exercise] : now.filter((each) => each.id !== exercise.id)));
    say(on ? `${exercise.name} ticked, ${ticked.length + 1} to add` : `${exercise.name} unticked${ticked.length > 1 ? `, ${ticked.length - 1} to add` : ''}`);
  };
  const addTicked = (asGroup = false) => {
    if (!ticked.length) return;
    haptic.success();
    onAddMany?.(ticked, asGroup);
    setTicked([]);
    close();
  };
  /** One to pick: its picture, name, and its kit (or, for one done lately, how it went last time). */
  const pickRow = (exercise: Exercise, index: number, last?: string) => {
    const on = many && isTicked(exercise);
    return (
    <Pressable
      key={exercise.id}
      onPress={() => {
        if (many) return toggle(exercise);
        haptic.success();
        onPick(exercise);
        close();
      }}
      accessibilityRole={many ? 'checkbox' : 'button'}
      aria-checked={many ? on : undefined}
      accessibilityLabel={`${many ? exercise.name : `${oldName ? 'Use' : 'Add'} ${exercise.name}`}. ${last ? `Last time ${last}` : kitText(exercise)}`}
      style={({ pressed }) => [styles.row, index > 0 && styles.line, on && styles.rowOn, pressed && { backgroundColor: color.fill }]}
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
      {many ? (
        // A round box that fills with the accent and a tick when it's chosen.
        <View style={[styles.tick, on && styles.tickOn]} aria-hidden>
          {on && <Icon name="check" size={13} color={color.onBrand} weight="bold" />}
        </View>
      ) : (
        <Icon name={oldName ? 'shuffle' : 'plus'} size={16} color={color.brand} />
      )}
    </Pressable>
    );
  };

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
      <SearchField
        ref={searchBox}
        value={query}
        onChange={setQuery}
        placeholder="Search by name or muscle"
        accessibilityLabel={oldName ? `Search exercises to use instead of ${oldName}, by name or muscle` : 'Search exercises to add, by name or muscle'}
        autoFocus
        // With a keyboard: the down arrow goes into the list (lib/searchListKeys.ts); Escape clears what's typed
        // and, with nothing typed, closes the picker as its × does (focus goes back to what opened it).
        onKey={(key) => {
          if (key === 'ArrowDown') {
            firstInList(LIST);
            return true;
          }
          if (key === 'Escape' && !query) {
            close();
            return true;
          }
        }}
      />
      <ScrollView {...rubberBand(edgeFade())} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} accessibilityLabel="Kit">
        {KIT_FILTERS.filter((item) => item.id !== 'yours' || hasOwn).map((item) => (
          <Chip key={item.id} label={item.label} selected={kit === item.id} onPress={() => setKit(item.id)} />
        ))}
      </ScrollView>
      {/* The ones ticked so far, whatever's searched: a tap unticks one. */}
      {many && ticked.length > 0 && (
        <Animated.View entering={FADE_IN} style={styles.chosen} role="group" accessibilityLabel="Ticked to add">
          {ticked.map((exercise) => (
            <Animated.View key={exercise.id} entering={CHIP_IN} exiting={CHIP_OUT}>
              <Pressable
                onPress={() => toggle(exercise)}
                accessibilityRole="button"
                accessibilityLabel={`Untick ${exercise.name}`}
                hitSlop={4}
                style={({ pressed }) => [styles.chosenChip, pressed && { opacity: 0.6 }]}
              >
                <Txt variant="footnote" color={color.brandOnTint} style={face('semibold')} numberOfLines={1}>
                  {exercise.name}
                </Txt>
                <Icon name="close" size={10} color={color.brandOnTint} weight="bold" />
              </Pressable>
            </Animated.View>
          ))}
        </Animated.View>
      )}
      {lately.length > 0 && (
        <>
          <Txt variant="eyebrow" color={color.labelSecondary}>
            RECENT
          </Txt>
          <View {...searchList(LIST)}>
            {lately.map((item, index) =>
              pickRow(item.exercise, index, `${setsSummary(item.sets, item.unit, addsWeight(item.exercise.id), item.exercise.id)} · ${formatDate(item.date, { day: 'numeric', month: 'short' })}`),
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
      {many && ticked.length > 0 && (
        <Animated.View entering={FADE_IN}>
          <PrimaryButton label={`Add ${ticked.length} ${ticked.length === 1 ? 'exercise' : 'exercises'}`} icon="plus" onPress={() => addTicked()} />
          {/* Back to back, as one superset (two) or circuit (more). */}
          {canGroup && ticked.length >= 2 && <PrimaryButton label={ticked.length === 2 ? 'Add as superset' : 'Add as circuit'} icon="shuffle" tone="quiet" onPress={() => addTicked(true)} />}
        </Animated.View>
      )}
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
    row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[2], paddingHorizontal: space[1], borderRadius: radius.md },
    line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.separator },
    flex: { flex: 1, minWidth: 0 },
    chips: { gap: space[2], paddingVertical: 2 },
    make: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingVertical: space[1] },
    rowOn: { backgroundColor: color.brandTint },
    tick: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: color.labelTertiary, alignItems: 'center', justifyContent: 'center' },
    tickOn: { borderColor: color.brand, backgroundColor: color.brand },
    chosen: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    chosenChip: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: 240, minHeight: 30, paddingHorizontal: space[3], borderRadius: radius.pill, backgroundColor: color.brandTint },
  }),
);
