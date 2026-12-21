/** One saved workout, as it was when saved. */

import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, Share, StyleSheet, View } from 'react-native';
import { ExerciseCard } from '@/components/ExerciseCard';
import { PlanMuscles } from '@/components/MuscleSplit';
import { repsShown, weightSpan } from '@/lib/planEdit';
import { WorkoutHistory } from '@/components/WorkoutHistory';
import { PlanNote } from '@/components/PlanNote';
import { PlanSummary } from '@/components/PlanSummary';
import { useGlassRedraw } from '@/components/Redrawn';
import { PrimaryButton, Txt, LiveLine } from '@/components/ui';
import { LinesSkeleton, ListSkeleton } from '@/components/Skeleton';
import { useActiveSessionGlance } from '@/lib/activeSession';
import { api, failureText, type SavedWorkout } from '@/lib/api';
import { useApp } from '@/lib/app-state';
import { useOwnTraining } from '@/lib/ownTraining';
import { haptic } from '@/lib/haptics';
import { libraryTitle, startSavedWorkout, workoutFromSaved } from '@/lib/savedWorkouts';
import { packRoutine, routineLink } from '@/lib/routineLink';
import { shareWorkoutLink } from '@/lib/actions';
import { formatWeight, fromKg, unitFor, type WeightUnit } from '@/lib/training';
import { color, radius, space, themed } from '@/lib/theme';
import { GOALS, MUSCLES, muscleLabel, workoutText, type Goal, type Muscle } from '@/lib/workout';
import { usePageTitle } from '@/lib/pageTitle';
import { PageScroll } from '@/components/PageScroll';
import { ScreenOptions } from '@/components/ScreenOptions';
import { LIMITED } from '@/lib/limited';
import { useTapAgain, AGAIN } from '@/lib/tapAgain';

export default function SavedWorkoutScreen() {
  useGlassRedraw();
  usePageTitle('Workout');
  const { id } = useLocalSearchParams<{ id: string }>();
  const { account, prefs, billing, openPro } = useApp();
  // Your own exercises in it, named as they arrive.
  useOwnTraining();
  const active = useActiveSessionGlance();
  const router = useRouter();
  const [saved, setSaved] = useState<SavedWorkout | null | 'missing'>(null);
  const [confirmDelete, setConfirmDelete] = useTapAgain();
  const [problem, setProblem] = useState<string | null>(null);
  const [copying, setCopying] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  // Kept while the server is away too: loading then fails and says so,
  // where a missing token would ask a signed-in person to sign in.
  const token = account.token;

  // Loaded each time the page shows, so a change made from here (its folder, its plan) is there on return.
  useFocusEffect(
    useCallback(() => {
      if (!token) return;
      api
        .workouts(token)
        .then((result) => setSaved(result.workouts.find((item) => item.id === id) ?? 'missing'))
        .catch((error: unknown) => setProblem(failureText(error, 'Couldn’t connect to GymGO to load this workout.')));
    }, [token, id]),
  );

  if (saved === 'missing' || !token) {
    return (
      <View style={styles.missing}>
        <ScreenOptions options={{ title: 'Workout' }} />
        <Txt variant="title2" style={styles.center}>
          Not found
        </Txt>
        <Txt variant="subhead" color={color.labelSecondary} style={styles.center}>
          {token ? 'This workout isn’t in your account any more.' : LIMITED ? 'Saving workouts comes with the full version of GymGO.' : 'Sign in to see your saved workouts.'}
        </Txt>
        <PrimaryButton label="Back" tone="quiet" onPress={() => (router.canGoBack() ? router.back() : router.replace('/workouts'))} />
      </View>
    );
  }
  if (!saved) {
    return problem ? (
      <View style={styles.missing}>
        <Txt variant="subhead" color={color.dangerInk}>
          {problem}
        </Txt>
      </View>
    ) : (
      <View style={styles.loading}>
        <LinesSkeleton lines={1} label="Loading this workout" />
        <ListSkeleton rows={4} label="Loading this workout" />
      </View>
    );
  }

  const { workout, missing } = workoutFromSaved(saved.plan);
  const goal = GOALS.find((item) => item.id === saved.plan.goal)?.label;
  const remove = async () => {
    if (!confirmDelete) return setConfirmDelete(true);
    try {
      await api.deleteWorkout(token, saved.id);
      haptic.success();
      router.canGoBack() ? router.back() : router.replace('/workouts');
    } catch {
      setProblem('Couldn’t delete it. Try again.');
    }
  };

  // The exercises as text and a link that opens it in GymGO to do or keep (lib/routineLink.ts): no gym or name in the link.
  const share = async () => {
    const text = workoutText(workout, saved.plan.gymName);
    const packed = packRoutine({
      name: libraryTitle(saved.name, saved.plan.gymName),
      items: saved.plan.items,
      note: saved.plan.note ?? null,
      goal: GOALS.some((item) => item.id === saved.plan.goal) ? (saved.plan.goal as Goal) : null,
      muscles: saved.plan.muscles.filter((muscle): muscle is Muscle => MUSCLES.some((item) => item.id === muscle)),
    });
    setNotice(null);
    if (!packed) {
      // Only your own exercises: no one else's app has them, so the text alone.
      await Share.share({ message: text }).catch(() => undefined);
      return;
    }
    const outcome = await shareWorkoutLink(saved.name, text, routineLink(packed.code, Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : null));
    const ownLeft = packed.leftOut > 0 ? ` ${packed.leftOut === 1 ? 'Your own exercise isn’t' : `Your ${packed.leftOut} own exercises aren’t`} in it.` : '';
    if (outcome === 'copied') setNotice(`Link copied.${ownLeft}`);
    else if (outcome === 'shared' && ownLeft) setNotice(ownLeft.trim());
    else if (outcome === 'failed') setNotice('Couldn’t share it here.');
  };

  // A copy to change into a variation (Pro, as saving is): "Push (copy)", in the same folder, opened at once.
  const duplicate = async () => {
    if (!billing.isPro) return openPro('workouts');
    if (copying) return;
    setCopying(true);
    setProblem(null);
    try {
      const { version: _version, ...plan } = saved.plan;
      const name = `${saved.name.slice(0, 73)} (copy)`;
      const { workout: copy } = await api.saveWorkout(token, { name, gymId: saved.gymId, plan, folder: saved.folder ?? null });
      haptic.success();
      router.replace({ pathname: '/workouts/[id]', params: { id: copy.id } });
    } catch (error) {
      setProblem(failureText(error, 'Couldn’t make a copy. Try again.'));
    } finally {
      setCopying(false);
    }
  };

  return (
    <>
      <ScreenOptions options={{ title: '' }} />
      <PageScroll style={styles.page} contentContainerStyle={styles.content}>
        <PlanSummary
          eyebrow={`Saved ${new Date(saved.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}`}
          title={saved.name}
          level={1}
          detail={[
            goal,
            saved.plan.gymName && !saved.name.includes(saved.plan.gymName) ? saved.plan.gymName : null,
            ...saved.plan.muscles.slice(0, 4).map((muscle) => muscleLabel(muscle as Muscle)),
            // The rest counted, as the builder's summary does, rather than left out.
            saved.plan.muscles.length > 4 ? `+${saved.plan.muscles.length - 4}` : null,
          ]
            .filter(Boolean)
            .join(' · ')}
          items={workout.items.map((item) => ({ exerciseId: item.exercise.id, sets: item.sets, restSeconds: item.restSeconds, cardio: item.exercise.cardio }))}
        />
        {saved.plan.note ? <PlanNote note={saved.plan.note} /> : null}
        <PlanMuscles items={workout.items.map((item) => ({ exerciseId: item.exercise.id, sets: item.sets }))} />
        {workout.items.map((item, index) => (
          <ExerciseCard
            key={`${item.exercise.id}-${index}`}
            index={index}
            exercise={item.exercise}
            sets={item.sets}
            reps={repsShown(item)}
            perSet={perSetRows(item, unitFor(prefs.country))}
            restSeconds={item.restSeconds}
            uses={item.uses}
            confirmed={item.confirmed}
            forGym={saved.gymId !== null}
            note={item.note}
            weight={weightLine(item, unitFor(prefs.country))}
          />
        ))}
        {missing > 0 && (
          <Txt variant="footnote" color={color.maybeInk}>
            {missing} exercise{missing === 1 ? ' is' : 's are'} no longer in GymGO, so {missing === 1 ? 'it’s' : 'they’re'} left out.
          </Txt>
        )}
        {saved.gymId !== null && (
          <Txt variant="footnote" color={color.labelSecondary}>
            A tick means the gym was known to have this kit when you saved it. An orange mark means it wasn’t confirmed.
          </Txt>
        )}
        <View style={styles.buttons}>
          <PrimaryButton
            label={active ? 'Back to your workout' : 'Start workout'}
            icon="play"
            onPress={() => {
              haptic.success();
              if (!active) startSavedWorkout(saved, unitFor(prefs.country));
              router.push('/train');
            }}
          />
          <PrimaryButton
            label={billing.isPro ? 'Change this workout' : 'Change this workout · Pro'}
            icon="settings"
            tone="quiet"
            onPress={() => (billing.isPro ? router.push({ pathname: '/workout-edit', params: { id: saved.id } }) : openPro('workouts'))}
          />
          <PrimaryButton
            label={copying ? 'Copying…' : billing.isPro ? 'Duplicate' : 'Duplicate · Pro'}
            icon="copy"
            tone="quiet"
            disabled={copying}
            onPress={() => void duplicate()}
          />
          {/* Tidying, so on Free too (app/workout-folder.tsx). */}
          <PrimaryButton
            label={saved.folder ? `In ${saved.folder}` : 'Move to folder'}
            icon="folder"
            tone="quiet"
            onPress={() => router.push({ pathname: '/workout-folder', params: { id: saved.id } })}
          />
          <PrimaryButton label="Share" icon="share" tone="quiet" onPress={() => void share()} />
          {!!saved.gymId && (
            <PrimaryButton
              label="Open the gym"
              icon="gym"
              tone="quiet"
              onPress={() => router.push({ pathname: '/gym/[id]', params: { id: saved.gymId! } })}
            />
          )}
          <PrimaryButton label={confirmDelete ? `${AGAIN} to delete` : 'Delete workout'} icon="trash" tone="danger" onPress={() => void remove()} />
          <LiveLine>
            {problem && (
              <Txt variant="footnote" color={color.dangerInk}>
                {problem}
              </Txt>
            )}
            {notice && !problem && (
              <Txt variant="footnote" color={color.labelSecondary}>
                {notice}
              </Txt>
            )}
          </LiveLine>
        </View>
        {/* Every time you've done it, from your log (components/WorkoutHistory.tsx). */}
        <WorkoutHistory workoutId={saved.id} />
      </PageScroll>
    </>
  );
}

/** Each set's target and weight, written out, for a plan set by set; none otherwise. */
function perSetRows(item: { sets: number; reps: string; weight?: number; setReps?: readonly string[]; setWeights?: ReadonlyArray<number | null> }, unit: WeightUnit) {
  if (!item.setReps && !item.setWeights) return undefined;
  return Array.from({ length: item.sets }, (_, at) => {
    const kg = item.setWeights ? item.setWeights[at] : item.weight;
    return { reps: item.setReps?.[at] ?? item.reps, ...(kg ? { weight: formatWeight(Number(fromKg(kg, unit).toFixed(1)), unit) } : {}) };
  });
}

/** The plan's weight for an exercise in your unit ("80 kg"), or the span of a weight for each set ("60–80 kg"). */
function weightLine(item: { weight?: number; setWeights?: ReadonlyArray<number | null> }, unit: WeightUnit): string | undefined {
  const span = weightSpan(item);
  if (!span) return undefined;
  const shown = (kg: number) => Number(fromKg(kg, unit).toFixed(1));
  return span.low === span.high ? formatWeight(shown(span.high), unit) : `${shown(span.low)}–${formatWeight(shown(span.high), unit)}`;
}

const styles = themed(() => StyleSheet.create({
  center: { textAlign: 'center' },
  page: { flex: 1, backgroundColor: color.groupedBackground },
  content: { padding: space[4], gap: space[3], paddingBottom: space[8], width: '100%', maxWidth: 640, alignSelf: 'center' },
  buttons: { gap: space[2], marginTop: space[2] },
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space[3], padding: space[6], backgroundColor: color.groupedBackground, borderRadius: radius.xl },
  loading: { flex: 1, gap: space[4], padding: space[4], backgroundColor: color.groupedBackground },
}));
