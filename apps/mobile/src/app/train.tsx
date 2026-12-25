/**
 * Doing a workout: tick each set as you go, with last time's numbers beside
 * it, a rest timer between sets, and the plates to put on the bar. Kept on
 * this device until you finish, then saved to your account, where it shows
 * any records you broke.
 */

import { FOCUS_FROM_CODE, focusKeyWhenDrawn, focusNextWhenGone, useFocusOnArrival } from '@/lib/focusNext';
import { programmeProgress, programmeTarget, programmeTitle } from '@/lib/programmes';
import { useProgramme } from '@/lib/programmeStore';
import { router as opens, useFocusEffect, useRouter } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import { Fragment, memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions, type ScrollViewInstance, type ViewInstance } from 'react-native';
import Animated, { FadeInDown, FadeOutDown, ReduceMotion, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { ARRIVE_CURVE, EASE_OUT, FADE_IN, LEAVE_CURVE, POP_IN, Pressable, Pressy, useFillBar, usePop } from '@/components/motion';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Glass } from '@/components/Glass';
import { Icon, type IconName } from '@/components/Icon';
import { CountUp } from '@/components/CountUp';
import { AgainstLast } from '@/components/AgainstLast';
import { GoalsDone } from '@/components/GoalsDone';
import { HeroMark } from '@/components/HeroMark';
import { useGlassRedraw } from '@/components/Redrawn';
import { Chip, Input, PrimaryButton, Segmented, Txt, LiveLine, useAnnouncer } from '@/components/ui';
import { ChoiceSheet, askActionsNatively, type SheetAction } from '@/components/ChoiceSheet';
import { PairSheet } from '@/components/PairSheet';
import { ReorderSheet } from '@/components/ReorderSheet';
import { KIND_INK, KIND_MESSAGE, KIND_OPTIONS, REMOVE_SET, RpePicker, askSetKindNatively, RpeCell, RpeHead } from '@/components/SetKinds';
import { ExerciseNote, focusKeyed as noteFocusKey } from '@/components/ExerciseNote';
import { useExerciseNote } from '@/lib/exerciseNotes';
import { leadExercise } from '@/lib/exerciseGlyphs';
import { endSession, startSession, updateSession, useActiveSession, type ActiveItem } from '@/lib/activeSession';
import { againPlan, emptyWorkoutName } from '@/lib/again';
import { addedPlan, agoLabel, daysAgo, recentExercises } from '@/lib/exerciseLibrary';
import { AddExercise, ExercisePicker } from '@/components/AddExercise';
import { MuscleBars } from '@/components/MuscleSplit';
import { WorkoutPhotos } from '@/components/WorkoutPhotos';
import { PlanNote } from '@/components/PlanNote';
import { friendWorkoutPlan, muscleSplit } from '@/lib/feed';
import { ApiError, api, apiBase, type SavedWorkout } from '@/lib/api';
import { CoachNote } from '@/components/CoachNote';
import { ProBadge } from '@/components/ProBadge';
import { useApp } from '@/lib/app-state';
import { haptic } from '@/lib/haptics';
import { HELD, heldWorkout, holdWorkout } from '@/lib/heldWorkout';
import { playSound, usePrimeOnFirstTap } from '@/lib/sounds';
import { cancelRestAlert, scheduleRestAlert } from '@/lib/restAlert';
import { compareWithLast, signed, type Compared } from '@/lib/compare';
import { previousSet } from '@/lib/previous';
import { RECORD_WORD, bestRecord, recordLine } from '@/lib/records';
import { upNextLine } from '@/lib/restNext';
import { QuickLog } from '@/components/QuickLog';
import type { QuickLogged } from '@/lib/quickLog';
import { holdForLater, isWaiting, useIdNow } from '@/lib/outbox';
import { restIsOver, setRestLeft, timeLeft } from '@/lib/restOver';
import { NewMedals } from '@/components/NewMedals';
import { imageShareLine, shareViewAsImage } from '@/lib/shareImage';
import { templateDayName, upNext, workoutTitle } from '@/lib/templates';
import { RecordCard } from '@/components/Celebrate';
import { Celebration } from '@/components/Celebration';
import { celebrationFor } from '@/lib/celebrations';
import { alpha } from '@/lib/looks';
import { LOOKS, color, currentLook, face, radius, shadow, space, themed, type } from '@/lib/theme';
import {
  barFor,
  PLATES,
  bestSoFar,
  clockLabel,
  spokenClock,
  finishedAtFor,
  draftToLogged,
  durationLabel,
  formatWeight,
  typedWeight,
  weightShown,
  fromKg,
  lastTime,
  parseReps,
  parseWeight,
  personalRecords,
  recordsBroken,
  repRange,
  restLabel,
  setCount,
  setTags,
  setsSummary,
  toKg,
  unitFor,
  volumeKg,
  bestPace,
  pacePer,
  stepWarmUps,
  warmUpSets,
  type WarmUpStyle,
  weightFor,
  workingIndex,
  withWarmUps,
  type NewRecord,
  type SetKind,
  type Target,
  type TrainingSession,
  type WeightUnit,
  tidyReps,
  tidyWeight,
  parseDistance,
  parseTime,
  tidyDistance,
  tidyTime,
  type SetMeasure,
} from '@/lib/training';
import { PageScroll } from '@/components/PageScroll';
import { SessionNote } from '@/components/SessionNote';
import { ProgressRing } from '@/components/ProgressRing';
import { useOverhang, type Measurable } from '@/lib/layout';
import { distanceHeading, distanceInput, distanceWords } from '@/lib/distanceUnit';
import { libraryDetails, libraryTitle, startSavedWorkout } from '@/lib/savedWorkouts';
import { changeLine, routineChange, routineFromSession } from '@/lib/routineUpdate';
import { inOrderOf, removeExercise, removeSet, replaceExercise } from '@/lib/liveEdits';
import { useTrainingLog } from '@/lib/useTraining';
import { TYPICAL_KIT, addsWeight, exerciseName, isAssisted, knownKit, setMeasure, swapFor, tracksDistance, holdsWeight, warmUpKit, type Exercise, type Kit, exerciseById } from '@/lib/workout';
import { addAsGroup, groupName, groupOf, leaveGroup, nextUp, restAfter, supersetCandidates, supersetWith, type GroupInfo } from '@/lib/supersets';
import { groupTag } from '@/components/GroupControls';
import { SwapButton } from '@/components/ExerciseCard';
import { ExerciseTile } from '@/components/ExerciseGlyph';
import { HowToTile } from '@/components/HowToTile';
import { COUNTS_REPS } from '@/components/RepCamera';
import { filmed } from '@/lib/filmable';
import { ScreenOptions } from '@/components/ScreenOptions';
import { shareLine, shareText } from '@/lib/actions';
import { ordinal, weekAfter, workoutNumber, workoutShareText, type WeekAfter } from '@/lib/insights';
import { usePageTitle } from '@/lib/pageTitle';
import { LIMITED } from '@/lib/limited';
import { useTapAgain, AGAIN } from '@/lib/tapAgain';
import { formatDate } from '@/lib/dates';

/** Ticks once a second while something on screen counts. */
function useNow(active: boolean, every = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(timer);
  }, [active, every]);
  return now;
}

const exerciseOf = (id: string) => exerciseById(id) ?? null;
/** How its sets are logged: reps, a time (a hold, a cardio finisher) or a distance (a carry). */
const measureOfItem = (item: ActiveItem): SetMeasure => setMeasure(item.exerciseId, item.reps);
/** Done for a time or a distance rather than for reps. */
const isTimed = (item: ActiveItem) => measureOfItem(item) !== 'reps';
/** The plan's first number: a time's seconds ("30–45 s" → 30) or a distance's metres ("30–40 m" → 30). */
const planLow = (reps: string) => {
  const match = /^(\d+)/.exec(reps.trim());
  return match ? Number(match[1]) : null;
};
/** Rests to pick from mid-workout: none, or 30 seconds to 5 minutes. */
const REST_CHOICES = [0, 30, 45, 60, 90, 120, 180, 240, 300];
/** Reps the exercise you're on goes through, as you reach it and after each set, before it holds still. */
const CUE_REPS = 3;
/** A hold's count-in before its stopwatch starts (Workout settings → Count in timed holds). */
const COUNT_IN_MS = 3000;
const shortDate = (iso: string) => formatDate(iso, { day: 'numeric', month: 'short' });

/** The workout the empty Workout screen offers: a template's next day, or your last again. */
interface NextUp {
  eyebrow: string;
  title: string;
  items: ReadonlyArray<{ exerciseId: string; sets: number }>;
  button: string;
  icon: IconName;
  start: () => void;
}

/**
 * With nothing in progress: build a workout, or start one you saved (your
 * library, a Pro feature; what's saved stays startable if Pro ends).
 */
function NoWorkout({ token }: { token: string | null }) {
  const router = useRouter();
  const { prefs } = useApp();
  const [saved, setSaved] = useState<SavedWorkout[] | null>(null);
  const loadSaved = useCallback(() => {
    if (!token) return;
    api
      .workouts(token)
      .then((result) => setSaved(result.workouts))
      .catch(() => setSaved(null));
  }, [token]);
  useFocusEffect(loadSaved);
  const recent = (saved ?? []).slice(0, 4);
  const details = saved ? libraryDetails(saved) : new Map<string, string>();
  // What to do next, in a tap: on a template, its next day; otherwise your last workout again.
  const log = useTrainingLog(token);
  const unit = unitFor(prefs.country);
  const last = useMemo((): NextUp | null => {
    const latest = log.sessions.reduce<TrainingSession | null>((best, item) => (!best || item.finishedAt > best.finishedAt ? item : best), null);
    if (!latest) return null;
    const next = workoutTitle(latest.name).plan !== null ? upNext(log.sessions) : null;
    if (next) {
      const day = next.template.days[next.day]!;
      return {
        eyebrow: `Up next · ${next.template.name}`,
        title: day.name,
        items: day.items,
        button: `Start ${day.name}`,
        icon: 'play',
        start: () => startSession({ name: templateDayName(next.template, day), workoutId: null, gymId: null, gymName: null, unit, items: day.items }),
      };
    }
    const plan = againPlan(latest);
    if (!plan) return null;
    return {
      eyebrow: `Last time · ${agoLabel(daysAgo(latest.finishedAt))}`,
      title: latest.name,
      items: plan.items,
      button: 'Do it again',
      icon: 'refresh',
      // The same gym too, named, so the chip says where it's tagged.
      start: () => startSession({ ...plan, gymName: latest.gymName ?? null, unit: latest.unit }),
    };
  }, [log.sessions, unit]);
  return (
    <PageScroll style={styles.page} contentContainerStyle={[styles.content, styles.noWorkout]}>
      <ScreenOptions options={{ title: 'Workout' }} />
      <View style={styles.noWorkoutHead}>
        <HeroMark icon="workout" />
        <Txt variant="title2" style={styles.center}>
          No workout in progress
        </Txt>
        <Txt variant="subhead" color={color.labelSecondary} style={styles.center}>
          {last || recent.length > 0
            ? 'Pick up where you left off, build or make a new one, or pick a template.'
            : 'Build one for your gym, make your own, or pick a template (push, pull, legs; 5×5; full body).'}
        </Txt>
      </View>
      {/* Without the server your last workout and your own can't show: said, rather than looking like a new account. */}
      <LiveLine>
        {log.error && !last && (
          <View style={styles.offline}>
            <Txt variant="footnote" color={color.dangerInk} style={styles.center}>
              {`${log.error} Your last workout shows here again once it’s back.`}
            </Txt>
            <PrimaryButton
              label="Try again"
              tone="quiet"
              onPress={() => {
                log.reload();
                loadSaved();
              }}
            />
          </View>
        )}
      </LiveLine>
      {last && (
        <View style={styles.again}>
          <Txt variant="label" color={color.labelSecondary}>
            {last.eyebrow}
          </Txt>
          <Txt variant="title2" numberOfLines={2}>
            {last.title}
          </Txt>
          <Txt variant="footnote" color={color.labelSecondary}>
            {(() => {
              const sets = last.items.reduce((sum, item) => sum + item.sets, 0);
              return `${last.items.length} exercise${last.items.length === 1 ? '' : 's'} · ${sets} set${sets === 1 ? '' : 's'}`;
            })()}
          </Txt>
          <View style={styles.againStrip}>
            {last.items.slice(0, 8).map((item, index) => (
              <ExerciseTile key={`${item.exerciseId}-${index}`} exerciseId={item.exerciseId} size={34} />
            ))}
          </View>
          <PrimaryButton
            label={last.button}
            icon={last.icon}
            onPress={() => {
              haptic.success();
              last.start();
            }}
          />
        </View>
      )}
      {recent.length > 0 && (
        <View style={styles.savedList}>
          <Txt accessibilityRole="header" level={2} variant="footnote" color={color.labelSecondary} style={styles.savedHeader}>
            YOUR WORKOUTS
          </Txt>
          <View style={styles.savedCard}>
            {recent.map((workout, index) => {
              const title = libraryTitle(workout.name, workout.plan.gymName);
              return (
                <Pressable
                  key={workout.id}
                  onPress={() => {
                    haptic.success();
                    startSavedWorkout(workout, unitFor(prefs.country));
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Start ${title}, ${details.get(workout.id) ?? ''}`}
                  style={({ pressed }) => [styles.savedRow, index > 0 && styles.savedLine, pressed && { backgroundColor: color.fill }]}
                >
                  <ExerciseTile exerciseId={leadExercise(workout.plan.items.map((item) => item.exerciseId))} size={42} />
                  <View style={styles.flex}>
                    <Txt variant="headline" numberOfLines={2}>
                      {title}
                    </Txt>
                    <Txt variant="footnote" color={color.labelSecondary} numberOfLines={2}>
                      {details.get(workout.id)}
                    </Txt>
                  </View>
                  <View style={styles.playDot}>
                    <Icon name="play" size={14} color={color.onBrand} />
                  </View>
                </Pressable>
              );
            })}
          </View>
          {(saved?.length ?? 0) > recent.length && (
            <Pressable onPress={() => router.push('/workouts')} accessibilityRole="link" hitSlop={8} style={styles.seeAll}>
              <Txt variant="subhead" color={color.brand}>
                All {saved!.length} workouts ›
              </Txt>
            </Pressable>
          )}
        </View>
      )}
      {/* Nothing to pick up yet: building one is the way in, so it's the one button. */}
      {!last && recent.length === 0 && (
        <PrimaryButton label="Build a workout" icon="body" onPress={() => router.replace({ pathname: '/workout/[id]', params: { id: 'any' } })} />
      )}
      <View style={styles.savedList}>
        {/* A section's heading when it names one; "OR" between two choices isn't. */}
        <Txt
          variant="footnote"
          color={color.labelSecondary}
          style={styles.savedHeader}
          accessibilityRole={last || recent.length > 0 ? 'header' : undefined}
          level={2}
        >
          {last || recent.length > 0 ? 'START ANOTHER WAY' : 'OR'}
        </Txt>
        <View style={styles.savedCard}>
          {[
            ...(last || recent.length > 0
              ? [{ icon: 'body' as IconName, title: 'Build from muscles', go: () => router.replace({ pathname: '/workout/[id]', params: { id: 'any' } }) }]
              : []),
            // Nothing planned: add exercises as you go, named for the time of day (renamed with the pencil).
            {
              icon: 'play' as IconName,
              title: 'Empty workout',
              go: () => {
                haptic.success();
                startSession({ name: emptyWorkoutName(), workoutId: null, gymId: null, gymName: null, unit, items: [] });
              },
            },
            // In place of this page, as the builder is: starting it comes back here with the workout.
            { icon: 'plus' as IconName, title: 'Make your own', go: () => router.replace('/workout-edit') },
            { icon: 'list' as IconName, title: 'From a template', go: () => router.push('/templates') },
            // GymGO Pro: GymPal builds it from what you say (app/ai-workout.tsx). It needs the server.
            ...(apiBase() !== null ? [{ icon: 'sparkle' as IconName, title: 'Build with GymPal', pro: true, go: () => router.push('/ai-workout') }] : []),
          ].map((row, index) => (
            <Pressable
              key={row.title}
              onPress={row.go}
              accessibilityRole="button"
              style={({ pressed }) => [styles.savedRow, index > 0 && styles.savedLine, pressed && { backgroundColor: color.fill }]}
            >
              <Icon name={row.icon} size={20} color={color.brand} />
              <Txt variant="body" style={'pro' in row ? undefined : styles.flex}>
                {row.title}
              </Txt>
              {'pro' in row && (
                <View style={styles.flex}>
                  <ProBadge />
                </View>
              )}
              <Icon name="chevron" size={13} color={color.labelTertiary} />
            </Pressable>
          ))}
        </View>
      </View>
    </PageScroll>
  );
}

export default function TrainScreen() {
  useGlassRedraw();
  // The count-in, a timed set's cues and the rest timer's end are played by the clock: readied at the first tap, so
  // an iPhone's browser lets them play (lib/sounds.ts).
  usePrimeOnFirstTap();
  usePageTitle('Workout');
  const session = useActiveSession();
  const { account, billing, openPro, data, prefs } = useApp();
  // Kept while the server is away too: loading then fails and says so,
  // where a missing token would ask a signed-in person to sign in.
  const token = account.token;
  const log = useTrainingLog(token);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const page = useOverhang();
  // Scrolling to the next exercise: each card's view, and how far down the page is scrolled.
  const scroller = useRef<ScrollViewInstance | null>(null);
  const cards = useRef(new Map<number, Measurable | null>());
  const scrolledY = useRef(0);
  const cardRefFns = useRef(new Map<number, (node: unknown) => void>());
  const cardRef = (index: number) => {
    let keep = cardRefFns.current.get(index);
    if (!keep) {
      keep = (node: unknown) => void cards.current.set(index, node as Measurable | null);
      cardRefFns.current.set(index, keep);
    }
    return keep;
  };
  const calm = useReducedMotion();
  const bringIntoView = useRef<(index: number) => void>(() => undefined);
  bringIntoView.current = (index: number) => {
    if (!prefs.scrollNext) return;
    // A moment after the tick, so you see it land first. Measured then, as cards above may have grown; left
    // alone when its top is already in the top half of the view.
    setTimeout(() => {
      const card = cards.current.get(index);
      const view = scroller.current as unknown as Measurable | null;
      if (!card?.measureInWindow || !view?.measureInWindow) return;
      view.measureInWindow((_x, viewTop, _w, viewHeight) =>
        card.measureInWindow((_cx, cardTop) => {
          const below = cardTop - viewTop;
          if (below >= 8 && below <= viewHeight * 0.5) return;
          scroller.current?.scrollTo({ y: Math.max(0, scrolledY.current + below - space[3]), animated: !calm });
        }),
      );
    }, 450);
  };
  const [done, setDone] = useState<{ session: TrainingSession; records: NewRecord[]; compared: Compared | null } | null>(null);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useTapAgain();
  // Finishing with sets not ticked asks once: they won't be logged. Ticking another asks afresh.
  const [finishAnyway, setFinishAnyway] = useTapAgain();
  const tickedNow = session?.items.reduce((sum, item) => sum + item.sets.filter((set) => set.done).length, 0) ?? 0;
  useEffect(() => setFinishAnyway(false), [tickedNow, setFinishAnyway]);

  const restEndsAt = session?.restEndsAt ?? null;
  // The alert for a locked phone follows the rest: set when it starts or moves, gone when it's skipped or the workout ends.
  // In a superset or circuit, round the group before the next set of the first (lib/supersets.ts).
  const upNextIndex = session ? nextUp(session.items) : -1;
  const upNext = session?.items[upNextIndex]?.exerciseId ?? null;
  useEffect(() => {
    if (restEndsAt) void scheduleRestAlert(restEndsAt, upNext ? exerciseName(upNext) : null);
    else void cancelRestAlert();
    // Only when the rest itself changes, not with every set typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restEndsAt]);
  // Stable across renders, so a card only redraws when its own sets change.
  // A set ticked can bring the next exercise into view (Workout settings → Scroll to the next exercise).
  const changeSets = useCallback((index: number, sets: ActiveItem['sets']) => {
    let next = -1;
    updateSession((current) => {
      const items = current.items.map((other, at) => (at === index ? { ...other, sets } : other));
      const before = current.items[index]?.sets.filter((set) => set.done).length ?? 0;
      if (sets.filter((set) => set.done).length > before) next = nextUp(items);
      return { ...current, items };
    });
    if (next >= 0 && next !== index) bringIntoView.current(next);
  }, []);
  // After a set is ticked: its own rest, or, in a superset or circuit, the group's once the round is done.
  // With Start rest after each set off (Workout settings), none starts: Start rest at the top starts one.
  const autoRest = prefs.autoRest;
  const restAfterTick = useCallback(
    (index: number, at: number) => {
      if (!autoRest) return;
      updateSession((current) => {
        const seconds = restAfter(current.items, index, at);
        return seconds > 0 ? { ...current, restEndsAt: Date.now() + seconds * 1000, restTotal: seconds } : current;
      });
    },
    [autoRest],
  );
  // Start rest at the top of the workout: a rest now, as long as the next exercise's (else your default, else 1½ minutes).
  const restDefault = prefs.restDefault;
  const restNow = useCallback(() => {
    haptic.select();
    updateSession((current) => {
      const next = current.items[nextUp(current.items)];
      const seconds = (next?.restSeconds || restDefault) || 90;
      return { ...current, restEndsAt: Date.now() + seconds * 1000, restTotal: seconds };
    });
  }, [restDefault]);
  // A set typed or said (components/QuickLog.tsx): the workout as logged, then the rest after its last set. The page
  // stays where it is, with what was logged and Undo under the field; Undo puts the rest back too.
  const restBefore = useRef<{ restEndsAt: number | null; restTotal: number }>({ restEndsAt: null, restTotal: 0 });
  const logQuick = useCallback(
    (logged: QuickLogged) => {
      updateSession((current) => {
        restBefore.current = { restEndsAt: current.restEndsAt, restTotal: current.restTotal };
        return { ...current, items: logged.items };
      });
      const last = logged.logged.at(-1);
      if (last) restAfterTick(last.index, last.at);
    },
    [restAfterTick],
  );
  const undoQuick = useCallback((items: readonly ActiveItem[]) => {
    const { restEndsAt, restTotal } = restBefore.current;
    updateSession((current) => ({ ...current, items: [...items], restEndsAt: restEndsAt !== null && restEndsAt > Date.now() ? restEndsAt : null, restTotal }));
  }, []);
  // A training programme's workout in one of its easier weeks.
  const programme = useProgramme();
  const easierWeek = Boolean(
    programme &&
      session &&
      workoutTitle(session.name).plan === programmeTitle(programme.goal) &&
      programmeProgress(programme, log.sessions, new Date()).easier,
  );
  // Each card's group, worked out again only when the grouping changes, so a card still redraws only with its own sets.
  const groupKey = session?.items.map((item) => item.group ?? '').join(',') ?? '';
  const groupInfos = useMemo(
    () => (session ? session.items.map((_, index) => groupOf(session.items, index)) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [groupKey],
  );
  // An exercise's rest, changed for this workout (the plan's was a guess).
  const changeRest = useCallback((index: number, restSeconds: number) => {
    updateSession((current) => ({ ...current, items: current.items.map((other, at) => (at === index ? { ...other, restSeconds } : other)) }));
  }, []);
  // What a swap can use: the gym's machines when it lists enough of them, else a typical gym's (as the builder starts).
  const gymRecord = session?.gymId ? (data.records.find((record) => record.location.id === session.gymId) ?? null) : null;
  const available = useMemo<Kit[]>(() => {
    const kit = knownKit(gymRecord);
    return kit.has.length >= 3 ? kit.has : [...new Set<Kit>([...TYPICAL_KIT.filter((item) => !kit.lacks.includes(item)), ...kit.has])];
  }, [gymRecord]);
  const swapExercise = useCallback(
    (index: number) => {
      haptic.select();
      updateSession((current) => {
        const next = swapFor(current.items, index, available);
        const item = current.items[index];
        if (!next || !item || item.sets.some((set) => set.done)) return current;
        const muscle = item.muscle ?? exerciseById(item.exerciseId)?.primary[0];
        const replaced: ActiveItem = { ...item, exerciseId: next.id, ...(muscle ? { muscle } : {}), sets: item.sets.map(() => ({ weight: '', reps: '', done: false })) };
        return { ...current, items: current.items.map((other, at) => (at === index ? replaced : other)) };
      });
    },
    [available],
  );
  // Adding one mid-workout: it joins the end, planned as the builder would plan it.
  // Kept by the exercises in it, not the sets: with each number typed it was new, and Recent below read the whole log again.
  const idsKey = session?.items.map((item) => item.exerciseId).join('|') ?? '';
  const inWorkout = useMemo(() => (idsKey ? idsKey.split('|') : []), [idsKey]);
  // Your records before this workout, worked out once for every card (each read the whole log for its own).
  const recordsBefore = useMemo(() => personalRecords(log.sessions), [log.sessions]);
  // What you've done lately, at the top of the exercise picker.
  const recent = useMemo(() => recentExercises(log.sessions, inWorkout), [log.sessions, inWorkout]);
  // Its rest is your default for exercises you add (Workout settings), else its own; a cardio finisher has none.
  // Those ticked in the picker join the end, in the order ticked, each planned as the builder would.
  const addExercises = useCallback((exercises: Exercise[], asGroup = false) => {
    const added = exercises.map((exercise): ActiveItem => {
      const suggested = addedPlan(exercise);
      const plan = restDefault === null || exercise.cardio ? suggested : { ...suggested, restSeconds: restDefault };
      return {
        exerciseId: exercise.id,
        planned: plan.sets,
        reps: plan.reps,
        restSeconds: plan.restSeconds,
        sets: Array.from({ length: Math.max(1, plan.sets) }, () => ({ weight: '', reps: '', done: false })),
      };
    });
    // Ticked together as a superset or circuit: one group, after what's there.
    updateSession((current) => ({ ...current, items: asGroup ? addAsGroup(current.items, added) : [...current.items, ...added] }));
  }, [restDefault]);
  const unitNow = session?.unit ?? 'kg';
  const openPlates = useCallback(
    (weight: string | null) => router.push({ pathname: '/plates', params: { weight: weight ?? '', unit: unitNow } }),
    [router, unitNow],
  );
  const showPro = useCallback(() => openPro('progress'), [openPro]);
  const showWarmUpPro = useCallback(() => openPro('warmup'), [openPro]);
  // An exercise's page: how to do it, what it works, swaps (the workout keeps going).
  const openHowTo = useCallback((exerciseId: string) => router.push({ pathname: '/progress/[exercise]', params: { exercise: exerciseId } }), [router]);
  // An exercise's menu (its ⋯ button): reorder the list, make a superset, put another in its place, or take it out (lib/liveEdits.ts).
  const [menuFor, setMenuFor] = useState<number | null>(null);
  const [replacing, setReplacing] = useState<number | null>(null);
  // Superset with…: the one whose menu it was, while you pick which to pair it with.
  const [pairing, setPairing] = useState<number | null>(null);
  // Reorder exercises: open from this exercise's menu, which focus goes back to.
  const [reordering, setReordering] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const renameOpen = useRef(false);
  // What Replace exercise put in, for focus to find its menu once the picker closes.
  const replacedWith = useRef<string | null>(null);
  const { say, region } = useAnnouncer();
  // The latest exercises, so the menu's callbacks stay the same and the cards don't redraw.
  const itemsNow = useRef<ActiveItem[]>([]);
  itemsNow.current = session?.items ?? [];
  const onMenuAction = useCallback(
    (index: number, action: MenuAction) => {
      const items = itemsNow.current;
      const item = items[index];
      if (!item) return;
      const name = exerciseName(item.exerciseId);
      if (action === 'replace') return setReplacing(index);
      if (action === 'history') return openHowTo(item.exerciseId);
      if (action === 'superset') return setPairing(index);
      if (action === 'reorder') return setReordering(item.exerciseId);
      haptic.select();
      // A picker open for another exercise would now point at the wrong one.
      setReplacing(null);
      // In a browser the menu hands focus back to its button as it closes, but a
      // card taken out of its group is drawn again and a removed one is gone:
      // focus goes to its menu, or to the next one's (the one before, when it
      // was the last; the menu never removes the only one).
      if (action === 'unlink') {
        const group = groupOf(items, index);
        updateSession((current) => ({ ...current, items: leaveGroup(current.items, index) }));
        focusKeyWhenDrawn(`exercise-menu-${item.exerciseId}`);
        return say(`${name} taken out of ${group ? groupName(group) : 'its group'}`);
      }
      const next = items[index + 1] ?? items[index - 1];
      updateSession((current) => ({ ...current, items: removeExercise(current.items, index) }));
      if (next) focusKeyWhenDrawn(`exercise-menu-${next.exerciseId}`);
      say(`${name} removed`);
    },
    [say, openHowTo],
  );
  // The exercise picked comes to sit beside the one whose menu it was, and they're done back to back.
  const pairWith = useCallback(
    (index: number, other: number) => {
      const items = itemsNow.current;
      const item = items[index];
      const partner = items[other];
      if (!item || !partner) return;
      haptic.select();
      setReplacing(null);
      const joined = supersetWith(items, index, other);
      updateSession((current) => ({ ...current, items: supersetWith(current.items, index, other) }));
      const group = groupOf(joined, other < index ? index - 1 : index);
      focusKeyWhenDrawn(`exercise-menu-${partner.exerciseId}`);
      say(`${exerciseName(partner.exerciseId)} moved beside ${exerciseName(item.exerciseId)}${group ? `, ${groupName(group)}` : ''}`);
    },
    [say],
  );
  const openMenu = useCallback(
    (index: number) => {
      const items = itemsNow.current;
      const item = items[index];
      if (!item) return;
      // iPhone: Apple's own action sheet. Elsewhere GymGO's (below).
      if (!askActionsNatively(exerciseName(item.exerciseId), menuActions(items, index), (action) => onMenuAction(index, action), menuMessage(item))) setMenuFor(index);
    },
    [onMenuAction],
  );
  const replaceAt = useCallback(
    (index: number, exercise: Exercise) => {
      const old = itemsNow.current[index];
      if (!old) return;
      updateSession((current) => ({ ...current, items: current.items.map((item, at) => (at === index ? replaceExercise(item, exercise) : item)) }));
      say(`${exerciseName(old.exerciseId)} replaced with ${exercise.name}`);
    },
    [say],
  );

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (done) {
    // Only from the whole log: one still loading (or that couldn't load) would undercount the week.
    const week = prefs.weeklyGoal && log.status === 'ready' ? weekAfter(log.sessions, done.session, prefs.weeklyGoal) : null;
    // "Your 25th workout": only from the whole log, for the same reason.
    const count = log.status === 'ready' ? workoutNumber(log.sessions, done.session) : null;
    return <Summary result={done} week={week} count={count} onClose={close} onProgress={() => router.replace('/progress')} />;
  }

  if (!session) return <NoWorkout token={token} />;

  const typedAnyWeight = session.items.some((item) => item.sets.some((set) => set.weight.trim() !== ''));
  const ticked = session.items.reduce((sum, item) => sum + item.sets.filter((set) => set.done).length, 0);
  const planned = session.items.reduce((sum, item) => sum + item.sets.length, 0);
  // Weight lifted so far (ticked working sets of reps, in the workout's unit), as the header says it.
  const liftedSoFar = session.items.reduce(
    (sum, item) =>
      isTimed(item)
        ? sum
        : sum +
          item.sets.reduce((total, set) => {
            // Help on an assisted exercise isn't weight lifted.
            const weight = set.done && set.kind !== 'warmup' && !isAssisted(item.exerciseId) ? parseWeight(set.weight) : null;
            const reps = parseReps(set.reps);
            return typeof weight === 'number' && reps ? total + weight * reps : total;
          }, 0),
    0,
  );
  // A plank's sets are logged like a squat's (by their time), so they count as left undone too.
  const unticked = session.items.reduce((sum, item) => sum + item.sets.filter((set) => !set.done).length, 0);
  const named = workoutTitle(session.name);
  // Renaming it in place; a blank name keeps the one it had. Done (Enter, or
  // leaving the field) keeps the new name and Escape the old one; either way,
  // in a browser, focus goes back to the pencil rather than to the page.
  const endRename = (keep: boolean) => {
    if (renaming === null || !renameOpen.current) return;
    renameOpen.current = false; // once: Escape's removing the field can blur it too
    const name = renaming.trim().replace(/\s+/g, ' ');
    setRenaming(null);
    focusKeyWhenDrawn('rename-workout');
    if (keep && name && name !== session.name) updateSession((current) => ({ ...current, name }));
  };

  const finish = async () => {
    setProblem(null);
    // Each set as it's measured: reps, or a time (a plank) or distance (a carry).
    const exercises = draftToLogged(session.items.map((item) => ({ ...item, measure: measureOfItem(item) })));
    if (exercises.length === 0) {
      setProblem('Tick at least one set to log this workout, or discard it.');
      return;
    }
    if (!token) {
      // Not kept, but its video can still be made (lib/heldWorkout.ts).
      holdWorkout({ name: session.name, unit: session.unit, startedAt: session.startedAt, finishedAt: finishedAtFor(session.startedAt, session.lastActiveAt), workoutId: null, gymId: session.gymId, exercises });
      setProblem(LIMITED ? 'Keeping your workouts comes with the full version of GymGO. Discard this one when you’re done.' : 'Sign in (it’s free) to keep your workouts. This one stays on this device until you do.');
      return;
    }
    if (unticked > 0 && !finishAnyway) {
      haptic.warn();
      setFinishAnyway(true);
      return;
    }
    setSaving(true);
    const body = {
      name: session.name,
      unit: session.unit,
      startedAt: session.startedAt,
      finishedAt: finishedAtFor(session.startedAt, session.lastActiveAt),
      workoutId: session.workoutId,
      gymId: session.gymId,
      exercises,
    };
    try {
      const { session: saved } = await api.logTraining(token, body);
      const records = recordsBroken(saved, log.sessions);
      // Against the last time you did it, from the log before this one joins it.
      const compared = compareWithLast(saved, log.sessions);
      log.add(saved);
      endSession();
      haptic.success();
      // A new record is worth a fanfare.
      if (records.length > 0) playSound('record', 250);
      setDone({ session: saved, records, compared });
    } catch (error) {
      if (error instanceof ApiError) {
        setProblem(error.message);
        return;
      }
      // No signal: kept on this device, in the log at once, and sent when there is one (lib/outbox.ts).
      try {
        const kept = await holdForLater(token, account.account?.id ?? null, { ...body, gymName: session.gymName });
        const records = recordsBroken(kept, log.sessions);
        const compared = compareWithLast(kept, log.sessions);
        endSession();
        haptic.success();
        if (records.length > 0) playSound('record', 250);
        setDone({ session: kept, records, compared });
      } catch {
        // Nor could this device store it: it stays the workout in progress, with nothing lost.
        setProblem('Couldn’t connect to GymGO. Your workout is still here. Try again.');
      }
    } finally {
      setSaving(false);
    }
  };


  return (
    <View ref={page.measureRef} onLayout={page.onLayout} style={styles.page}>
      <ScreenOptions options={{ title: '' }} />
      {prefs.keepAwake && <StayAwake />}
      <PageScroll
        ref={scroller}
        style={styles.page}
        contentContainerStyle={styles.content}
        // Room for the rest timer, so it never covers the last set.
        extraBottom={restEndsAt !== null ? 90 : 0}
        onScroll={(event) => void (scrolledY.current = event.nativeEvent.contentOffset.y)}
      >
        <View style={styles.intro}>
          {renaming !== null ? (
            <Input
              value={renaming}
              onChangeText={setRenaming}
              onSubmitEditing={() => endRename(true)}
              onBlur={() => endRename(true)}
              onKeyPress={Platform.OS === 'web' ? (event) => event.nativeEvent.key === 'Escape' && endRename(false) : undefined}
              autoFocus
              selectTextOnFocus
              maxLength={80}
              returnKeyType="done"
              accessibilityLabel="Workout name"
              style={[type.largeTitle, styles.titleInput]}
            />
          ) : (
            <View style={styles.titleRow}>
              <Txt variant="largeTitle" accessibilityRole="header" level={1} style={styles.titleText}>
                {named.title}
              </Txt>
              {/* A template's or programme's day keeps its name: the next day is found by it. */}
              {!named.plan && (
                <Pressable
                  onPress={() => {
                    haptic.select();
                    renameOpen.current = true;
                    setRenaming(session.name);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Rename ${named.title}`}
                  {...({ dataSet: { focusKey: 'rename-workout' } } as object)}
                  hitSlop={8}
                  style={({ pressed }) => [styles.renameButton, pressed && { backgroundColor: color.fill }]}
                >
                  <Icon name="pencil" size={17} color={color.labelSecondary} />
                </Pressable>
              )}
            </View>
          )}
          <Txt variant="subhead" color={color.labelSecondary}>
            {named.plan ? `${named.plan} · ` : ''}
            <Elapsed since={session.startedAt} /> so far{liftedSoFar > 0 ? ` · ${Math.round(liftedSoFar).toLocaleString('en')}\u00a0${session.unit}` : ''} · {ticked} of {planned} sets
          </Txt>
          <View style={styles.tagRow}>
            {/* Where you're training: tap to tag the gym, or change it. */}
            <Pressy
              onPress={() => router.push({ pathname: '/gym-tag', params: { session: 'active' } })}
              accessibilityRole="button"
              accessibilityLabel={session.gymName ? `At ${session.gymName}. Change the gym` : 'Tag the gym you’re at'}
              style={[styles.gymTag, !session.gymName && styles.gymTagEmpty]}
            >
              <Icon name="pin" size={14} color={session.gymName ? color.brand : color.labelSecondary} />
              <Txt variant="footnote" color={color.label} numberOfLines={1} style={[styles.gymTagText, face('semibold')]}>
                {session.gymName ?? 'Tag your gym'}
              </Txt>
              <Icon name="chevron" size={11} color={color.labelTertiary} />
            </Pressy>
            {/* One set at a time, full screen (app/focus.tsx). */}
            {ticked < planned && (
              <Pressy onPress={() => router.push('/focus')} accessibilityRole="button" accessibilityLabel="Focus mode: one set at a time" style={[styles.gymTag, styles.gymTagEmpty, styles.restNow]}>
                <Icon name="expand" size={14} color={color.labelSecondary} />
                <Txt variant="footnote" color={color.label} style={face('semibold')}>
                  Focus
                </Txt>
              </Pressy>
            )}
            {/* Before the first set: a few easy moves for what you're training (app/warm-up.tsx). */}
            {ticked === 0 && planned > 0 && (
              <Pressy onPress={() => router.push('/warm-up')} accessibilityRole="button" accessibilityLabel="Guided warm-up for this workout" style={[styles.gymTag, styles.gymTagEmpty, styles.restNow]}>
                <Icon name="flame" size={14} color={color.labelSecondary} />
                <Txt variant="footnote" color={color.label} style={face('semibold')}>
                  Warm up
                </Txt>
              </Pressy>
            )}
            {/* A rest whenever you want one: between exercises, or every time with Start rest after each set off. */}
            {restEndsAt === null && ticked > 0 && (
              <Pressy onPress={restNow} accessibilityRole="button" accessibilityLabel="Start a rest now" style={[styles.gymTag, styles.gymTagEmpty, styles.restNow]}>
                <Icon name="timer" size={14} color={color.labelSecondary} />
                <Txt variant="footnote" color={color.label} style={face('semibold')}>
                  Start rest
                </Txt>
              </Pressy>
            )}
          </View>
          <SetsBar done={ticked} planned={planned} />
          <AgainstLast items={session.items} history={log.sessions} unit={session.unit} workoutId={prefs.sameWorkoutPrevious ? session.workoutId : null} />
          {/* The saved workout's notes, as you wrote them (components/PlanNote.tsx). */}
          {session.note ? <PlanNote note={session.note} style={styles.planNote} /> : null}
        </View>

        {/* Log a set by typing or saying it ("bench 80 for 8"). */}
        <QuickLog items={session.items} unit={session.unit} restDefault={restDefault} onLog={logQuick} onUndo={undoQuick} />

        {!typedAnyWeight && (
          <View style={styles.unitRow}>
            <Txt variant="footnote" color={color.labelSecondary}>
              Weights in
            </Txt>
            <View style={styles.unitSwitch}>
              <Segmented
                options={[
                  { value: 'lb', label: 'lb' },
                  { value: 'kg', label: 'kg' },
                ]}
                value={session.unit}
                onChange={(unit: WeightUnit) => updateSession((current) => ({ ...current, unit }))}
              />
            </View>
          </View>
        )}

        {session.items.map((item, index) => (
          // Each card in a view that says where it starts, for Scroll to the next exercise.
          <View key={`${item.exerciseId}-${index}`} ref={cardRef(index)}>
          {replacing === index ? (
            <ExercisePicker
              inWorkout={inWorkout}
              replacing={item.exerciseId}
              onPick={(exercise) => {
                replacedWith.current = exercise.id;
                replaceAt(index, exercise);
              }}
              onClose={() => {
                // Kept or replaced, focus goes back to this exercise's menu, where Replace was chosen.
                setReplacing(null);
                focusKeyWhenDrawn(`exercise-menu-${replacedWith.current ?? item.exerciseId}`);
                replacedWith.current = null;
              }}
            />
          ) : (
            <ExerciseLog
              index={index}
              item={item}
              unit={session.unit}
              history={log.sessions}
              before={recordsBefore.get(item.exerciseId)}
              workoutId={prefs.sameWorkoutPrevious ? session.workoutId : null}
              isPro={billing.isPro}
              onPro={showPro}
              onWarmUpPro={showWarmUpPro}
              rpeOn={prefs.rpe}
              countIn={prefs.countIn}
              plates={billing.isPro ? (prefs.plates[session.unit] ?? null) : null}
              bar={barFor(session.unit, prefs.bar)}
              warmUpStyle={prefs.warmUps ?? 'standard'}
              onPlates={openPlates}
              onHowTo={openHowTo}
              onChange={changeSets}
              onRest={restAfterTick}
              onRestChange={changeRest}
              easier={easierWeek}
              group={groupInfos[index] ?? null}
              swapTo={item.sets.some((set) => set.done) ? null : (swapFor(session.items, index, available)?.name ?? null)}
              onSwap={swapExercise}
              onMenu={openMenu}
              current={index === upNextIndex}
            />
          )}
          </View>
        ))}
        {region}
        {menuFor !== null && session.items[menuFor] && (
          <ChoiceSheet
            title={exerciseName(session.items[menuFor]!.exerciseId)}
            message={menuMessage(session.items[menuFor]!)}
            actions={menuActions(session.items, menuFor)}
            onAction={(action) => onMenuAction(menuFor, action)}
            onClose={() => setMenuFor(null)}
          />
        )}
        {pairing !== null && session.items[pairing] && (
          <PairSheet items={session.items} index={pairing} onPick={(other) => pairWith(pairing, other)} onClose={() => setPairing(null)} />
        )}
        {reordering !== null && (
          <ReorderSheet
            items={session.items}
            detail={setsDone}
            onDone={(ordered) => {
              updateSession((current) => ({ ...current, items: inOrderOf(current.items, ordered) }));
              say('Exercises reordered');
            }}
            onClose={() => {
              focusKeyWhenDrawn(`exercise-menu-${reordering}`);
              setReordering(null);
            }}
          />
        )}

        {/* Started empty: the picker's already open. */}
        <AddExercise inWorkout={inWorkout} onAdd={addExercises} canGroup startOpen={session.items.length === 0} recent={recent} />

        <View style={styles.finish}>
          {finishAnyway && unticked > 0 && (
            <Txt variant="footnote" color={color.labelSecondary} style={styles.center}>
              {`${unticked} set${unticked === 1 ? ' isn’t' : 's aren’t'} ticked, so ${unticked === 1 ? 'it won’t' : 'they won’t'} be logged. Tick the ones you did, or finish anyway.`}
            </Txt>
          )}
          <PrimaryButton
            label={saving ? 'Saving…' : finishAnyway && unticked > 0 ? 'Finish anyway' : 'Finish workout'}
            icon="check"
            disabled={saving}
            onPress={() => void finish()}
          />
          <LiveLine>
            {problem && (
              <Txt variant="footnote" color={color.dangerInk} style={styles.center}>
                {problem}
              </Txt>
            )}
          </LiveLine>
          {problem && !token && heldWorkout() && <PrimaryButton label={Platform.OS === 'web' ? 'Make a video of it' : 'Share it as a picture'} icon="share" tone="quiet" onPress={() => router.push({ pathname: '/share-workout', params: { id: HELD } })} />}
          {problem && !token && !LIMITED && <PrimaryButton label="Sign in" tone="quiet" onPress={() => router.push('/sign-in')} />}
          <PrimaryButton
            label={confirmDiscard ? `${AGAIN} to discard it` : 'Discard workout'}
            tone="danger"
            onPress={() => {
              if (!confirmDiscard) return setConfirmDiscard(true);
              endSession();
              close();
            }}
          />
          {log.status === 'error' && (
            <Txt variant="footnote" color={color.labelSecondary} style={styles.center}>
              {log.error} Last time’s numbers will show once it’s back.
            </Txt>
          )}
        </View>
      </PageScroll>

      {/* Above the bottom of the screen, even if the page reaches past it. */}
      {restEndsAt !== null && <RestBar endsAt={restEndsAt} total={session.restTotal} bottom={insets.bottom + page.overhang} next={upNextLine(session.items, session.unit)} />}
    </View>
  );
}

// --- An exercise's menu ------------------------------------------------------------

type MenuAction = 'reorder' | 'superset' | 'unlink' | 'replace' | 'history' | 'remove';

/** What its ⋯ menu offers: only what can be done to it now. */
function menuActions(items: ActiveItem[], index: number): Array<SheetAction<MenuAction>> {
  const item = items[index];
  if (!item) return [];
  const ticked = item.sets.some((set) => set.done);
  const group = groupOf(items, index);
  return [
    // Every exercise in a list to drag into a new order.
    ...(items.length > 1 ? [{ key: 'reorder' as const, label: 'Reorder exercises' }] : []),
    // Back to back with another (any of them: it comes to sit beside this one), or out of its group.
    ...(supersetCandidates(items, index).length > 0 ? [{ key: 'superset' as const, label: group ? `Add another to ${groupName(group)}` : 'Superset with…' }] : []),
    ...(group ? [{ key: 'unlink' as const, label: `Take out of ${groupName(group)}` }] : []),
    // Another in its place starts blank, so not once a set is ticked (Swap's rule too).
    ...(ticked ? [] : [{ key: 'replace' as const, label: 'Replace exercise' }]),
    // Its page: every time you've done it, its records, how to do it (the picture opens it too).
    { key: 'history' as const, label: 'See history' },
    // The last one stays: Discard workout is for ending it.
    ...(items.length > 1 ? [{ key: 'remove' as const, label: 'Remove exercise', destructive: true }] : []),
  ];
}

/** Under each name in Reorder exercises: how far it's got. */
function setsDone(item: ActiveItem): string {
  const done = item.sets.filter((set) => set.done).length;
  const all = item.sets.length;
  return done ? `${done} of ${all} ${all === 1 ? 'set' : 'sets'} done` : `${all} ${all === 1 ? 'set' : 'sets'}`;
}

/** Under the menu's title: the ticked sets that removing it would take too. */
function menuMessage(item: ActiveItem): string | undefined {
  const ticked = item.sets.filter((set) => set.done).length;
  return ticked ? `Removing it takes its ${ticked} ticked ${ticked === 1 ? 'set' : 'sets'} too.` : undefined;
}

// --- One exercise ------------------------------------------------------------------

const ExerciseLog = memo(function ExerciseLog({
  index,
  item,
  unit,
  history,
  before,
  workoutId,
  isPro,
  onPro,
  onWarmUpPro,
  rpeOn,
  countIn,
  plates,
  bar,
  warmUpStyle,
  onPlates,
  onHowTo,
  onChange,
  onRest,
  onRestChange,
  easier,
  group,
  swapTo,
  onSwap,
  onMenu,
  current,
}: {
  index: number;
  item: ActiveItem;
  unit: WeightUnit;
  history: TrainingSession[];
  /** Your records for it from before this workout (worked out once by the screen), to mark a set that beats them. */
  before: ReturnType<ReturnType<typeof personalRecords>['get']>;
  /** The saved workout this one started from, for last time's numbers in it (null: any workout). */
  workoutId: string | null;
  isPro: boolean;
  onPro: () => void;
  /** Warm-up sets are Pro's, as on the plate calculator. */
  onWarmUpPro: () => void;
  /** Each set asks how hard it was (Profile → Workouts → RPE on sets). */
  rpeOn: boolean;
  /** A hold's stopwatch counts 3, 2, 1 first (Workout settings). */
  countIn: boolean;
  /** Your gym's plates (Pro), for the warm-ups; null for the standard set. */
  plates: number[] | null;
  /** The bar you load (the plate calculator's Bar), for a barbell's warm-ups. */
  bar: number;
  /** How many warm-up steps (Workout settings → Warm-ups). */
  warmUpStyle: WarmUpStyle;
  onPlates: (weight: string | null) => void;
  onHowTo: (exerciseId: string) => void;
  onChange: (index: number, sets: ActiveItem['sets']) => void;
  /** A training programme's easier week: Pro's target goes about 10% lighter (lib/programmes.ts). */
  easier: boolean;
  /** A set was ticked: the screen starts the right rest (lib/supersets.ts). */
  onRest: (index: number, at: number) => void;
  /** Its rest, changed for this workout. */
  onRestChange: (index: number, restSeconds: number) => void;
  /** Its superset or circuit, if it's in one (made, joined and left from its ⋯ menu). */
  group: GroupInfo | null;
  /** What Swap would put here: only before any of its sets is ticked. */
  swapTo: string | null;
  onSwap: (index: number) => void;
  /** Its menu (move, replace, remove), shown by the workout screen. */
  onMenu: (index: number) => void;
  /** The exercise you're on (the first with a set to tick): its icon moves. */
  current: boolean;
}) {
  // Memoised, so it doesn't redraw with the screen: Liquid Glass reaches its card itself.
  useGlassRedraw();
  const exercise = exerciseOf(item.exerciseId);
  const name = exercise?.name ?? exerciseName(item.exerciseId);
  const measure = measureOfItem(item);
  const timed = measure !== 'reps';
  const bodyWeight = addsWeight(item.exerciseId);
  // Done with help (an assisted pull-up): what's typed is the help, and less is the record.
  const assisted = isAssisted(item.exerciseId);
  const barbell = exercise ? exercise.needs.some((option) => option.includes('barbells')) : false;
  // Warm-ups: a barbell's ramp from the empty bar, or a shorter one for dumbbells or a machine.
  const warmKit = warmUpKit(exercise);
  // Last time in this saved workout first, when that's what you've asked for (Profile).
  const last = useMemo(() => lastTime(history, item.exerciseId, workoutId), [history, item.exerciseId, workoutId]);
  const bests = useMemo(() => bestSoFar(item.sets, unit, before, measure, assisted), [item.sets, unit, before, measure, assisted]);
  // A saved workout set by set (a pyramid, a ramp) says each set's aim itself: the one aim for every set would contradict it.
  const bySet = item.setReps !== undefined || item.setWeights !== undefined;
  const target: Target | null = useMemo(
    () => (isPro && !timed && !bySet ? programmeTarget(last, item.reps, unit, easier) : null),
    [isPro, timed, bySet, last, item.reps, unit, easier],
  );
  const [hint, setHint] = useState<string | null>(null);
  // The set whose type is being picked (a sheet), and the set asking how hard it was (a row of chips under it).
  const [typing, setTyping] = useState<number | null>(null);
  const [rating, setRating] = useState<number | null>(null);
  // Your note on it (kept on the device), being written; and its rest, being changed.
  const note = useExerciseNote(item.exerciseId);
  const [noting, setNoting] = useState(false);
  const [resting, setResting] = useState(false);
  const tags = useMemo(() => setTags(item.sets), [item.sets]);
  // With RPE on, its own column in each set's row: closer gaps and fields so it fits a 320-point phone.
  const rpeColumn = rpeOn && !timed;
  // Under 360 points the boxes leave the Previous column a sliver ("6…" for 60 × 8): it goes, and the line above
  // the sets still says last time's.
  const roomy = useWindowDimensions().width >= 360;

  // What to show until you type: the target, else last time, else the plan.
  // Help (kept below zero) stands as the amount you'd type.
  const lastWeight = typedWeight(last?.sets.find((set) => set.weight)?.weight ?? null);
  const targetWeight = typedWeight(target?.weight ?? null);
  // An assisted move's aim of no help ("Try it with none") leaves the box blank, not last time's help.
  // The saved workout's weight for it comes first, as you set it there; then the aim, then last time's.
  const planWeight = item.weight && !assisted ? Number(fromKg(item.weight, unit).toFixed(1)) : null;
  const weightGuess = planWeight ?? (assisted && target ? targetWeight : (targetWeight ?? (lastWeight !== null && last ? Number(fromKg(toKg(lastWeight, last.unit), unit).toFixed(1)) : null)));
  const repsGuess = target?.reps ?? repRange(item.reps)?.low ?? null;
  // A saved workout's target and weight for this set (a pyramid: 12, 10, 8 at 60, 70, 80) come first, as you set
  // them there. Counted over working sets, so warm-ups added above don't shift them.
  const repsGuessAt = (at: number): number | null => {
    const place = workingIndex(item.sets, at);
    const own = place === null ? undefined : item.setReps?.[place];
    return (own ? repRange(own)?.low : undefined) ?? repsGuess;
  };
  const weightAt = (at: number): string => {
    const place = workingIndex(item.sets, at);
    const own = place === null || assisted ? null : (item.setWeights?.[place] ?? null);
    return own ? String(Number(fromKg(own, unit).toFixed(1))) : weightFor(item.sets, at, weightGuess);
  };
  // By the clock or the tape, what a set stands for until you type: last time's at the same place,
  // else the nearest set above this time, else the plan's ("30–45 s" → 0:30).
  const plannedLow = planLow(item.reps);
  const timedFor = (at: number, field: 'time' | 'distance'): string => {
    const then = previousSet(last, item.sets, at, unit, false, item.exerciseId)?.[field];
    if (then) return then;
    for (let earlier = at - 1; earlier >= 0; earlier--) {
      const typed = item.sets[earlier]?.[field]?.trim();
      if (typed) return typed;
    }
    return plannedLow === null ? '' : field === 'time' ? clockLabel(plannedLow) : String(plannedLow);
  };
  // A rower, treadmill or air bike: how far beside how long, optional (lib/workout.ts tracksDistance).
  const distanceToo = measure === 'time' && tracksDistance(item.exerciseId);
  // A hold that can take a weight (a weighted plank): a weight box before its time, blank for none.
  const holdWeight = measure === 'time' && !distanceToo && holdsWeight(item.exerciseId);
  // Closer gaps and narrower boxes where a row holds more: RPE's column, or a weighted hold's weight, time and
  // stopwatch on a phone under 360 points (at 64-point boxes its tick ran past the card).
  const squeeze = rpeColumn || (holdWeight && !roomy);
  // A treadmill's or bike's typed in your unit, km or miles (Workout settings → Distance); a rower's in metres.
  const cardioIn = distanceInput(item.exerciseId, true);
  // Its distance until you type: last time's at the same place, else the set above's (never the plan's time).
  const distanceFor = (at: number): string => {
    const then = previousSet(last, item.sets, at, unit, false, item.exerciseId)?.distance;
    if (then) return then;
    for (let earlier = at - 1; earlier >= 0; earlier--) {
      const typed = item.sets[earlier]?.distance?.trim();
      if (typed) return typed;
    }
    return '';
  };
  // A stopwatch on one set of a hold: when it started.
  const [watch, setWatch] = useState<{ at: number; since: number } | null>(null);
  // What a screen reader hears as it happens: a record, warm-ups added, the stopwatch (on the web too).
  const { say, region } = useAnnouncer();

  const setAt = (at: number, patch: Partial<ActiveItem['sets'][number]>) => onChange(index, item.sets.map((set, i) => (i === at ? { ...set, ...patch } : set)));

  /** A set made a warm-up, drop set or set to failure, or back to an ordinary one. */
  const setKind = (at: number, kind: SetKind | 'normal') => {
    haptic.select();
    onChange(
      index,
      item.sets.map((set, i) => {
        if (i !== at) return set;
        // A warm-up is meant to be easy, so it has no RPE: one given before goes.
        const { kind: _old, rpe, ...rest } = set;
        if (kind === 'normal') return { ...rest, ...(rpe !== undefined ? { rpe } : {}) };
        return { ...rest, kind, ...(rpe !== undefined && kind !== 'warmup' ? { rpe } : {}) };
      }),
    );
    if (kind === 'warmup' && rating === at) setRating(null);
  };
  /** Any one set taken out (not only the last), as long as one is left. */
  const removeSetAt = (at: number) => {
    if (item.sets.length <= 1) return;
    haptic.select();
    const spoken = tags[at]!.spoken;
    // A stopwatch or RPE chips on this set or one below it would now point at the wrong set.
    if (watch && watch.at >= at) setWatch(null);
    if (rating !== null && rating >= at) setRating(null);
    onChange(index, removeSet(item.sets, at));
    say(`${name}, ${spoken} removed`);
  };
  /** iPhone: Apple's action sheet. Elsewhere GymGO's own (ChoiceSheet, below). */
  const pickKind = (at: number) => {
    if (!askSetKindNatively(`${name}, ${tags[at]!.spoken}`, (kind) => setKind(at, kind), item.sets.length > 1 ? () => removeSetAt(at) : undefined)) setTyping(at);
  };
  const setRpe = (at: number, rpe: number | null) => {
    const { rpe: _old, ...rest } = item.sets[at]!;
    onChange(index, item.sets.map((set, i) => (i === at ? (rpe === null ? rest : { ...rest, rpe }) : set)));
    setRating(null);
  };

  // Warm-ups (Pro), before the first working set: on a barbell the bar, then about 40%, 60% and 80%
  // of your working weight; with dumbbells or a machine about 50% and 75%, in steps they can make
  // (Standard; Workout settings → Warm-ups makes them Quick or Thorough).
  const addWarmUps = () => {
    if (!isPro) return onWarmUpPro();
    if (!warmKit) return;
    const typed = item.sets.find((set) => set.kind !== 'warmup' && set.weight.trim())?.weight;
    const working = typed ? parseWeight(typed) : weightGuess;
    if (typeof working !== 'number' || !(working > 0)) {
      return setHint(warmKit === 'barbell' ? `Type your working weight first (over the ${formatWeight(bar, unit)} bar): the warm-ups build up to it.` : 'Type your working weight first: the warm-ups build up to it.');
    }
    const ramp = warmKit === 'barbell' ? warmUpSets(working, unit, bar, plates ?? PLATES[unit], warmUpStyle) : stepWarmUps(working, unit, warmKit, warmUpStyle);
    if (ramp.length === 0) {
      return setHint(warmKit === 'barbell' ? `Type your working weight first (over the ${formatWeight(bar, unit)} bar): the warm-ups build up to it.` : 'At this weight, your first set is warm-up enough.');
    }
    setHint(null);
    // The sets move down: an RPE row open under one would end up under another.
    setRating(null);
    haptic.select();
    onChange(index, withWarmUps(item.sets, ramp));
    say(`${ramp.length} warm-up sets added to ${name}`);
  };

  const tick = (at: number, timedAs?: string) => {
    const set = item.sets[at]!;
    if (set.done) {
      setAt(at, { done: false });
      return;
    }
    if (timed) {
      // A time (typed, from the stopwatch, else last time's or the plan's), or a distance and any weight carried.
      const weight = measure === 'distance' || holdWeight ? tidyWeight(set.weight, unit).trim() || weightAt(at) : '';
      if (parseWeight(weight) === undefined) return setHint(`That weight doesn’t read as a number of ${unit}.`);
      const patch: Partial<ActiveItem['sets'][number]> = { done: true, weight, reps: '' };
      // Ticked while its stopwatch runs: the stopwatch stops, and its time goes in.
      const watched = !timedAs && watch?.at === at && Date.now() >= watch.since ? clockLabel(Math.max(1, Math.floor((Date.now() - watch.since) / 1000))) : undefined;
      if (watch?.at === at) setWatch(null);
      // Timed by the stopwatch: how long it was is said, as the box it was in has gone.
      const clocked = timedAs ?? watched;
      const heard = clocked ? `${name}, ${tags[at]!.spoken} done: ${spokenClock(parseTime(clocked) ?? 0)}` : null;
      if (measure === 'time') {
        const time = clocked ?? (tidyTime(set.time ?? '').trim() || timedFor(at, 'time'));
        if (parseTime(time) === undefined) return setHint('Type how long it took (1:30, or 90 for 90 seconds), or use the stopwatch.');
        patch.time = time;
        if (distanceToo) {
          const typed = tidyDistance(set.distance ?? '', cardioIn).trim();
          if (typed && parseDistance(typed, cardioIn) === undefined) return setHint(`Type how far it was in ${distanceWords(cardioIn)}, or leave it blank.`);
          const distance = typed || distanceFor(at);
          if (distance) patch.distance = distance;
        }
      } else {
        const distance = tidyDistance(set.distance ?? '').trim() || timedFor(at, 'distance');
        if (parseDistance(distance) === undefined) return setHint('Type how far it was, in metres.');
        patch.distance = distance;
      }
      setHint(null);
      const sets = item.sets.map((each, i) => (i === at ? { ...each, ...patch } : each));
      const best = bestSoFar(sets, unit, before, measure)[at];
      if (best) {
        haptic.success();
        playSound('record');
      } else haptic.tap();
      const record = best ? `${RECORD_WORD[best]} on ${name}` : null;
      if (heard || record) say([heard, record].filter(Boolean).join('. '));
      onChange(index, sets);
      onRest(index, at);
      return;
    }
    // As typed, tidied ("62.5 kg" → "62.5", "135 lb" in kg converted, "8 reps" → "8"): ticking straight
    // from the box comes before the box's own tidy on leaving it.
    const weight = tidyWeight(set.weight, unit).trim() || (bodyWeight || timed ? '' : weightAt(at));
    const reps = timed ? '1' : tidyReps(set.reps).trim() || (repsGuessAt(at) !== null ? String(repsGuessAt(at)) : '');
    if (!timed && (parseReps(reps) === undefined || parseReps(reps) === 0)) return setHint('Type how many reps you did.');
    if (parseWeight(weight) === undefined) return setHint(`That weight doesn’t read as a number of ${unit}.`);
    setHint(null);
    const sets = item.sets.map((each, i) => (i === at ? { ...each, done: true, weight, reps } : each));
    const best = timed ? null : bestSoFar(sets, unit, before)[at];
    if (best) {
      haptic.success();
      playSound('record');
      say(`${RECORD_WORD[best]} on ${name}`);
    } else haptic.tap();
    onChange(index, sets);
    // Rest after every set but the exercise's last; in a superset or circuit, once the round is done.
    onRest(index, at);
    // With RPE on, the set asks how hard it was (not a warm-up: it's meant to be easy).
    if (rpeOn && !timed && set.kind !== 'warmup') setRating(at);
    return true;
  };

  // Return (a keyboard's Enter, Android's Next) goes through a set as you'd write it: weight, then reps,
  // then ticks it and goes on to the next set still to do. An iPhone's number pad has no Return key.
  const fields = useRef(new Map<string, { focus?: () => void } | null>());
  const fieldRefs = useRef(new Map<string, (node: unknown) => void>());
  const fieldRef = (key: string) => {
    let keep = fieldRefs.current.get(key);
    if (!keep) {
      keep = (node: unknown) => void fields.current.set(key, node as { focus?: () => void } | null);
      fieldRefs.current.set(key, keep);
    }
    return keep;
  };
  const repsDone = (at: number) => {
    const next = item.sets.findIndex((each, i) => i > at && !each.done);
    if (tick(at) !== true || next < 0) return;
    // On a body-weight move the weight's usually blank: straight to the reps.
    requestAnimationFrame(() => fields.current.get(`${bodyWeight ? 'reps' : 'weight'}-${next}`)?.focus?.());
  };

  // The stopwatch: tap to start it on a set; tap again to stop, which puts its time in and ticks the set.
  // With the count-in on (Workout settings), it starts after 3, 2, 1, to get into position.
  const startWatch = (at: number) => {
    haptic.select();
    setHint(null);
    setWatch({ at, since: Date.now() + (countIn ? COUNT_IN_MS : 0) });
    say(countIn ? `Stopwatch starts in 3 seconds: ${name}, ${tags[at]!.spoken}` : `Stopwatch started: ${name}, ${tags[at]!.spoken}`);
  };
  const stopWatch = () => {
    if (!watch) return;
    setWatch(null);
    // Stopped while still counting in: nothing was timed, so nothing is ticked.
    if (Date.now() < watch.since) return say('Stopwatch stopped before it started');
    const seconds = Math.max(1, Math.floor((Date.now() - watch.since) / 1000));
    tick(watch.at, clockLabel(seconds));
  };

  // A finisher's plan is its cue ("6 × 250 m hard"), never "3 × see cue".
  const planLine = (timed && item.planned <= 1) || item.reps === 'see cue' ? undefined : `${item.setReps?.length ? item.setReps.join(', ') : `${item.planned} × ${item.reps}`}${item.restSeconds ? ` · ${restLabel(item.restSeconds)} rest` : ''}`;

  return (
    <View style={styles.card}>
      {/* In a superset or circuit: a line down its edge, so the group reads as one at a glance. */}
      {group && <View style={styles.groupRail} aria-hidden />}
      {region}
      <View style={styles.cardHead}>
        {/* Turns green once every set is ticked; a tap shows how to do it, over the workout.
            The exercise you're on goes through 3 reps as you reach it and after each set ticked, then holds still:
            on a loop it drew its picture again every frame for the whole workout. */}
        <HowToTile
          exerciseId={item.exerciseId}
          size={52}
          on={current}
          done={item.sets.length > 0 && item.sets.every((set) => set.done)}
          reps={CUE_REPS}
          again={current ? 1 + item.sets.filter((set) => set.done).length : 0}
          plan={planLine}
          onPage={() => onHowTo(item.exerciseId)}
        />
        {/* How far it's got, its name and its plan; Swap, Rest and Plates sit in a row of their own under all this. */}
        <View style={styles.flex}>
          <Txt variant="label" color={color.brand} numberOfLines={1}>
            {`${group ? `${groupTag(group)} · ` : ''}${item.sets.filter((set) => set.done).length} of ${item.sets.length} ${item.sets.length === 1 ? 'set' : 'sets'} done`}
          </Txt>
          <Txt variant="headline">{name}</Txt>
          <Txt variant="footnote" color={color.labelSecondary} style={styles.meta}>
            {planLine ?? exercise?.cue ?? item.reps}
          </Txt>
        </View>
        {/* Its menu: reorder the list, make a superset, put another exercise in its place, or take it out. */}
        <Pressable
          onPress={() => {
            haptic.select();
            onMenu(index);
          }}
          accessibilityRole="button"
          accessibilityLabel={`More for ${name}`}
          {...({ dataSet: { focusKey: `exercise-menu-${item.exerciseId}` } } as object)}
          hitSlop={6}
          style={({ pressed }) => [styles.moreButton, pressed && { backgroundColor: color.fill }]}
        >
          <Icon name="more" size={20} color={color.labelSecondary} />
        </Pressable>
      </View>
      {/* Its tools, in one row across the card: what to swap it for, its rest, the plates for the bar. */}
      <View style={styles.tools}>
        {swapTo && <SwapButton name={name} swapTo={swapTo} onSwap={() => onSwap(index)} />}
        <Pressable
          onPress={() => {
            haptic.select();
            setResting((open) => !open);
          }}
          accessibilityRole="button"
          aria-expanded={resting}
          accessibilityLabel={`Rest after each set of ${name}: ${item.restSeconds ? restLabel(item.restSeconds) : 'none'}. Change it`}
          hitSlop={8}
          style={({ pressed }) => [styles.platesButton, pressed && { opacity: 0.6 }]}
        >
          <Icon name="timer" size={15} color={color.brandOnTint} />
          <Txt variant="caption" color={color.brandOnTint} style={face('semibold')}>
            Rest
          </Txt>
        </Pressable>
        {COUNTS_REPS && filmed(item.exerciseId) && (
          // The camera counts the next set and writes it in (app/rep-counter.tsx).
          <Pressable
            onPress={() => {
              haptic.select();
              opens.push({ pathname: '/rep-counter', params: { exercise: item.exerciseId } });
            }}
            accessibilityRole="button"
            accessibilityLabel={`Count my reps of ${name} with the camera`}
            hitSlop={8}
            style={({ pressed }) => [styles.platesButton, pressed && { opacity: 0.6 }]}
          >
            <Icon name="eye" size={15} color={color.brandOnTint} />
            <Txt variant="caption" color={color.brandOnTint} style={face('semibold')}>
              Count
            </Txt>
          </Pressable>
        )}
        {barbell && (
          <Pressable
            onPress={() => onPlates(item.sets.find((set) => set.weight.trim())?.weight ?? (weightGuess !== null ? String(weightGuess) : null))}
            accessibilityRole="button"
            accessibilityLabel={`Plates to load on the bar for ${name}`}
            hitSlop={8}
            style={({ pressed }) => [styles.platesButton, pressed && { opacity: 0.6 }]}
          >
            <Icon name="plates" size={15} color={color.brandOnTint} />
            <Txt variant="caption" color={color.brandOnTint} style={face('semibold')}>
              Plates
            </Txt>
          </Pressable>
        )}
      </View>

      {resting && (
        <View style={styles.restPicker} role="radiogroup" accessibilityLabel={`Rest after each set of ${name}`}>
          <Txt variant="caption" color={color.labelSecondary}>
            Rest after each set, for this workout
          </Txt>
          <View style={styles.restChips}>
            {REST_CHOICES.map((seconds) => (
              <Chip
                key={seconds}
                radio
                label={seconds === 0 ? 'Off' : restLabel(seconds)}
                selected={item.restSeconds === seconds}
                accessibilityLabel={seconds === 0 ? 'No rest timer' : `${restLabel(seconds)} rest`}
                onPress={() => {
                  onRestChange(index, seconds);
                  setResting(false);
                }}
              />
            ))}
          </View>
        </View>
      )}

      {/* The saved workout's note on it, for this workout ("seat on 4"); yours on the exercise itself is below. */}
      {item.note ? (
        <View style={styles.itemNote} accessible accessibilityLabel={`In this workout: ${item.note}`}>
          <Icon name="note" size={14} color={color.brandOnTint} />
          <Txt variant="footnote" color={color.label} style={styles.flex}>
            {item.note}
          </Txt>
        </View>
      ) : null}
      <ExerciseNote exerciseId={item.exerciseId} name={name} editing={noting} onEditing={setNoting} />

      {(!timed || last) && (
        <View style={styles.guides}>
          <Txt variant="footnote" color={color.labelSecondary}>
            {last
              ? `${last.sameWorkout ? 'Last time in this workout' : 'Last time'} (${shortDate(last.date)}): ${setsSummary(last.sets, last.unit, bodyWeight, item.exerciseId)}`
              : `First time logging this one.${exercise?.cue ? ` ${exercise.cue}` : ''}`}
          </Txt>
          {target ? (
            <View
              style={styles.target}
              accessible
              accessibilityLabel={`Next target: ${target.weight !== null ? (target.weight < 0 ? `${formatWeight(-target.weight, unit)} of help for ` : `${bodyWeight ? 'body weight plus ' : ''}${formatWeight(target.weight, unit)} for `) : ''}${target.reps} reps. ${target.why}`}
            >
              <Icon name="target" size={14} color={color.goodInk} />
              <Txt variant="footnote" color={color.goodInk} style={[styles.flex, face('medium')]}>
                Aim: {target.weight !== null ? `${weightShown(target.weight, unit, bodyWeight)} × ${target.reps}` : `${target.reps} reps`}. {target.why}
              </Txt>
            </View>
          ) : (
            !isPro &&
            !timed &&
            last && (
              <Pressable onPress={onPro} accessibilityRole="button" accessibilityLabel="Next-session targets are part of GymGO Pro" style={styles.proHint}>
                <Icon name="target" size={13} color={color.brand} />
                <Txt variant="caption" color={color.brand} style={face('semibold')}>
                  What to lift next · Pro
                </Txt>
              </Pressable>
            )
          )}
        </View>
      )}

      {/* Headings are words to read, so secondary grey (tertiary is for what needn't be). */}
      {timed && (
        <View style={[styles.setHead, squeeze && styles.tight]}>
          <Txt variant="caption" color={color.labelSecondary} style={styles.setCol}>
            SET
          </Txt>
          {(measure === 'distance' || holdWeight) && (
            <>
              <Txt variant="caption" color={color.labelSecondary} style={[styles.inputCol, squeeze && styles.narrow]}>
                {unit.toUpperCase()}
              </Txt>
              <View style={styles.times} />
            </>
          )}
          <Txt variant="caption" color={color.labelSecondary} style={[styles.inputCol, squeeze && styles.narrow]}>
            {measure === 'time' ? 'TIME' : 'METRES'}
          </Txt>
          {measure === 'time' && <View style={styles.watchCol} />}
          {distanceToo && (
            <Txt variant="caption" color={color.labelSecondary} style={styles.inputCol}>
              {distanceHeading(cardioIn)}
            </Txt>
          )}
          {/* With a time and a distance (or a weight and a time), both boxes show last time's, so no Previous column to squeeze them. */}
          {last && !distanceToo && !holdWeight && (roomy || measure !== 'distance') ? (
            <Txt variant="caption" color={color.labelSecondary} style={[styles.previousCol, styles.previous]} numberOfLines={1}>
              PREVIOUS
            </Txt>
          ) : (
            <View style={styles.previousCol} />
          )}
          <View style={styles.tickCol} />
        </View>
      )}
      {!timed && (
        <View style={[styles.setHead, squeeze && styles.tight]}>
          <Txt variant="caption" color={color.labelSecondary} style={styles.setCol}>
            SET
          </Txt>
          <Txt variant="caption" color={color.labelSecondary} style={[styles.inputCol, squeeze && styles.narrow]}>
            {bodyWeight ? 'ADDED' : assisted ? 'HELP' : unit.toUpperCase()}
          </Txt>
          <View style={styles.times} />
          <Txt variant="caption" color={color.labelSecondary} style={[styles.inputCol, squeeze && styles.narrow]}>
            REPS
          </Txt>
          {/* Last time's set at the same place, in the room before the tick (not beside RPE's column: no room). */}
          {!rpeColumn && last && roomy ? (
            <Txt variant="caption" color={color.labelSecondary} style={[styles.previousCol, styles.previous]} numberOfLines={1}>
              PREVIOUS
            </Txt>
          ) : (
            <View style={styles.previousCol} />
          )}
          {rpeColumn && <RpeHead />}
          <View style={styles.tickCol} />
        </View>
      )}

      {/* Each control's label names the exercise: moving from field to field,
          a screen reader would otherwise say "Set 1 done" once per exercise. */}
      {item.sets.map((set, at) => (
        <Fragment key={at}>
        <View style={[styles.setRow, squeeze && styles.tight, set.done && styles.setDone, !!bests[at] && styles.setBest]}>
          {/* The set's number, or W, D or F: a tap picks what kind of set it is. */}
          <Pressable
            onPress={() => pickKind(at)}
            accessibilityRole="button"
            accessibilityLabel={`${name}, ${tags[at]!.spoken}${set.kind ? '' : ', an ordinary set'}. Change the kind of set`}
            hitSlop={6}
            style={({ pressed }) => [styles.setNumber, pressed && { opacity: 0.6 }]}
          >
            <View style={[styles.setTag, set.kind && styles.setTagKind]}>
              <Txt variant="subhead" color={bests[at] ? color.maybeInk : set.kind ? KIND_INK[set.kind]() : color.labelSecondary} style={face('semibold')}>
                {tags[at]!.tag}
              </Txt>
            </View>
            {!!bests[at] && <BestMark />}
          </Pressable>
          {timed && (
            <>
              {(measure === 'distance' || holdWeight) && (
                <>
                  <Input
                    value={set.weight}
                    onChangeText={(weight) => setAt(at, { weight })}
                    onBlur={() => {
                      const tidy = tidyWeight(set.weight, unit);
                      if (tidy !== set.weight) setAt(at, { weight: tidy });
                    }}
                    placeholder={weightAt(at) || '—'}
                    placeholderTextColor={color.labelTertiary}
                    keyboardType="decimal-pad"
                    inputMode="decimal"
                    editable={!set.done}
                    style={[styles.input, squeeze && styles.narrow, set.done && styles.inputDone]}
                    accessibilityLabel={`${name}, ${tags[at]!.spoken} weight in ${unit}, blank for none`}
                  />
                  <Txt variant="subhead" color={color.labelTertiary} style={styles.times} aria-hidden>
                    {holdWeight ? '·' : '×'}
                  </Txt>
                </>
              )}
              {measure === 'time' && watch?.at === at ? (
                <Stopwatch
                  since={watch.since}
                  target={parseTime(timedFor(at, 'time')) ?? null}
                  label={`${name}, ${tags[at]!.spoken}: stopwatch running`}
                  onReached={() => say(`Target time reached: ${name}, ${tags[at]!.spoken}`)}
                />
              ) : (
                <Input
                  value={(measure === 'time' ? set.time : set.distance) ?? ''}
                  onChangeText={(text) => setAt(at, measure === 'time' ? { time: text } : { distance: text })}
                  // Leaving the box tidies it: "90" → "1:30", "1.2 km" → "1200".
                  onBlur={() => {
                    const typed = (measure === 'time' ? set.time : set.distance) ?? '';
                    const tidy = measure === 'time' ? tidyTime(typed) : tidyDistance(typed);
                    if (tidy !== typed) setAt(at, measure === 'time' ? { time: tidy } : { distance: tidy });
                  }}
                  placeholder={timedFor(at, measure) || (measure === 'time' ? '0:00' : '—')}
                  placeholderTextColor={color.labelTertiary}
                  keyboardType={measure === 'time' ? 'numbers-and-punctuation' : 'decimal-pad'}
                  inputMode={measure === 'time' ? 'text' : 'decimal'}
                  editable={!set.done}
                  style={[styles.input, squeeze && styles.narrow, set.done && styles.inputDone]}
                  accessibilityLabel={`${name}, ${tags[at]!.spoken} ${measure === 'time' ? 'time, in minutes and seconds' : 'distance in metres'}`}
                />
              )}
              {measure === 'time' &&
                (set.done ? (
                  <View style={styles.watchCol} />
                ) : (
                  <Pressable
                    onPress={(event) => {
                      if (watch?.at !== at) return startWatch(at);
                      // The button goes once the set's ticked: focus goes on to what's next, not with it (lib/focusNext.ts).
                      focusNextWhenGone((event as unknown as { currentTarget?: unknown }).currentTarget);
                      stopWatch();
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={watch?.at === at ? `Stop the stopwatch: ${name}, ${tags[at]!.spoken} done` : `Start a stopwatch: ${name}, ${tags[at]!.spoken}`}
                    hitSlop={6}
                    style={({ pressed }) => [styles.watchCol, styles.watchButton, watch?.at === at && styles.watchOn, pressed && { opacity: 0.6 }]}
                  >
                    <Icon name={watch?.at === at ? 'pause' : 'play'} size={14} color={watch?.at === at ? color.onBrand : color.brandOnTint} />
                  </Pressable>
                ))}
              {distanceToo && (
                <Input
                  value={set.distance ?? ''}
                  onChangeText={(distance) => setAt(at, { distance })}
                  onBlur={() => {
                    const typed = set.distance ?? '';
                    const tidy = tidyDistance(typed, cardioIn);
                    if (tidy !== typed) setAt(at, { distance: tidy });
                  }}
                  placeholder={distanceFor(at) || '—'}
                  placeholderTextColor={color.labelTertiary}
                  keyboardType="decimal-pad"
                  inputMode="decimal"
                  editable={!set.done}
                  style={[styles.input, squeeze && styles.narrow, set.done && styles.inputDone]}
                  accessibilityLabel={`${name}, ${tags[at]!.spoken} distance in ${distanceWords(cardioIn)}, blank for none`}
                />
              )}
            </>
          )}
          {!timed && (
            <>
              <Input
                ref={fieldRef(`weight-${at}`)}
                value={set.weight}
                onChangeText={(weight) => setAt(at, { weight })}
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => fields.current.get(`reps-${at}`)?.focus?.()}
                // Leaving the box tidies what was typed: "62.5 kg" → "62.5", "135 lb" in a kg workout → its kg.
                onBlur={() => {
                  const tidy = tidyWeight(set.weight, unit);
                  if (tidy !== set.weight) setAt(at, { weight: tidy });
                }}
                placeholder={bodyWeight ? 'BW' : weightAt(at) || '—'}
                placeholderTextColor={color.labelTertiary}
                keyboardType="decimal-pad"
                inputMode="decimal"
                editable={!set.done}
                style={[styles.input, squeeze && styles.narrow, set.done && styles.inputDone]}
                accessibilityLabel={assisted ? `${name}, ${tags[at]!.spoken} help in ${unit}, blank for none` : `${name}, ${tags[at]!.spoken} weight in ${unit}${bodyWeight ? ', blank for body weight' : ''}`}
              />
              {/* Between the boxes, decoration: the headings above say weight and reps. */}
              <Txt variant="subhead" color={color.labelTertiary} style={styles.times} aria-hidden>
                ×
              </Txt>
              <Input
                ref={fieldRef(`reps-${at}`)}
                value={set.reps}
                onChangeText={(reps) => setAt(at, { reps })}
                returnKeyType="done"
                onSubmitEditing={() => repsDone(at)}
                onBlur={() => {
                  const tidy = tidyReps(set.reps);
                  if (tidy !== set.reps) setAt(at, { reps: tidy });
                }}
                placeholder={repsGuessAt(at) !== null ? String(repsGuessAt(at)) : '—'}
                placeholderTextColor={color.labelTertiary}
                keyboardType="number-pad"
                inputMode="numeric"
                editable={!set.done}
                style={[styles.input, squeeze && styles.narrow, set.done && styles.inputDone]}
                accessibilityLabel={`${name}, ${tags[at]!.spoken} reps`}
              />
            </>
          )}
          {(() => {
            const previous = !rpeColumn ? previousSet(last, item.sets, at, unit, bodyWeight, item.exerciseId) : null;
            // A hold's Previous is a time, a carry's a distance; last time's reps don't go in their boxes.
            if (!previous || distanceToo || holdWeight || (!roomy && (!timed || measure === 'distance')) || (timed && !(measure === 'time' ? previous.time : previous.distance))) return <View style={styles.previousCol} />;
            // Tap to copy last time's set in, while the set's still to do.
            const copy = timed
              ? measure === 'time'
                ? { time: previous.time }
                : { weight: previous.weight, distance: previous.distance }
              : { weight: previous.weight, reps: previous.reps };
            return (
              <Pressable
                onPress={set.done ? undefined : () => setAt(at, copy)}
                disabled={set.done}
                accessibilityRole="button"
                accessibilityLabel={`${name}, ${tags[at]!.spoken}: last time ${previous.label}${set.done ? '' : '. Use it'}`}
                hitSlop={4}
                style={({ pressed }) => [styles.previousCol, styles.previousCell, pressed && { opacity: 0.5 }]}
              >
                <Txt variant="footnote" color={color.labelTertiary} numberOfLines={1} style={styles.previous}>
                  {previous.label}
                </Txt>
              </Pressable>
            );
          })()}
          {/* How hard it was, once it's done (not a warm-up: it's meant to be easy). */}
          {rpeColumn && (
            <RpeCell
              value={set.rpe}
              label={`${name}, ${tags[at]!.spoken}`}
              open={rating === at}
              onPress={set.done && set.kind !== 'warmup' ? () => setRating(rating === at ? null : at) : null}
            />
          )}
          <Pressable
            onPress={() => tick(at)}
            accessibilityRole="checkbox"
            aria-checked={set.done}
            accessibilityLabel={`${name}, ${tags[at]!.spoken} done${bests[at] ? `: ${RECORD_WORD[bests[at]!]}` : ''}`}
            hitSlop={8}
            style={styles.tickHit}
          >
            <Tick done={set.done} />
          </Pressable>
        </View>
        {/* With RPE on: how hard a ticked set was, asked as it's ticked; its cell in the row changes it after. */}
        {rpeColumn && rating === at && <RpePicker label={`${name}, ${tags[at]!.spoken}`} value={set.rpe ?? null} onPick={(rpe) => setRpe(at, rpe)} onClose={() => setRating(null)} />}
        </Fragment>
      ))}

      <LiveLine>
        {hint && (
          <Txt variant="footnote" color={color.maybeInk}>
            {hint}
          </Txt>
        )}
      </LiveLine>

      <View style={styles.setButtons}>
        <Pressable
          onPress={() => {
            haptic.select();
            const previous = item.sets[item.sets.length - 1];
            onChange(index, [
              ...item.sets,
              { weight: previous?.weight ?? '', reps: previous?.reps ?? '', done: false, ...(previous?.time ? { time: previous.time } : {}), ...(previous?.distance ? { distance: previous.distance } : {}) },
            ]);
          }}
          accessibilityRole="button"
          accessibilityLabel={`Add set: ${name}`}
          style={({ pressed }) => [styles.smallButton, pressed && { opacity: 0.6 }]}
        >
          <Icon name="plus" size={13} color={color.brand} />
          <Txt variant="footnote" color={color.brand} style={face('semibold')}>
            Add set
          </Txt>
        </Pressable>
        {warmKit && (
          <Pressable
            onPress={addWarmUps}
            accessibilityRole="button"
            accessibilityLabel={isPro ? `Add warm-up sets before ${name}` : `Warm-ups for ${name}, with GymGO Pro`}
            style={({ pressed }) => [styles.smallButton, pressed && { opacity: 0.6 }]}
          >
            <Icon name="sunrise" size={13} color={color.brand} />
            <Txt variant="footnote" color={color.brand} style={face('semibold')}>
              {isPro ? 'Warm-ups' : 'Warm-ups · Pro'}
            </Txt>
          </Pressable>
        )}
        {!note && !noting && (
          <Pressable
            onPress={() => {
              haptic.select();
              setNoting(true);
            }}
            accessibilityRole="button"
            accessibilityLabel={`Add a note on ${name}, shown each time you do it`}
            {...noteFocusKey(item.exerciseId)}
            style={({ pressed }) => [styles.smallButton, pressed && { opacity: 0.6 }]}
          >
            <Icon name="note" size={13} color={color.brand} />
            <Txt variant="footnote" color={color.brand} style={face('semibold')}>
              Note
            </Txt>
          </Pressable>
        )}
        {item.sets.length > 1 && !item.sets[item.sets.length - 1]!.done && (
          <Pressable
            onPress={() => {
              haptic.select();
              onChange(index, item.sets.slice(0, -1));
            }}
            accessibilityRole="button"
            accessibilityLabel={`Remove the last set of ${name}`}
            style={({ pressed }) => [styles.smallButton, pressed && { opacity: 0.6 }]}
          >
            <Icon name="minus" size={13} color={color.labelSecondary} />
            <Txt variant="footnote" color={color.labelSecondary} style={face('semibold')}>
              Remove set
            </Txt>
          </Pressable>
        )}
      </View>

      {typing !== null && item.sets[typing] && (
        <ChoiceSheet
          title={`${name}, ${tags[typing]!.spoken}`}
          message={KIND_MESSAGE}
          options={KIND_OPTIONS}
          selected={item.sets[typing]!.kind ?? 'normal'}
          onPick={(kind) => setKind(typing, kind)}
          actions={item.sets.length > 1 ? [{ key: 'remove', label: REMOVE_SET, destructive: true }] : []}
          onAction={() => removeSetAt(typing)}
          onClose={() => setTyping(null)}
        />
      )}
    </View>
  );
});

/** Beside the number of a ticked set that beats your best so far: a gold trophy, popping in. Its tick names the record. */
function BestMark() {
  return (
    <Animated.View entering={POP_IN} aria-hidden>
      <Icon name="trophy" size={13} color={color.maybeInk} />
    </Animated.View>
  );
}

/** The set's tick, which pops once when it's ticked. */
const standardLook = () => currentLook() === LOOKS.standard;

/** A ring to tick; ticked, a filled green disc with a white check and a little glow, popping as it lands. */
function Tick({ done }: { done: boolean }) {
  const pop = usePop(done);
  return (
    <Animated.View style={[styles.tick, done ? [styles.tickDone, standardLook() && { boxShadow: `0px 3px 10px ${alpha(color.good, 0.4)}` }] : styles.tickTodo, pop]}>
      {done && <Icon name="check" size={16} color="#FFFFFF" weight="bold" />}
    </Animated.View>
  );
}

// --- Time ------------------------------------------------------------------------

/** The screen stays on while this workout is open, so it isn't locked between sets (unless switched off in Workout settings). */
function StayAwake() {
  useKeepAwake('gymgo-workout', { suppressDeactivateWarnings: true });
  return null;
}

/** "12:04", ticking by itself so the rest of the screen doesn't redraw every second. */
function Elapsed({ since }: { since: string }) {
  const now = useNow(true);
  return <>{clockLabel((now - Date.parse(since)) / 1000)}</>;
}

/**
 * A hold's stopwatch, in its time box's place, by itself so the card doesn't
 * redraw. With a target time (the plan's, last time's or the set above's)
 * it counts down to it, a soft beep at 3, 2 and 1 and a buzz at zero, then
 * counts the time past it in green; stopping always puts in the whole time.
 */
function Stopwatch({ since, label, target = null, onReached }: { since: number; label: string; target?: number | null; onReached?: () => void }) {
  const now = useNow(true, 250);
  // Counting in (Workout settings): 3, 2, 1, each with a beep, then it starts with a buzz.
  const countingIn = now < since ? Math.ceil((since - now) / 1000) : null;
  const counted = useRef<number | null>(null);
  useEffect(() => {
    if (countingIn === counted.current) return;
    counted.current = countingIn;
    if (countingIn !== null) playSound('timer-count');
    else if (since > Date.now() - 1000) {
      haptic.tap();
      playSound('timer-go');
    }
  }, [countingIn, since]);
  const seconds = Math.max(0, Math.floor((now - since) / 1000));
  const left = target && target > 0 ? target - seconds : null;
  const over = left !== null && left <= 0;
  // Each cue once: the last three seconds, then the target.
  const cued = useRef<number | null>(null);
  useEffect(() => {
    if (countingIn !== null || left === null || cued.current === left) return;
    if (left > 0 && left <= 3) {
      cued.current = left;
      playSound('timer-count');
    } else if (left <= 0 && cued.current !== 0) {
      cued.current = 0;
      haptic.success();
      playSound('timer-go');
      onReached?.();
    }
  }, [left, onReached, countingIn]);
  const shown = countingIn !== null ? String(countingIn) : left === null ? clockLabel(seconds) : over ? `+${clockLabel(-left)}` : clockLabel(left);
  // A timer, read with how long so far ("42 seconds"), not "zero forty-two"; it doesn't speak each second.
  const spoken = countingIn !== null ? `starts in ${countingIn}` : left === null ? spokenClock(seconds) : over ? `target reached, ${spokenClock(seconds)} in all` : `${spokenClock(left)} to go`;
  return (
    <View style={[styles.input, styles.watching]} accessible role="timer" accessibilityLabel={`${label}, ${spoken}`}>
      <Txt variant="body" color={countingIn !== null ? color.labelSecondary : over ? color.goodInk : color.brand} style={[face('semibold'), styles.watchText]} aria-hidden>
        {shown}
      </Txt>
      {/* How far to the target, as a line along the box's foot. */}
      {target && countingIn === null ? <View style={[styles.watchBar, { width: `${Math.min(100, (seconds / target) * 100)}%`, backgroundColor: over ? color.good : color.brand }]} /> : null}
    </View>
  );
}

// --- Rest ------------------------------------------------------------------------

/** The rest bar rises from the bottom as a rest starts, and sinks away when it's up. */
const REST_IN = FadeInDown.duration(300).easing(ARRIVE_CURVE).reduceMotion(ReduceMotion.System);
const REST_OUT = FadeOutDown.duration(200).easing(LEAVE_CURVE).reduceMotion(ReduceMotion.System);

function RestBar({ endsAt, total, bottom, next }: { endsAt: number; total: number; bottom: number; next: string | null }) {
  const now = useNow(true);
  // The clock as it draws, not at the last tick: a rest started between ticks
  // (the next set ticked, or +15) would otherwise show a second too many.
  const left = timeLeft(endsAt, Math.max(now, Date.now()));
  // Woken exactly when the rest is up, not at the next once-a-second tick.
  const [, wake] = useState(0);
  useEffect(() => {
    const timer = setTimeout(() => wake((n) => n + 1), Math.max(0, endsAt - Date.now()) + 15);
    return () => clearTimeout(timer);
  }, [endsAt]);
  const ended = left === 0;
  // On a small phone the buttons draw tighter, so the clock keeps its one line.
  const compact = useWindowDimensions().width < 360;
  // The rest is over: a buzz, a chime, and the bar goes (lib/restOver.ts).
  useEffect(() => {
    if (ended) restIsOver(endsAt);
  }, [ended, endsAt]);
  // What's left as the button is pressed, not at the last tick.
  const leftNow = () => timeLeft(endsAt, Date.now());
  // +15 past the rest's length stretches it (kept with the session, so the
  // ring drains against it after leaving the screen too); −15 leaves it.
  const onChange = setRestLeft;
  return (
    // The prop, not a style: inline, a browser drops 'box-none' and the full-width wrap swallowed clicks beside the card.
    <Animated.View entering={REST_IN} exiting={REST_OUT} style={[styles.restWrap, { bottom: bottom + space[3] }]} pointerEvents="box-none">
      <Glass kind="sheet" style={styles.rest}>
        <View style={[styles.restRow, compact && styles.restRowCompact]}>
          <RestRing endsAt={endsAt} total={total} />
          <View style={styles.flex} accessibilityLiveRegion="polite">
            <Txt variant="caption" color={color.labelSecondary}>
              Rest
            </Txt>
            <Txt variant="figure" style={styles.restClock} numberOfLines={1}>
              {clockLabel(left)}
            </Txt>
          </View>
          <RestButton label="−15" onPress={() => onChange(Math.max(0, leftNow() - 15))} name="Fifteen seconds less" compact={compact} />
          <RestButton label="+15" onPress={() => onChange(leftNow() + 15)} name="Fifteen seconds more" compact={compact} />
          <RestButton label="Skip" onPress={() => onChange(0)} name="Skip the rest" strong compact={compact} />
        </View>
        {/* What's next, so the bar can be loaded while you rest (lib/restNext.ts). */}
        {next && (
          <View style={[styles.restNext, compact && styles.restNextCompact]}>
            <Txt variant="footnote" color={color.labelSecondary} numberOfLines={2}>
              {`Up next · ${next}`}
            </Txt>
          </View>
        )}
      </Glass>
    </Animated.View>
  );
}

/**
 * What's left of the rest, as a ring round the timer icon. It redraws four
 * times a second by itself, so it drains in small steps (not a jump a
 * second) without redrawing the whole bar.
 */
function RestRing({ endsAt, total }: { endsAt: number; total: number }) {
  const now = useNow(true, 250);
  const left = timeLeft(endsAt, Math.max(now, Date.now()));
  return (
    <ProgressRing size={38} stroke={3} progress={total > 0 ? left / total : 0} track={color.fill} tint={color.brand}>
      <Icon name="timer" size={16} color={color.brand} />
    </ProgressRing>
  );
}

function RestButton({ label, name, onPress, strong = false, compact = false }: { label: string; name: string; onPress: () => void; strong?: boolean; compact?: boolean }) {
  return (
    <Pressable
      onPress={() => {
        haptic.select();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={name}
      style={({ pressed }) => [styles.restButton, compact && styles.restButtonCompact, strong && styles.restButtonStrong, pressed && { opacity: 0.7 }]}
    >
      <Txt variant="subhead" color={strong ? color.onBrand : color.brand} style={face('semibold')}>
        {label}
      </Txt>
    </Pressable>
  );
}

// --- Done ------------------------------------------------------------------------

/** Under a summary finished with no signal, until it's on your account. */
function KeptHere({ id }: { id: string }) {
  const sent = !isWaiting(useIdNow(id));
  return (
    <View style={styles.keptHere}>
      <Icon name={sent ? 'done' : 'cloud'} size={14} color={sent ? color.goodInk : color.labelSecondary} />
      <Txt variant="footnote" color={sent ? color.goodInk : color.labelSecondary} style={styles.center}>
        {sent ? 'Saved to your account' : `Saved ${Platform.OS === 'web' ? 'in this browser' : 'on this phone'}. It goes to your account when you’re back online.`}
      </Txt>
    </View>
  );
}

function Summary({
  result,
  week,
  count,
  onClose,
  onProgress,
}: {
  result: { session: TrainingSession; records: NewRecord[]; compared: Compared | null };
  /** This week against your weekly goal, when you've set one. */
  week: WeekAfter | null;
  /** Which of your workouts it is (1 for your first), once the log's loaded. */
  count: number | null;
  onClose: () => void;
  onProgress: () => void;
}) {
  const { records, compared } = result;
  // Finished with no signal, then sent while this is open: its pages and buttons go by the id it has now.
  const id = useIdNow(result.session.id);
  const session = useMemo(() => (id === result.session.id ? result.session : { ...result.session, id }), [id, result.session]);
  const { prefs, billing, account, openPro } = useApp();
  const router = useRouter();
  // Not from My workouts: kept there to do again (Pro), then into a folder.
  const [kept, setKept] = useState<{ state: 'idle' | 'saving' | 'saved'; id: string | null }>({ state: 'idle', id: null });
  const keep = async () => {
    const token = account.token;
    if (kept.state !== 'idle' || !token) return;
    if (!billing.isPro) return openPro('workouts');
    // A template's day keeps its own name ("Push"), not the template's after it.
    const saving = friendWorkoutPlan({ ...session, name: workoutTitle(session.name).title }, { keepOwn: true });
    if (!saving) return;
    setKept({ state: 'saving', id: null });
    try {
      const { workout } = await api.saveWorkout(token, { name: saving.name, gymId: null, plan: saving.plan });
      haptic.success();
      setKept({ state: 'saved', id: workout.id });
    } catch {
      setKept({ state: 'idle', id: null });
      setShared('Couldn’t save it. Try again.');
    }
  };
  // Started from one of My workouts and done differently: an offer to change it to match (Pro, as changing it is).
  const [routine, setRoutine] = useState<{ saved: SavedWorkout; line: string; state: 'idle' | 'saving' | 'done' } | null>(null);
  useEffect(() => {
    const token = account.token;
    if (!session.workoutId || !token || !billing.isPro) return;
    let live = true;
    api
      .workouts(token)
      .then(({ workouts }) => {
        const saved = workouts.find((item) => item.id === session.workoutId);
        if (!live || !saved) return;
        const change = routineChange(saved.plan, session);
        if (change.changed && routineFromSession(saved.plan, session)) setRoutine({ saved, line: changeLine(change), state: 'idle' });
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [session, account.token, billing.isPro]);
  const updateRoutine = async () => {
    const token = account.token;
    if (!routine || routine.state !== 'idle' || !token) return;
    const plan = routineFromSession(routine.saved.plan, session);
    if (!plan) return;
    setRoutine({ ...routine, state: 'saving' });
    try {
      await api.editWorkout(token, routine.saved.id, { name: routine.saved.name, plan });
      haptic.success();
      setRoutine({ ...routine, state: 'done' });
    } catch {
      setRoutine({ ...routine, state: 'idle' });
      setShared('Couldn’t update it. Try again.');
    }
  };
  // While you share your workouts with friends (Feed), this one can be kept to yourself; asked as the summary opens.
  const [visibility, setVisibility] = useState<{ hidden: boolean; state: 'idle' | 'saving' } | null>(null);
  useEffect(() => {
    const token = account.token;
    if (!token || isWaiting(session.id)) return;
    let live = true;
    api
      .feedItem(token, session.id)
      .then(({ item, sharing }) => {
        if (live && sharing) setVisibility({ hidden: item.hidden === true, state: 'idle' });
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [session.id, account.token]);
  const toggleHidden = async () => {
    const token = account.token;
    if (!visibility || visibility.state !== 'idle' || !token) return;
    const hidden = !visibility.hidden;
    setVisibility({ hidden: visibility.hidden, state: 'saving' });
    try {
      await api.hideTraining(token, session.id, hidden);
      haptic.select();
      setVisibility({ hidden, state: 'idle' });
    } catch {
      setVisibility({ hidden: visibility.hidden, state: 'idle' });
      setShared(hidden ? 'Couldn’t hide it. Try again.' : 'Couldn’t show it again. Try again.');
    }
  };
  const celebration = celebrationFor(prefs.celebration, billing.isPro);
  // Worked out as the summary opens: the log taking in this workout afterwards doesn't change what it said.
  const [weekNow] = useState(week);
  const unit = session.unit;
  const volume = fromKg(volumeKg(session), unit);
  const [shared, setShared] = useState<string | null>(null);
  const share = async () => {
    const outcome = await shareText(workoutShareText(session, records), session.name);
    setShared(shareLine(outcome));
  };
  const best = bestRecord(records);
  const done = session.exercises.filter((logged) => logged.sets.length > 0);
  const split = useMemo(() => muscleSplit(session.exercises), [session.exercises]);
  // In a browser the Finish button goes with the workout, and focus with it (to the page itself): it comes
  // here, to the heading, so a screen reader says the workout's saved and Tab goes on from it.
  const heading = useFocusOnArrival<ViewInstance>();
  const card = useRef<ViewInstance>(null);
  const [sharingCard, setSharingCard] = useState(false);
  const shareCard = async () => {
    if (!best) return;
    setSharingCard(true);
    const outcome = await shareViewAsImage(card, { name: `record-${exerciseName(best.exerciseId)}`, title: 'My new personal record' });
    setSharingCard(false);
    setShared(imageShareLine(outcome));
  };
  return (
    <View style={styles.page}>
    <PageScroll style={styles.page} contentContainerStyle={[styles.content, styles.summary]}>
      <ScreenOptions options={{ title: '' }} />
      {/* A slot of the mark's own height, which it pops in inside: in a browser an entrance can be lifted out of the
          page's flow once a celebration over it ends, and the title slid up under the trophy. */}
      <View style={styles.heroSlot}>
        <Animated.View entering={records.length ? POP_IN : FADE_IN}>
          <HeroMark icon={records.length ? 'trophy' : 'check'} tint={records.length ? color.maybe : color.good} size={72} />
        </Animated.View>
      </View>
      <View ref={heading} {...FOCUS_FROM_CODE}>
        <Txt variant="largeTitle" style={styles.center} accessibilityRole="header" level={1}>
          {records.length ? `${records.length} new record${records.length === 1 ? '' : 's'}` : 'Workout done'}
        </Txt>
      </View>
      <Txt variant="subhead" color={color.labelSecondary} style={styles.center}>
        {session.gymName ? `${session.name} · ${session.gymName}` : session.name}
      </Txt>
      {count !== null && (
        <Txt variant="footnote" color={color.brandOnTint} style={[styles.center, face('semibold')]}>
          {count === 1 ? 'Your first workout' : `Your ${ordinal(count)} workout`}
        </Txt>
      )}
      {isWaiting(result.session.id) && <KeptHere id={result.session.id} />}
      <GoalsDone session={session} />
      {/* The workout in three figures, counting up as the page arrives. */}
      <View style={styles.summaryStats}>
        <SummaryStat label="time" spoken={`Time, ${durationLabel(Date.parse(session.finishedAt) - Date.parse(session.startedAt))}`}>
          <Txt variant="figure">{durationLabel(Date.parse(session.finishedAt) - Date.parse(session.startedAt))}</Txt>
        </SummaryStat>
        <SummaryStat line label={setCount(session) === 1 ? 'set' : 'sets'} spoken={`${setCount(session)} ${setCount(session) === 1 ? 'set' : 'sets'}`}>
          <CountUp id={`summary.${session.id}.sets`} value={setCount(session)} variant="figure" />
        </SummaryStat>
        {volume > 0 && (
          <SummaryStat line label={`${unit} lifted`} spoken={`${Math.round(volume).toLocaleString()} ${unit} lifted`}>
            <CountUp id={`summary.${session.id}.volume`} value={Math.round(volume)} variant="figure" />
          </SummaryStat>
        )}
      </View>
      {/* Against the last time you did the same workout: more lifted, more sets, quicker or longer. */}
      {compared && (
        <View
          style={[styles.didCard, styles.compareCard]}
          accessible
          accessibilityLabel={`Compared with your last ${compared.last.name}, ${agoLabel(daysAgo(compared.last.finishedAt)).toLowerCase()}: volume ${signed(fromKg(compared.volumeKg, unit), unit)}, sets ${signed(compared.sets)}, time ${signed(compared.minutes, 'min')}`}
        >
          <Txt variant="label" color={color.labelSecondary} numberOfLines={2}>
            {`Compared with your last ${compared.last.name} · ${agoLabel(daysAgo(compared.last.finishedAt))}`}
          </Txt>
          <View style={styles.deltas}>
            <Delta label="volume" value={signed(fromKg(compared.volumeKg, unit), unit)} better={compared.volumeKg > 0.5 ? true : compared.volumeKg < -0.5 ? false : null} />
            <Delta label="sets" value={signed(compared.sets)} better={compared.sets > 0 ? true : compared.sets < 0 ? false : null} />
            <Delta label="time" value={signed(compared.minutes, 'min')} better={null} />
          </View>
        </View>
      )}
      {weekNow && <WeekLine week={weekNow} />}
      <NewMedals session={session} token={account.token} />
      {best && (
        <View style={styles.recordCard}>
          <RecordCard
            ref={card}
            exercise={exerciseName(best.exerciseId)}
            line={recordLine(session, best)}
            kind={best.kind}
            date={session.finishedAt}
            more={records.length - 1}
          />
        </View>
      )}
      {/* What you did, exercise by exercise, as it'll be in your log. */}
      {done.length > 0 && (
        <View style={styles.didCard}>
          <Txt variant="label" color={color.labelSecondary}>
            What you did
          </Txt>
          {done.map((logged, index) => (
            <Fragment key={`${logged.exerciseId}-${index}`}>
              {/* Lines start at the names, as in the app's other lists. */}
              {index > 0 && <View style={styles.didLine} />}
              <View style={styles.did}>
                <ExerciseTile exerciseId={logged.exerciseId} size={36} done />
                <View style={styles.flex}>
                  <Txt variant="subhead" style={face('semibold')} numberOfLines={2}>
                    {exerciseName(logged.exerciseId)}
                  </Txt>
                  <Txt variant="footnote" color={color.labelSecondary}>
                    {setsSummary(logged.sets, unit, addsWeight(logged.exerciseId), logged.exerciseId)}
                  </Txt>
                  {/* A rower's split or a treadmill's pace, from its quickest set. */}
                  {(() => {
                    const per = pacePer(logged.exerciseId);
                    const pace = per ? bestPace(logged.sets, per) : null;
                    return pace ? (
                      <Txt variant="footnote" color={color.labelSecondary}>
                        {`Best pace ${pace.label}`}
                      </Txt>
                    ) : null;
                  })()}
                  {/* The records it set, here rather than in a list of their own that said it all again. */}
                  {records.some((record) => record.exerciseId === logged.exerciseId) && (
                    <View style={styles.didRecord}>
                      <Icon name="trophy" size={12} color={color.maybeInk} />
                      <Txt variant="footnote" color={color.maybeInk} style={face('semibold')}>
                        {records.filter((record) => record.exerciseId === logged.exerciseId).map((record) => RECORD_WORD[record.kind]).join(' · ')}
                      </Txt>
                    </View>
                  )}
                </View>
              </View>
            </Fragment>
          ))}
        </View>
      )}
      {/* The muscles it worked, as the workout's own page shows them (components/MuscleSplit.tsx). */}
      {split.length > 0 && (
        <View style={[styles.didCard, styles.splitCard]}>
          <Txt variant="label" color={color.labelSecondary} accessibilityRole="header" level={2}>
            Muscles worked
          </Txt>
          <MuscleBars split={split} limit={5} figures solid />
        </View>
      )}
      <View style={styles.noteCard}>
        <SessionNote session={session} />
      </View>
      {/* Photos from it, kept on this device (components/WorkoutPhotos.tsx). */}
      <WorkoutPhotos sessionId={session.id} name={session.name} />
      {/* GymGO Pro: GymPal's take on this workout, when asked (components/CoachNote.tsx). */}
      {!isWaiting(session.id) && <CoachNote sessionId={session.id} />}
      <View style={styles.finish}>
        {/* The other things to do from here, as a list; Done is the one button. */}
        <View style={styles.savedCard}>
          {[
            ...(best ? [{ id: 'record', icon: 'share' as IconName, title: sharingCard ? 'Making the picture…' : 'Share your record', go: () => void shareCard(), busy: sharingCard }] : []),
            // The workout as a video or picture, as a training app shares it (app/share-workout.tsx).
            { id: 'picture', icon: 'photo' as IconName, title: 'Share as a video or picture', go: () => router.push({ pathname: '/share-workout', params: { id: session.id } }), busy: false },
            { id: 'workout', icon: 'share' as IconName, title: 'Share this workout', go: () => void share(), busy: false },
            // Not from My workouts: keep it there, to do again (Pro); once kept, into a folder.
            ...(!session.workoutId && account.token
              ? [
                  {
                    id: 'keep',
                    icon: (kept.state === 'saved' ? 'check' : 'save') as IconName,
                    title: kept.state === 'saved' ? 'Saved to My workouts' : kept.state === 'saving' ? 'Saving…' : billing.isPro ? 'Save to my workouts' : 'Save to my workouts · Pro',
                    line: kept.state === 'saved' ? 'Add it to a folder' : undefined,
                    go: () => (kept.state === 'saved' && kept.id ? router.push({ pathname: '/workout-folder', params: { id: kept.id } }) : void keep()),
                    busy: kept.state === 'saving',
                  },
                ]
              : []),
            // Done differently from the saved workout it started from: change that to match (lib/routineUpdate.ts).
            ...(routine
              ? [
                  {
                    id: 'routine',
                    icon: (routine.state === 'done' ? 'check' : 'refresh') as IconName,
                    title: routine.state === 'done' ? `${libraryTitle(routine.saved.name, routine.saved.plan.gymName)} updated` : routine.state === 'saving' ? 'Updating…' : `Update ${libraryTitle(routine.saved.name, routine.saved.plan.gymName)} to match`,
                    line: routine.state === 'done' ? undefined : routine.line,
                    go: () => void updateRoutine(),
                    busy: routine.state !== 'idle',
                  },
                ]
              : []),
            // Shared with friends, unless kept to yourself (the workout's page has the same switch).
            ...(visibility
              ? [
                  {
                    id: 'hide',
                    icon: (visibility.hidden ? 'eye' : 'eyeOff') as IconName,
                    title: visibility.state === 'saving' ? (visibility.hidden ? 'Showing it…' : 'Hiding it…') : visibility.hidden ? 'Show to friends' : 'Hide from friends',
                    line: visibility.state === 'saving' ? undefined : visibility.hidden ? 'Only you can see this workout' : 'Your friends see it in their feed',
                    go: () => void toggleHidden(),
                    busy: visibility.state === 'saving',
                  },
                ]
              : []),
            // Logged late, or on the wrong day: its day, start and sets can change (app/session-edit.tsx).
            { id: 'edit', icon: 'note' as IconName, title: 'Edit workout', go: () => router.push({ pathname: '/session-edit', params: { id: session.id } }), busy: false },
            { id: 'progress', icon: 'chart' as IconName, title: 'See your progress', go: onProgress, busy: false },
          ].map((row, index) => (
            <Pressable
              key={row.id}
              onPress={row.busy ? undefined : row.go}
              accessibilityRole="button"
              accessibilityState={{ busy: row.busy }}
              aria-busy={row.busy}
              style={({ pressed }) => [styles.savedRow, index > 0 && styles.savedLine, pressed && { backgroundColor: color.fill }]}
            >
              <Icon name={row.icon} size={20} color={color.brand} />
              <View style={styles.flex}>
                <Txt variant="body">{row.title}</Txt>
                {/* What would change, said before it changes. */}
                {'line' in row && row.line ? (
                  <Txt variant="footnote" color={color.labelSecondary}>
                    {row.line}
                  </Txt>
                ) : null}
              </View>
              {/* Nothing to tap while it's working or once it's done. */}
              {!row.busy && <Icon name="chevron" size={13} color={color.labelTertiary} />}
            </Pressable>
          ))}
        </View>
        <LiveLine>
          {shared && (
            <Txt variant="footnote" color={color.labelSecondary} style={styles.center}>
              {shared}
            </Txt>
          )}
        </LiveLine>
        <PrimaryButton label="Done" onPress={onClose} />
      </View>
    </PageScroll>
    {(records.length > 0 || weekNow?.justMet) && <Celebration style={celebration} />}
    </View>
  );
}

/** One change against last time: up in green with an arrow, down plainly; time just says how it went. */
function Delta({ label, value, better }: { label: string; value: string; better: boolean | null }) {
  const ink = better === true ? color.goodInk : color.label;
  return (
    <View style={styles.delta}>
      <View style={styles.deltaValue}>
        {better !== null && value !== 'same' && (
          <View style={better ? styles.up : styles.down}>
            <Icon name="chevron" size={11} color={ink} />
          </View>
        )}
        <Txt variant="headline" color={ink} numberOfLines={1}>
          {value}
        </Txt>
      </View>
      <Txt variant="caption" color={color.labelSecondary}>
        {label}
      </Txt>
    </View>
  );
}

/** Your week after this workout: the goal met (with the streak it continues), or how many more to go. */
function WeekLine({ week }: { week: WeekAfter }) {
  const met = week.done >= week.goal;
  const title = week.justMet ? 'Weekly goal met' : met ? `${week.done} workouts this week` : `${week.done} of ${week.goal} this week`;
  const detail = met
    ? week.streak > 1
      ? `${week.streak} weeks in a row at ${week.goal} a week`
      : week.justMet
        ? `${week.goal} workout${week.goal === 1 ? '' : 's'} this week, as you aimed`
        : `Past your goal of ${week.goal}`
    : `${week.goal - week.done} more to reach your goal`;
  return (
    <View style={[styles.record, met && styles.weekMet]} accessible accessibilityLabel={`${title}. ${detail}.`}>
      <Icon name={met ? 'flame' : 'target'} size={18} color={met ? color.good : color.brand} />
      <View style={styles.flex}>
        <Txt variant="headline">{title}</Txt>
        <Txt variant="footnote" color={color.labelSecondary}>
          {detail}
        </Txt>
      </View>
      {/* A dot a workout, up to the goal: the ones done filled. */}
      {!met && week.goal <= 7 && (
        <View style={styles.weekDots}>
          {Array.from({ length: week.goal }, (_, index) => (
            <View key={index} style={[styles.weekDot, index < week.done && styles.weekDotOn]} />
          ))}
        </View>
      )}
    </View>
  );
}

/** One of the summary's figures. Read out whole and final (`spoken`), not as it counts up. */
function SummaryStat({ label, spoken, children, line = false }: { label: string; spoken: string; children: ReactNode; /** A hairline before it: not the first. */ line?: boolean }) {
  return (
    <View style={[styles.summaryStat, line && styles.summaryStatLine]} accessible accessibilityLabel={spoken}>
      {children}
      <Txt variant="caption" color={color.labelSecondary} numberOfLines={1}>
        {label}
      </Txt>
    </View>
  );
}

/** How far through the workout's sets you are, filling as you tick them. */
function SetsBar({ done, planned }: { done: number; planned: number }) {
  const share = planned > 0 ? Math.min(1, done / planned) : 0;
  const shown = useSharedValue(share);
  useEffect(() => {
    // Quick: it moves on every set you tick, and what's done most should move least.
    shown.value = withTiming(share, { duration: 240, easing: EASE_OUT, reduceMotion: ReduceMotion.System });
  }, [share, shown]);
  const fill = useFillBar(shown);
  return (
    <View
      style={styles.barTrack}
      onLayout={fill.onLayout}
      accessibilityRole="progressbar"
      accessibilityLabel={`${done} of ${planned} ${planned === 1 ? 'set' : 'sets'} done`}
      accessibilityValue={{ min: 0, max: planned, now: done }}
    >
      <Animated.View style={[styles.barFill, fill.style]} />
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  page: { flex: 1, backgroundColor: color.groupedBackground },
  content: { padding: space[4], gap: space[3], width: '100%', maxWidth: 640, alignSelf: 'center' },
  intro: { gap: 2, marginBottom: space[1] },
  planNote: { marginTop: space[2] },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  titleText: { flexShrink: 1 },
  renameButton: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  titleInput: { color: color.label, paddingVertical: 2, paddingHorizontal: space[2], marginHorizontal: -space[2], borderRadius: radius.md, backgroundColor: color.fill },
  // The gym you're at, as a small chip under the title.
  gymTag: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 5, maxWidth: '100%', flexShrink: 1, marginTop: space[2], marginBottom: space[1], paddingHorizontal: space[3], minHeight: 32, borderRadius: radius.pill, backgroundColor: color.brandTint },
  gymTagEmpty: { backgroundColor: color.fill },
  gymTagText: { flexShrink: 1 },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space[2] },
  restNow: { flexShrink: 0 },
  center: { textAlign: 'center' },
  flex: { flex: 1 },
  noWorkout: { flexGrow: 1, justifyContent: 'center', paddingVertical: space[8], gap: space[5] },
  offline: { alignSelf: 'stretch', gap: space[2] },
  noWorkoutHead: { alignItems: 'center', gap: space[3], paddingHorizontal: space[2] },
  savedList: { gap: space[2] },
  savedHeader: { paddingHorizontal: space[4], letterSpacing: 0.3 },
  savedCard: { backgroundColor: color.plate, borderRadius: radius.xl, borderCurve: 'continuous', overflow: 'hidden', ...shadow.plate },
  savedRow: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[4], paddingVertical: space[3] },
  savedLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.separator },
  playDot: { width: 32, height: 32, borderRadius: 16, backgroundColor: color.brandFill, alignItems: 'center', justifyContent: 'center' },
  seeAll: { alignSelf: 'flex-end', paddingHorizontal: space[4] },
  unitRow: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  unitSwitch: { width: 140 },
  card: { backgroundColor: color.plate, borderRadius: radius.xl, borderCurve: 'continuous', padding: space[4], gap: space[2], ...shadow.plate },
  keptHere: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space[1], paddingHorizontal: space[4] },
  heroSlot: { height: 72, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  // Inside the card's edge, clear of its rounded corners, with rounded ends.
  groupRail: { position: 'absolute', left: 6, top: radius.xl, bottom: radius.xl, width: 3, borderRadius: 2, backgroundColor: color.brand },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: space[3], marginBottom: space[1] },
  moreButton: { alignSelf: 'flex-start', width: 44, height: 44, marginRight: -space[2] - 4, marginTop: -space[1] - 4, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  meta: { marginTop: 2 },
  tools: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] },
  barTrack: { height: 6, borderRadius: 3, backgroundColor: color.fill, overflow: 'hidden', marginTop: space[2] },
  barFill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: 3, backgroundColor: color.brandFill },
  platesButton: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32, paddingHorizontal: space[2] + 2, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: color.brandTint },
  guides: { gap: space[1] },
  itemNote: { flexDirection: 'row', alignItems: 'flex-start', gap: space[2], paddingVertical: space[2], paddingHorizontal: space[3], borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: color.brandTint },
  target: { flexDirection: 'row', alignItems: 'flex-start', gap: space[1], padding: space[2], borderRadius: radius.sm, backgroundColor: color.goodTint },
  proHint: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingVertical: 2 },
  setHead: { flexDirection: 'row', alignItems: 'center', gap: space[2], marginTop: space[1] },
  setCol: { width: 36 },
  // Never narrower than the boxes' old fixed 64 points: the spacer beside them gives way first.
  inputCol: { flex: 1, minWidth: 64, maxWidth: 112, textAlign: 'center' },
  times: { width: 10, textAlign: 'center' },
  tickCol: { width: 30 },
  // The most-tapped control in the app, mid-set: a 44-point target (Apple's default) round the 30-point ring,
  // reaching into the space around it so the row doesn't change (hitSlop doesn't reach a browser).
  tickHit: { width: 44, height: 44, margin: -7, alignItems: 'center', justifyContent: 'center' },
  // A hold's stopwatch button, beside its time.
  watchCol: { width: 32 },
  watchButton: { height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: color.brandTint },
  watchOn: { backgroundColor: color.brand },
  watching: { justifyContent: 'center', alignItems: 'center', borderWidth: 1.5, borderColor: color.brand, overflow: 'hidden' },
  watchText: { fontVariant: ['tabular-nums'] },
  watchBar: { position: 'absolute', left: 0, bottom: 0, height: 3 },
  // Last time's set, right up against the tick: read across, it says "beat this".
  previous: { textAlign: 'right', fontVariant: ['tabular-nums'] },
  // The same box in every row, filled or not, and the heading's: the boxes beside it line up down the card.
  previousCol: { flex: 1, minWidth: 0, paddingRight: space[1] },
  previousCell: { alignSelf: 'stretch', justifyContent: 'center' },
  setNumber: { width: 36, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 3 },
  setTag: { minWidth: 22, height: 24, alignItems: 'center', justifyContent: 'center', borderRadius: 6 },
  setTagKind: { backgroundColor: color.fill },
  // With RPE's column: the row's gaps and fields close up to fit a 320-point phone.
  tight: { gap: 6 },
  narrow: { minWidth: 56 },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: space[2], paddingVertical: 3, paddingHorizontal: space[2], marginHorizontal: -space[2], borderRadius: radius.md, borderCurve: 'continuous' },
  setDone: { backgroundColor: alpha(color.good, 0.08) },
  // A set that beats your best: gold, like the records on the summary.
  setBest: { backgroundColor: alpha(color.maybe, 0.14) },
  noteCard: { alignSelf: 'stretch', width: '100%', maxWidth: 480, marginHorizontal: 'auto' },
  again: {
    alignSelf: 'stretch',
    gap: space[1],
    padding: space[4],
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    backgroundColor: color.plate,
    ...shadow.plate,
  },
  againStrip: { flexDirection: 'row', flexWrap: 'wrap', gap: space[1] + 2, marginVertical: space[2] },
  compareCard: { paddingBottom: space[4] },
  deltas: { flexDirection: 'row', marginTop: space[2] },
  delta: { flex: 1, minWidth: 0, gap: 2 },
  deltaValue: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  up: { transform: [{ rotate: '-90deg' }] },
  down: { transform: [{ rotate: '90deg' }] },
  didCard: {
    alignSelf: 'stretch',
    width: '100%',
    maxWidth: 480,
    marginHorizontal: 'auto',
    paddingHorizontal: space[4],
    paddingTop: space[4],
    paddingBottom: space[2],
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    backgroundColor: color.plate,
    ...shadow.plate,
  },
  did: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[2] },
  splitCard: { gap: space[2], paddingBottom: space[4] },
  didLine: { height: StyleSheet.hairlineWidth, marginLeft: 36 + space[3], backgroundColor: color.separator },
  didRecord: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  input: {
    flex: 1,
    // On a narrow phone they shared the room equally with the spacer and cut a weight like 102.5 short.
    minWidth: 64,
    maxWidth: 112,
    height: 42,
    borderRadius: radius.sm,
    backgroundColor: color.fill,
    textAlign: 'center',
    fontSize: 17,
    color: color.label,
    ...face('semibold'),
  },
  // A done set's numbers sit plainly in its row (the row's tint and the tick already say it's done), still editable.
  inputDone: { backgroundColor: 'transparent', color: color.label },
  tick: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  tickTodo: { borderWidth: 2, borderColor: color.labelTertiary },
  tickDone: { backgroundColor: color.good },
  setButtons: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space[3], marginTop: space[1] },
  restPicker: { gap: space[2] },
  restChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  // Add set, Warm-ups, Note, Remove set: a line of words, each 44 points tall to tap, reaching into the space around it.
  smallButton: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, marginVertical: -9, paddingVertical: space[1] },
  finish: { gap: space[2], marginTop: space[3] },
  recordCard: { marginTop: space[2] },
  restWrap: { position: 'absolute', left: space[4], right: space[4], alignItems: 'center' },
  rest: { width: '100%', maxWidth: 520, borderRadius: radius.xl, overflow: 'hidden' },
  restRow: { flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: space[4], paddingVertical: space[3] },
  restRowCompact: { gap: 6, paddingHorizontal: space[3] },
  restClock: { fontVariant: ['tabular-nums'] },
  restNext: { marginTop: -space[2], paddingHorizontal: space[4], paddingBottom: space[3] },
  restNextCompact: { paddingHorizontal: space[3] },
  restButtonCompact: { paddingHorizontal: 10 },
  restButton: { paddingHorizontal: space[3], paddingVertical: space[2], borderRadius: radius.pill, backgroundColor: color.brandTint },
  restButtonStrong: { backgroundColor: color.brandFill },
  summary: { alignItems: 'stretch', paddingTop: space[8] },
  // The three figures in one card, parted by hairlines (as Progress has them).
  summaryStats: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    width: '100%',
    maxWidth: 480,
    marginHorizontal: 'auto',
    marginVertical: space[2],
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    backgroundColor: color.plate,
    ...shadow.plate,
  },
  summaryStat: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: space[3] },
  summaryStatLine: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: color.separator },
  record: { flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[4], borderRadius: radius.lg, backgroundColor: color.plate, ...shadow.plate },
  weekMet: { backgroundColor: color.goodTint },
  weekDots: { flexDirection: 'row', gap: 4 },
  weekDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: color.fill },
  weekDotOn: { backgroundColor: color.brandFill },
}));

