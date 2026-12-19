/**
 * The workout generator: tap muscles on the body, pick a goal and a length,
 * and get a session built from the machines this gym actually has.
 *
 * "Actually has" means the gym's own published kit plus members' reports.
 * When that's too little to go on (most gyms publish nothing), it offers a
 * "typical gym" plan instead and says plainly that the kit isn't confirmed
 * here. `id` is a gym's id, or "any" for no particular gym.
 *
 * Or make your own: "Make your own" opens the editor empty, and "Change"
 * on a built plan opens it with that plan, to add, take out and set
 * exercises yourself (app/workout-edit.tsx).
 */

import { groupOf, linkWithNext, unlink } from '@/lib/supersets';
import { joinableNext } from '@/components/GroupControls';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Share, StyleSheet, View, useWindowDimensions, type ScrollViewInstance } from 'react-native';
import Animated, { FadeInDown, ReduceMotion, useReducedMotion } from 'react-native-reanimated';
import { ARRIVE_CURVE, Pressable } from '@/components/motion';
import { useBodyGender, setBodyGender } from '@/lib/bodyGender';
import { BodyPicker } from '@/components/BodyPicker';
import { Icon, type IconName } from '@/components/Icon';
import { useGlassRedraw } from '@/components/Redrawn';
import { Chip, PrimaryButton, Segmented, Txt } from '@/components/ui';
import { ExerciseCard } from '@/components/ExerciseCard';
import { AskGymPal } from '@/components/AskGymPal';
import { PlanSummary } from '@/components/PlanSummary';
import { BuildingBar } from '@/components/BuildingBar';
import { startSession, useActiveSessionGlance } from '@/lib/activeSession';
import { ApiError, api } from '@/lib/api';
import { needsSignIn } from '@/lib/apiErrors';
import { LIMITED } from '@/lib/limited';
import { useApp } from '@/lib/app-state';
import { haptic } from '@/lib/haptics';
import { color, face, radius, shadow, space, themed } from '@/lib/theme';
import { planSignature } from '@/lib/savedWorkouts';
import { handPlan } from '@/lib/planDraft';
import { unitFor } from '@/lib/training';
import {
  GOALS,
  KIT_LABEL,
  PRESETS,
  TYPICAL_KIT,
  generateWorkout,
  knownKit,
  muscleLabel,
  swapFor,
  swapInWorkout,
  workoutText,
  type Goal,
  type Kit,
  type KitTally,
  type Length,
  type Muscle,
  type Workout,
} from '@/lib/workout';
import { usePageTitle } from '@/lib/pageTitle';
import { agoLabel, daysAgo, freshMuscles, lastTrained } from '@/lib/exerciseLibrary';
import { useTrainingLog } from '@/lib/useTraining';
import { PageScroll } from '@/components/PageScroll';
import { ScreenOptions } from '@/components/ScreenOptions';
import { TAP } from '@/lib/pointer';

type KitMode = 'gym' | 'typical';

/** Short, so three fit side by side on a phone. */
const GOAL_LABEL: Record<Goal, string> = { strength: 'Strength', muscle: 'Muscle', endurance: 'Endurance' };

/** The big muscle groups "Fresh muscles" picks from (not forearms or obliques on their own). */
const MAIN_MUSCLES: Muscle[] = ['chest', 'upper-back', 'deltoids', 'quadriceps', 'hamstring', 'gluteal', 'biceps', 'triceps', 'abs', 'calves'];

/** The plan, once the bar has filled: rising into place as it fades in. */
const PLAN_IN = FadeInDown.duration(280).easing(ARRIVE_CURVE).reduceMotion(ReduceMotion.System);

export default function WorkoutScreen() {
  useGlassRedraw();
  usePageTitle('Build a workout');
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, account, billing, openPro, prefs } = useApp();
  const active = useActiveSessionGlance();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const record = id && id !== 'any' ? (data.records.find((item) => item.location.id === id) ?? null) : null;
  const token = account.state === 'signed_in' ? account.token : null;

  const [tallies, setTallies] = useState<KitTally[]>([]);
  // Whether members' reports were read: until they are, none reported isn't known (the limited version has none to
  // read; a guest on the website is refused them).
  const [reports, setReports] = useState<Reports>('waiting');
  useEffect(() => {
    if (!record || record.location.isDemoData) return;
    api
      .equipment(record.location.id, token)
      .then((result) => {
        setTallies(result.items);
        setReports('read');
      })
      .catch((error: unknown) => setReports(!token && needsSignIn(error) ? 'sign-in' : 'unread'));
  }, [record, token]);

  const kit = useMemo(() => knownKit(record, tallies), [record, tallies]);
  const [mode, setMode] = useState<KitMode | null>(null);
  // With too little confirmed kit to build a real session, start on typical.
  const effectiveMode: KitMode = record ? (mode ?? (kit.has.length >= 3 ? 'gym' : 'typical')) : 'typical';
  const available: Kit[] =
    effectiveMode === 'gym' ? kit.has : [...new Set<Kit>([...TYPICAL_KIT.filter((item) => !kit.lacks.includes(item)), ...kit.has])];

  const [muscles, setMuscles] = useState<Muscle[]>([]);
  // Kept on the device, and the same on the recovery map and an exercise's page.
  const gender = useBodyGender();
  const setGender = setBodyGender;
  // Where you said you train for on the welcome tour, else building muscle.
  const [goal, setGoal] = useState<Goal>(() => prefs.goal ?? 'muscle');
  const [length, setLength] = useState<Length>(6);
  const [seed, setSeed] = useState(1);
  const [built, setBuilt] = useState(false);
  // Once a plan is built, the page brings it into view: it's drawn under the options, below the fold.
  const page = useRef<ScrollViewInstance | null>(null);
  const showPlan = useRef(false);
  const reduceMotion = useReducedMotion();
  // Between the tap and the plan: the bar filling (components/BuildingBar.tsx).
  const [building, setBuilding] = useState(false);

  const generated = useMemo(
    () => generateWorkout({ muscles, available, confirmed: kit.has, goal, length, seed }),
    // `available` is derived from these.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [muscles, goal, length, seed, effectiveMode, kit],
  );
  // Exercises swapped one at a time, kept for this plan only: a new plan (or Shuffle) starts afresh.
  const [swapped, setSwapped] = useState<{ base: Workout; workout: Workout } | null>(null);
  const workout = swapped && swapped.base === generated ? swapped.workout : generated;
  const swapItems = workout.items.map((item) => ({ exerciseId: item.exercise.id, muscle: item.muscle }));
  const swap = (index: number) => {
    haptic.select();
    setSwapped({ base: generated, workout: swapInWorkout(workout, index, { available, confirmed: kit.has, goal }) });
  };
  // Supersets and circuits (lib/supersets.ts), kept with this plan like a swap.
  const regroup = (items: Workout['items']) => setSwapped({ base: generated, workout: { ...workout, items } });

  // When you last trained each muscle, from your log, and the big ones you
  // haven't for two days or more: a one-tap pick.
  const log = useTrainingLog(account.token);
  const last = useMemo(() => lastTrained(log.sessions), [log.sessions]);
  const fresh = useMemo(() => (last.size > 0 ? freshMuscles(MAIN_MUSCLES, last).slice(0, 5) : []), [last]);
  const sinceLabel = (muscle: Muscle) => {
    const at = last.get(muscle);
    return `${muscleLabel(muscle)} (${at ? agoLabel(daysAgo(at)).toLowerCase() : 'not logged'})`;
  };

  const toggle = (muscle: Muscle) =>
    setMuscles((current) => (current.includes(muscle) ? current.filter((item) => item !== muscle) : [...current, muscle]));
  const gymName = record?.location.name ?? null;

  // Saving to the account's library is Pro. A new plan can be saved again,
  // but one already in the library shows as saved rather than saving a copy.
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | string>('idle');
  // The workout just kept, so it can go straight into a folder (app/workout-folder.tsx).
  const [keptId, setKeptId] = useState<string | null>(null);
  useEffect(() => {
    setSaveState('idle');
    setKeptId(null);
  }, [workout]);
  const [library, setLibrary] = useState<Set<string>>(() => new Set());
  const libraryToken = billing.isPro ? account.token : null;
  useEffect(() => {
    if (!libraryToken) return;
    api
      .workouts(libraryToken)
      .then((result) => setLibrary(new Set(result.workouts.map((item) => planSignature(item.gymId, item.plan.items)))))
      .catch(() => undefined);
  }, [libraryToken]);
  const signature = planSignature(
    record?.location.id ?? null,
    workout.items.map((item) => ({ exerciseId: item.exercise.id, sets: item.sets, reps: item.reps, restSeconds: item.restSeconds, group: item.group })),
  );
  const isSaved = saveState === 'saved' || library.has(signature);
  const saveWorkout = async () => {
    // Signed in but the server away still tries, and says it couldn't reach it, rather than offering Pro to a Pro member.
    if (!billing.isPro || !account.token) {
      openPro('workouts');
      return;
    }
    setSaveState('saving');
    const name = [muscles.map(muscleLabel).slice(0, 3).join(', '), gymName].filter(Boolean).join(' · ').slice(0, 80) || 'Workout';
    try {
      const { workout: kept } = await api.saveWorkout(account.token, {
        name,
        gymId: record?.location.id ?? null,
        plan: {
          muscles,
          goal,
          gymName,
          items: workout.items.map((item) => ({
            exerciseId: item.exercise.id,
            sets: item.sets,
            reps: item.reps,
            restSeconds: item.restSeconds,
            uses: item.uses,
            confirmed: item.confirmed,
            ...(item.group ? { group: item.group } : {}),
          })),
          uncovered: workout.uncovered,
        },
      });
      haptic.success();
      setKeptId(kept.id);
      setLibrary((current) => new Set(current).add(signature));
      setSaveState('saved');
    } catch (error) {
      if (error instanceof ApiError && error.code === 'pro_required') {
        setSaveState('idle');
        openPro('workouts');
      } else {
        setSaveState(error instanceof ApiError ? error.message : 'Couldn’t connect to GymGO to save it.');
      }
    }
  };

  return (
    <>
      <ScreenOptions options={{ title: 'Workout' }} />
      <PageScroll ref={page} style={styles.page} contentContainerStyle={styles.content}>
        <View style={styles.intro}>
          <Txt variant="largeTitle" accessibilityRole="header" level={2}>
            Build a workout
          </Txt>
          <Txt variant="subhead" color={color.labelSecondary}>
            {`${gymName ? `For ${gymName}. ` : ''}${TAP} the muscles you want to train.`}
          </Txt>
        </View>
        <Pressable
          onPress={() => {
            haptic.select();
            handPlan({ name: '', gymId: record?.location.id ?? null, gymName, items: [] });
            router.push('/workout-edit');
          }}
          accessibilityRole="button"
          accessibilityLabel="Make your own workout. Choose exercises, sets, reps and rest"
          style={({ pressed }) => [styles.ownLink, pressed && { opacity: 0.75 }]}
        >
          <Icon name="list" size={18} color={color.brand} />
          <View style={styles.flex}>
            <Txt variant="headline" color={color.brand}>
              Make your own
            </Txt>
            <Txt variant="footnote" color={color.labelSecondary}>
              Pick each exercise, its sets, reps and rest
            </Txt>
          </View>
          <Icon name="chevron" size={13} color={color.labelTertiary} />
        </Pressable>

        {/* The body --------------------------------------------------------- */}
        <View style={styles.card}>
          <View style={styles.bodyTop}>
            <Txt variant="headline" style={styles.flex}>
              {muscles.length ? `${muscles.length} picked` : 'Pick muscles'}
            </Txt>
            <View style={styles.genderSwitch}>
              <Segmented
                options={[
                  { value: 'male', label: 'Male' },
                  { value: 'female', label: 'Female' },
                ]}
                value={gender}
                onChange={setGender}
              />
            </View>
          </View>
          <BodyPicker selected={muscles} onToggle={toggle} gender={gender} maxWidth={width} />
          <View style={styles.chips}>
            {PRESETS.map((preset) => (
              <Chip
                key={preset.label}
                label={preset.label}
                selected={preset.muscles.every((muscle) => muscles.includes(muscle)) && preset.muscles.length === muscles.length}
                onPress={() => setMuscles(preset.muscles)}
              />
            ))}
            {fresh.length > 0 && (
              <Chip
                label="Fresh muscles"
                selected={fresh.length === muscles.length && fresh.every((muscle) => muscles.includes(muscle))}
                onPress={() => setMuscles(fresh)}
                accessibilityLabel={`Fresh muscles: ${fresh.map(muscleLabel).join(', ')}, which you haven’t trained for two days or more`}
              />
            )}
            {muscles.length > 0 && <Chip label="Clear" selected={false} onPress={() => setMuscles([])} action />}
          </View>
          {muscles.length > 0 && (
            <Txt variant="footnote" color={color.labelSecondary}>
              {last.size > 0 ? `Last trained: ${muscles.map(sinceLabel).join(' · ')}` : muscles.map(muscleLabel).join(' · ')}
            </Txt>
          )}
        </View>

        {/* Options ------------------------------------------------------------ */}
        <View style={styles.card}>
          <Txt variant="label" color={color.labelSecondary} style={styles.caps}>
            Goal
          </Txt>
          <Segmented options={GOALS.map((item) => ({ value: item.id, label: GOAL_LABEL[item.id] }))} value={goal} onChange={setGoal} />
          <Txt variant="label" color={color.labelSecondary} style={styles.caps}>
            Length
          </Txt>
          <Segmented
            options={[
              // The number of exercises too, where there's room ("Standard · 6" doesn't fit a 320-point phone).
              { value: 4 as Length, label: width < 360 ? 'Quick' : 'Quick · 4' },
              { value: 6 as Length, label: width < 360 ? 'Standard' : 'Standard · 6' },
              { value: 8 as Length, label: width < 360 ? 'Long' : 'Long · 8' },
            ]}
            value={length}
            onChange={setLength}
          />
          {record && (
            <>
              <Txt variant="label" color={color.labelSecondary} style={styles.caps}>
                Machines
              </Txt>
              <Segmented
                options={[
                  { value: 'gym' as KitMode, label: `This gym’s (${kit.has.length})` },
                  { value: 'typical' as KitMode, label: 'Typical gym' },
                ]}
                value={effectiveMode}
                onChange={setMode}
              />
            </>
          )}
          <KitNote mode={effectiveMode} has={kit.has} gymName={gymName} reports={reports} />
        </View>

        {building ? (
          <BuildingBar
            onDone={() => {
              haptic.success();
              setBuilding(false);
              setBuilt(true);
              showPlan.current = true;
            }}
          />
        ) : !built ? (
          <PrimaryButton
            label={muscles.length ? 'Build my workout' : 'Pick at least one muscle'}
            icon={muscles.length ? 'workout' : undefined}
            disabled={muscles.length === 0}
            onPress={() => {
              haptic.select();
              setBuilding(true);
            }}
          />
        ) : (
          <Animated.View
            style={styles.result}
            entering={PLAN_IN}
            onLayout={(event) => {
              if (!showPlan.current) return;
              showPlan.current = false;
              // A little short of its top, so a header over the page can't cover it.
              page.current?.scrollTo({ y: Math.max(0, event.nativeEvent.layout.y - 96), animated: !reduceMotion });
            }}
          >
            {/* Nothing to sum up when nothing matched: "0 exercises · ~0 min" said nothing. */}
            {workout.items.length > 0 && (
              <PlanSummary
                eyebrow="Your workout"
                title={muscles.length ? `${muscles.slice(0, 3).map(muscleLabel).join(', ')}${muscles.length > 3 ? ` +${muscles.length - 3}` : ''}` : 'No muscles picked'}
                detail={[GOALS.find((item) => item.id === goal)?.label, gymName ?? (effectiveMode === 'typical' ? 'Typical gym' : null)].filter(Boolean).join(' · ')}
                items={workout.items.map((item) => ({ exerciseId: item.exercise.id, sets: item.sets, restSeconds: item.restSeconds, cardio: item.exercise.cardio }))}
              />
            )}
            {/* Starting is what you came for, so it's the one big button; the
                rest sit in a row under it that fits a phone's width. */}
            {workout.items.length > 0 && (
              <PrimaryButton
                label={active ? 'Back to your workout' : 'Start workout'}
                icon="play"
                onPress={() => {
                  haptic.success();
                  // One at a time: a workout already going is picked up again, not replaced.
                  if (!active) {
                    startSession({
                      name: [muscles.map(muscleLabel).slice(0, 3).join(', '), gymName].filter(Boolean).join(' · ').slice(0, 80) || 'Workout',
                      workoutId: null,
                      gymId: record?.location.id ?? null,
                      gymName,
                      unit: unitFor(prefs.country),
                      items: workout.items.map((item) => ({ exerciseId: item.exercise.id, sets: item.sets, reps: item.reps, restSeconds: item.restSeconds, group: item.group })),
                    });
                  }
                  router.push('/train');
                }}
              />
            )}
            <View style={styles.actions}>
              <ActionPill
                label="Shuffle"
                icon="shuffle"
                onPress={() => {
                  haptic.select();
                  setSeed((value) => value + 1);
                }}
              />
              {workout.items.length > 0 && (
                <ActionPill
                  label={isSaved ? 'Saved' : saveState === 'saving' ? 'Saving…' : `Save${billing.isPro ? '' : ' · Pro'}`}
                  icon={isSaved ? 'saved' : 'save'}
                  disabled={saveState === 'saving' || isSaved}
                  onPress={() => void saveWorkout()}
                />
              )}
              {keptId && isSaved && (
                <ActionPill label="Add to folder" icon="folder" onPress={() => router.push({ pathname: '/workout-folder', params: { id: keptId } })} />
              )}
              {workout.items.length > 0 && (
                <ActionPill
                  label="Change"
                  icon="settings"
                  onPress={() => {
                    haptic.select();
                    handPlan({
                      name: [muscles.map(muscleLabel).slice(0, 3).join(', '), gymName].filter(Boolean).join(' · ').slice(0, 80),
                      gymId: record?.location.id ?? null,
                      gymName,
                      items: workout.items.map((item) => ({ exerciseId: item.exercise.id, sets: item.sets, reps: item.reps, restSeconds: item.restSeconds, ...(item.group ? { group: item.group } : {}) })),
                    });
                    router.push('/workout-edit');
                  }}
                />
              )}
              {workout.items.length > 0 && (
                <ActionPill
                  label="Share"
                  icon="share"
                  onPress={() => void Share.share({ message: workoutText(workout, gymName) }).catch(() => undefined)}
                />
              )}
            </View>

            {workout.items.length > 0 && (
              <AskGymPal
                title="Ask GymPal about this plan"
                detail="How to do it, what it trains, what to change"
                request={{
                  question: 'Can you talk me through this workout?',
                  about: 'this workout',
                  // The plan as it would be shared, without the gym: GymPal needs the exercises, not the place.
                  context: `Their workout plan, goal: ${GOALS.find((item) => item.id === goal)?.label ?? goal}.\n${workoutText(workout, null)}`,
                }}
              />
            )}

            {isSaved && workout.items.length > 0 && (
              <Pressable onPress={() => router.push('/workouts')} accessibilityRole="link" style={styles.savedLink}>
                <Txt variant="subhead" color={color.brand} style={face('semibold')}>
                  {saveState === 'saved' ? 'Saved to My workouts ›' : 'Already in My workouts ›'}
                </Txt>
              </Pressable>
            )}
            {muscles.length === 0 && (
              <Txt variant="subhead" color={color.labelSecondary}>
                Pick at least one muscle on the body above.
              </Txt>
            )}
            {workout.uncovered.length > 0 && (
              <View style={styles.warn}>
                <Txt variant="footnote" color={color.maybeInk}>
                  Nothing here trains {workout.uncovered.map(muscleLabel).join(', ').toLowerCase()} with{' '}
                  {effectiveMode === 'gym' ? 'this gym’s confirmed machines' : 'typical gym kit'}.
                  {effectiveMode === 'gym' ? ' Try “Typical gym”.' : ''}
                </Txt>
              </View>
            )}

            {workout.items.map((item, index) => (
              <ExerciseCard
                key={`${item.exercise.id}-${index}`}
                index={index}
                exercise={item.exercise}
                sets={item.sets}
                reps={item.reps}
                restSeconds={item.restSeconds}
                uses={item.uses}
                confirmed={item.confirmed}
                forGym={record !== null}
                swapTo={swapFor(swapItems, index, available)?.name ?? null}
                onSwap={() => swap(index)}
                group={groupOf(workout.items, index)}
                nextName={joinableNext(workout.items, index, (at) => workout.items[at]!.exercise.name)}
                onLink={() => regroup(linkWithNext(workout.items, index))}
                onUnlink={() => regroup(unlink(workout.items, index))}
              />
            ))}

            {saveState !== 'idle' && saveState !== 'saving' && saveState !== 'saved' && (
              <Txt variant="footnote" color={color.dangerInk} style={styles.center}>
                {saveState}
              </Txt>
            )}

            {record && (
              <Txt variant="footnote" color={color.labelSecondary} style={styles.center}>
                Seen what machines {gymName} has? Add them on its page for better plans.
              </Txt>
            )}
            {record && (
              <PrimaryButton
                label="Back to the gym"
                tone="quiet"
                onPress={() => (router.canGoBack() ? router.back() : router.push({ pathname: '/gym/[id]', params: { id: record.location.id } }))}
              />
            )}
          </Animated.View>
        )}
        <Txt variant="caption" color={color.labelSecondary} style={styles.center}>
          General training guidance, not medical advice. Warm up and choose weights you can lift with good form.
        </Txt>
      </PageScroll>
    </>
  );
}

function ActionPill({ label, icon, onPress, disabled = false }: { label: string; icon: IconName; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      aria-disabled={disabled}
      hitSlop={4}
      style={({ pressed }) => [styles.pill, pressed && { opacity: 0.7 }, disabled && { opacity: 0.6 }]}
    >
      <Icon name={icon} size={15} color={color.brandOnTint} />
      <Txt variant="subhead" color={color.brandOnTint} style={face('semibold')}>
        {label}
      </Txt>
    </Pressable>
  );
}

/** Members' reports of a gym's kit: being asked for, read, refused for want of a sign-in, or not read. */
type Reports = 'waiting' | 'read' | 'sign-in' | 'unread';

function KitNote({ mode, has, gymName, reports }: { mode: KitMode; has: Kit[]; gymName: string | null; reports: Reports }) {
  if (!gymName) {
    return (
      <Txt variant="footnote" color={color.labelSecondary}>
        Built for a typical gym with dumbbells, barbells, a bench, cables, a squat rack and common machines.
      </Txt>
    );
  }
  if (mode === 'gym') {
    return (
      <View style={styles.onlyHere}>
        <Icon name="good" size={15} color={color.goodInk} />
        <Txt variant="footnote" color={color.goodInk} style={styles.flex}>
          Uses only what {gymName} lists or members report: {has.map((kit) => KIT_LABEL[kit]).join(', ') || 'body weight'}.
        </Txt>
      </View>
    );
  }
  return (
    <View style={styles.warn}>
      <Txt variant="footnote" color={color.maybeInk}>
        {has.length
          ? `${gymName} has only ${has.length} machine${has.length === 1 ? '' : 's'} confirmed, so this plan assumes a typical gym.`
          : // "No members have reported it" only once their reports have been read: unknown is not none.
            `${gymName} hasn’t listed its equipment${
              reports === 'read'
                ? ' and no members have reported it yet'
                : LIMITED
                  ? ', and members’ reports come with the full version'
                  : reports === 'sign-in'
                    ? ', and members’ reports need an account'
                    : reports === 'unread'
                      ? ', and members’ reports didn’t load'
                      : ''
            }. This plan assumes a typical gym.`}{' '}
        Anything not confirmed is marked “?”. Check when you get there.
      </Txt>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  page: { flex: 1, backgroundColor: color.groupedBackground },
  content: { padding: space[4], gap: space[4], paddingBottom: space[8], width: '100%', maxWidth: 640, alignSelf: 'center' },
  intro: { gap: 2 },
  ownLink: { flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[4], borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: color.plate, ...shadow.plate },
  card: { backgroundColor: color.plate, borderRadius: radius.xl, borderCurve: 'continuous', padding: space[4], gap: space[3], ...shadow.plate },
  bodyTop: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  genderSwitch: { width: 150 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  caps: { marginBottom: -space[1] },
  warn: { padding: space[3], borderRadius: radius.md, backgroundColor: color.maybeTint },
  onlyHere: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  result: { gap: space[3] },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space[3], paddingVertical: space[2], borderRadius: radius.pill, backgroundColor: color.brandTint },
  savedLink: { alignSelf: 'center', paddingVertical: space[1] },
  smallButton: { paddingVertical: space[1] },
  exercise: {
    flexDirection: 'row',
    gap: space[3],
    padding: space[4],
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    backgroundColor: color.plate,
  },
  number: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: color.brandFill,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2], marginTop: space[2] },
  tag: { paddingHorizontal: space[2], paddingVertical: 2, borderRadius: radius.pill, backgroundColor: color.brandTint },
}));
