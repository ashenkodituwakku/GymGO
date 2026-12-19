/**
 * A workout someone shared as a link (Share on a saved workout,
 * lib/routineLink.ts): its exercises, sets, reps, rest and notes, to start
 * now or keep in My workouts (Pro, as saving any workout is). The workout
 * is in the link itself, read strictly; nothing about who sent it.
 */

import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ExerciseCard } from '@/components/ExerciseCard';
import { PageScroll } from '@/components/PageScroll';
import { PlanMuscles } from '@/components/MuscleSplit';
import { PlanNote } from '@/components/PlanNote';
import { PlanSummary } from '@/components/PlanSummary';
import { useGlassRedraw } from '@/components/Redrawn';
import { ScreenOptions } from '@/components/ScreenOptions';
import { LiveLine, PrimaryButton, Txt } from '@/components/ui';
import { startSession, useActiveSessionGlance } from '@/lib/activeSession';
import { api, ApiError, failureText, type SavedWorkoutPlan } from '@/lib/api';
import { useApp } from '@/lib/app-state';
import { haptic } from '@/lib/haptics';
import { LIMITED } from '@/lib/limited';
import { usePageTitle } from '@/lib/pageTitle';
import { unpackRoutine } from '@/lib/routineLink';
import { workoutFromSaved } from '@/lib/savedWorkouts';
import { color, space, themed } from '@/lib/theme';
import { unitFor } from '@/lib/training';
import { GOALS, exerciseById, muscleLabel } from '@/lib/workout';

export default function SharedRoutineScreen() {
  useGlassRedraw();
  const { r } = useLocalSearchParams<{ r?: string }>();
  const routine = useMemo(() => unpackRoutine(typeof r === 'string' ? r : null), [r]);
  usePageTitle(routine?.name ?? 'Workout');
  const router = useRouter();
  const { account, prefs, billing, openPro } = useApp();
  const active = useActiveSessionGlance();
  const [saving, setSaving] = useState<'idle' | 'saving' | { id: string }>('idle');
  const [problem, setProblem] = useState<string | null>(null);

  if (!routine) {
    return (
      <View style={styles.missing}>
        <ScreenOptions options={{ title: 'Workout' }} />
        <Txt variant="title2" style={styles.center} accessibilityRole="header" level={1}>
          This link doesn’t open a workout
        </Txt>
        <Txt variant="subhead" color={color.labelSecondary} style={styles.center}>
          It may have been cut short when it was copied. Ask for it again.
        </Txt>
        <PrimaryButton label="Go home" tone="quiet" onPress={() => router.replace('/')} />
      </View>
    );
  }

  // As a saved workout's plan, so it's shown, started and kept just as one is.
  const plan: Omit<SavedWorkoutPlan, 'version'> = {
    muscles: routine.muscles,
    goal: routine.goal,
    gymName: null,
    // The kit each takes (its usual one: no gym to match it to), so the cards say "Barbell + Bench" rather than body weight.
    items: routine.items.map((item) => ({ ...item, uses: [...(exerciseById(item.exerciseId)?.needs[0] ?? [])], confirmed: false })),
    uncovered: [],
    ...(routine.note ? { note: routine.note } : {}),
  };
  const { workout } = workoutFromSaved({ version: 1, ...plan });
  const goal = GOALS.find((item) => item.id === routine.goal)?.label;

  const start = () => {
    haptic.success();
    if (!active) {
      startSession({
        name: routine.name,
        workoutId: null,
        gymId: null,
        gymName: null,
        unit: unitFor(prefs.country),
        items: workout.items.map((item) => ({ exerciseId: item.exercise.id, sets: item.sets, reps: item.reps, restSeconds: item.restSeconds, group: item.group })),
        note: routine.note,
      });
    }
    router.push('/train');
  };

  const keep = async () => {
    if (typeof saving === 'object') return router.push({ pathname: '/workouts/[id]', params: { id: saving.id } });
    if (!billing.isPro) return openPro('workouts');
    if (!account.token || saving === 'saving') return;
    setSaving('saving');
    setProblem(null);
    try {
      const { workout: kept } = await api.saveWorkout(account.token, { name: routine.name, gymId: null, plan });
      haptic.success();
      setSaving({ id: kept.id });
    } catch (error) {
      haptic.warn();
      setSaving('idle');
      if (error instanceof ApiError && error.code === 'pro_required') openPro('workouts');
      else setProblem(failureText(error, 'Couldn’t save it. Try again.'));
    }
  };

  return (
    <>
      <ScreenOptions options={{ title: '' }} />
      <PageScroll style={styles.page} contentContainerStyle={styles.content}>
        <PlanSummary
          eyebrow="Shared with you"
          title={routine.name}
          level={1}
          detail={[goal, ...routine.muscles.slice(0, 4).map(muscleLabel), routine.muscles.length > 4 ? `+${routine.muscles.length - 4}` : null].filter(Boolean).join(' · ')}
          items={workout.items.map((item) => ({ exerciseId: item.exercise.id, sets: item.sets, restSeconds: item.restSeconds, cardio: item.exercise.cardio }))}
        />
        {routine.note ? <PlanNote note={routine.note} heading="Notes" /> : null}
        <PlanMuscles items={workout.items.map((item) => ({ exerciseId: item.exercise.id, sets: item.sets }))} />
        {workout.items.map((item, index) => (
          <ExerciseCard key={`${item.exercise.id}-${index}`} index={index} exercise={item.exercise} sets={item.sets} reps={item.reps} restSeconds={item.restSeconds} uses={item.uses} confirmed={item.confirmed} forGym={false} />
        ))}
        {LIMITED ? (
          <Txt variant="footnote" color={color.labelSecondary}>
            Doing and keeping workouts comes with the full version of GymGO.
          </Txt>
        ) : (
          <View style={styles.buttons}>
            <PrimaryButton label={active ? 'Back to your workout' : 'Start workout'} icon="play" onPress={start} />
            <PrimaryButton
              label={typeof saving === 'object' ? 'Open saved workout' : saving === 'saving' ? 'Saving…' : billing.isPro ? 'Save to my workouts' : 'Save to my workouts · Pro'}
              icon={typeof saving === 'object' ? 'check' : 'save'}
              tone="quiet"
              disabled={saving === 'saving'}
              onPress={() => void keep()}
            />
            <LiveLine>
              {problem && (
                <Txt variant="footnote" color={color.dangerInk}>
                  {problem}
                </Txt>
              )}
            </LiveLine>
          </View>
        )}
      </PageScroll>
    </>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    page: { flex: 1, backgroundColor: color.groupedBackground },
    content: { padding: space[4], paddingBottom: space[8], gap: space[3], width: '100%', maxWidth: 720, alignSelf: 'center' },
    buttons: { gap: space[2], marginTop: space[2] },
    missing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space[3], padding: space[6], backgroundColor: color.groupedBackground },
    center: { textAlign: 'center' },
  }),
);
