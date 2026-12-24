/**
 * Goals: pick a lift and what you want to do with it, and see how close
 * your log says you are (lib/goals.ts). Free: one goal at a time. Pro: as
 * many as 20, when you'd get there at your own pace, and the sets that mean
 * you're about ready. Kept on this device.
 */

import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { AccountPage } from '@/components/AccountPage';
import { edgeFade } from '@/components/edgeFade';
import { ExerciseTile } from '@/components/ExerciseGlyph';
import { GoalCard } from '@/components/GoalCard';
import { Icon } from '@/components/Icon';
import { Pressable, Pressy } from '@/components/motion';
import { PageScroll } from '@/components/PageScroll';
import { ProOffer } from '@/components/ProOffer';
import { useGlassRedraw } from '@/components/Redrawn';
import { rubberBand } from '@/components/rubberBand';
import { ScreenOptions } from '@/components/ScreenOptions';
import { SearchField } from '@/components/SearchField';
import { ListSkeleton } from '@/components/Skeleton';
import { Input, LiveLine, PrimaryButton, Segmented, Txt } from '@/components/ui';
import { useApp } from '@/lib/app-state';
import { libraryGroups } from '@/lib/exerciseLibrary';
import { goalTarget } from '@/lib/goalWords';
import { FREE_GOALS, MOST_GOALS, MOST_REPS_BODY, MOST_REPS_WEIGHTED, alreadyDone, canHaveGoal, goalState, suggestedGoal, type LiftGoal } from '@/lib/goals';
import { addGoal, goalStore, removeGoal } from '@/lib/goalStore';
import { formatDate } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { useOwnTraining } from '@/lib/ownTraining';
import { usePageTitle } from '@/lib/pageTitle';
import { color, face, radius, shadow, space, themed } from '@/lib/theme';
import { parseReps, parseWeight, personalRecords, tidyReps, tidyWeight, toKg, unitFor, type TrainingSession, type WeightUnit } from '@/lib/training';
import { useTrainingLog } from '@/lib/useTraining';
import { EXERCISES, addsWeight, exerciseById, exerciseName, ownExercises } from '@/lib/workout';

export default function GoalsScreen() {
  useGlassRedraw();
  usePageTitle('Goals');
  const { exercise: asked } = useLocalSearchParams<{ exercise?: string }>();
  const { account, prefs, billing, openPro } = useApp();
  useOwnTraining();
  const log = useTrainingLog(account.token);
  const goals = goalStore.use();
  const unit = unitFor(prefs.country);
  const pro = billing.isPro;
  const [now] = useState(() => Date.now());
  // Opened from an exercise with no goal on it yet: straight to setting one.
  const [setting, setSetting] = useState(() => typeof asked === 'string' && canHaveGoal(asked) && !goalStore.get().some((goal) => goal.exerciseId === asked));
  const states = useMemo(() => new Map(goals.map((goal) => [goal.id, goalState(goal, log.sessions, new Date(now))])), [goals, log.sessions, now]);
  // The nearest done first; what's finished goes last.
  const sorted = useMemo(
    () => [...goals].sort((a, b) => Number(states.get(a.id)!.stage === 'reached') - Number(states.get(b.id)!.stage === 'reached') || states.get(b.id)!.share - states.get(a.id)!.share),
    [goals, states],
  );
  const going = goals.filter((goal) => states.get(goal.id)!.stage !== 'reached').length;
  const full = goals.length >= MOST_GOALS || (!pro && going >= FREE_GOALS);

  if (!account.token)
    return (
      <AccountPage
        icon="target"
        title="Set a goal for a lift"
        limited="The full version follows it in your training log and shows how close you are."
        signIn="Sign in and GymGO follows it in your training log. It’s free."
      />
    );

  const ready = log.status === 'ready';
  const form = ready && !full && (setting || goals.length === 0);
  return (
    <PageScroll style={styles.page} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <ScreenOptions options={{ title: 'Goals' }} />
      {log.status === 'loading' && <ListSkeleton rows={5} label="Loading your log" />}
      <LiveLine>
        {log.error && (
          <View style={styles.problem}>
            <Txt variant="footnote" color={color.dangerInk}>
              {log.error}
            </Txt>
            <PrimaryButton label="Try again" tone="quiet" onPress={log.reload} />
          </View>
        )}
      </LiveLine>

      {form && (
        <SetGoal
          asked={typeof asked === 'string' && canHaveGoal(asked) ? asked : null}
          sessions={log.sessions}
          unit={unit}
          onCancel={goals.length > 0 ? () => setSetting(false) : null}
          onSet={(goal) => {
            haptic.success();
            addGoal(goal);
            setSetting(false);
          }}
        />
      )}

      {ready && sorted.map((goal) => <GoalCard key={goal.id} goal={goal} sessions={log.sessions} unit={unit} pro={pro} now={now} onRemove={(gone) => removeGoal(gone.id)} />)}

      {ready && !pro && going > 0 && (
        <ProOffer icon="target" title="See when you’ll get there" body="A date at your own pace, the sets that mean you’re ready, and up to 20 goals." onPress={() => openPro('goals')} />
      )}
      {ready && goals.length > 0 && !form && !full && <PrimaryButton label={going === 0 ? 'Set your next goal' : 'Set another goal'} icon="plus" tone="quiet" onPress={() => setSetting(true)} />}
      {ready && goals.length > 0 && (
        <Txt variant="footnote" color={color.labelSecondary} style={styles.foot}>
          {`Kept on this device. ${pro ? 'Dates carry on the straight line through your last 12 weeks. Gains usually slow as you get stronger, so treat them as a guide.' : 'Lifts are compared by estimated 1-rep max, from the sets you log.'}`}
        </Txt>
      )}
    </PageScroll>
  );
}

/** Choosing the exercise, then what to do with it. */
function SetGoal({
  asked,
  sessions,
  unit,
  onSet,
  onCancel,
}: {
  asked: string | null;
  sessions: readonly TrainingSession[];
  unit: WeightUnit;
  onSet: (goal: Pick<LiftGoal, 'exerciseId' | 'kg' | 'reps'>) => void;
  onCancel: (() => void) | null;
}) {
  const [exerciseId, setExerciseId] = useState<string | null>(asked);
  return (
    <View style={styles.form}>
      <Txt variant="title2" accessibilityRole="header" level={2}>
        {exerciseId ? exerciseName(exerciseId) : 'What are you working towards?'}
      </Txt>
      {exerciseId ? (
        <Target key={exerciseId} exerciseId={exerciseId} sessions={sessions} unit={unit} onSet={onSet} onBack={() => setExerciseId(null)} />
      ) : (
        <Choose sessions={sessions} onChoose={setExerciseId} onCancel={onCancel} />
      )}
    </View>
  );
}

const FOUND = 8;

function Choose({ sessions, onChoose, onCancel }: { sessions: readonly TrainingSession[]; onChoose: (id: string) => void; onCancel: (() => void) | null }) {
  const [query, setQuery] = useState('');
  // The ones you do most, to tap without searching.
  const yours = useMemo(
    () =>
      [...personalRecords([...sessions])]
        .filter(([id]) => exerciseById(id) && !exerciseById(id)!.own?.archived && canHaveGoal(id))
        .sort(([, a], [, b]) => b.sessions - a.sessions)
        .slice(0, 6)
        .map(([id]) => id),
    [sessions],
  );
  const shown = useMemo(() => {
    if (!query.trim()) return yours.length > 0 ? yours : ['bench-press', 'back-squat', 'deadlift', 'overhead-press', 'pull-up', 'push-up'].filter((id) => exerciseById(id));
    return libraryGroups({ query, muscle: null, kit: 'any' }, [...ownExercises(), ...EXERCISES])
      .flatMap((group) => group.exercises.map((exercise) => exercise.id))
      .filter(canHaveGoal)
      .slice(0, FOUND);
  }, [query, yours]);
  return (
    <>
      <SearchField value={query} onChange={setQuery} placeholder="Search exercises" accessibilityLabel="Search exercises for a goal" />
      {shown.length > 0 ? (
        <View style={[styles.group, !onCancel && styles.groupLast]}>
          {shown.map((id, index) => (
            <Pressable
              key={id}
              onPress={() => {
                haptic.select();
                onChoose(id);
              }}
              accessibilityRole="button"
              style={({ pressed }) => [styles.row, index > 0 && styles.rowLine, pressed && { backgroundColor: color.fill }]}
            >
              <ExerciseTile exerciseId={id} size={40} />
              <Txt variant="body" style={[face('medium'), styles.flex]} numberOfLines={2}>
                {exerciseName(id)}
              </Txt>
              <Icon name="chevron" size={13} color={color.labelTertiary} />
            </Pressable>
          ))}
        </View>
      ) : (
        <Txt variant="subhead" color={color.labelSecondary}>
          Nothing by that name that’s counted in reps.
        </Txt>
      )}
      {onCancel && <PrimaryButton label="Cancel" tone="quiet" onPress={onCancel} />}
    </>
  );
}

function Target({
  exerciseId,
  sessions,
  unit,
  onSet,
  onBack,
}: {
  exerciseId: string;
  sessions: readonly TrainingSession[];
  unit: WeightUnit;
  onSet: (goal: Pick<LiftGoal, 'exerciseId' | 'kg' | 'reps'>) => void;
  onBack: () => void;
}) {
  const added = addsWeight(exerciseId);
  const idea = useMemo(() => suggestedGoal(exerciseId, sessions, unit), [exerciseId, sessions, unit]);
  // Reps at body weight, or a weight: a pull-up can be either, most moves are done with one.
  const body = added || (idea !== null && idea.weight === null) || (exerciseById(exerciseId)?.needs.some((option) => option.length === 0) ?? false);
  const [kind, setKind] = useState<'weight' | 'reps'>(idea ? (idea.weight === null ? 'reps' : 'weight') : body ? 'reps' : 'weight');
  const [weightText, setWeightText] = useState(idea?.weight != null ? String(idea.weight) : '');
  const [repsText, setRepsText] = useState(idea ? String(idea.reps) : kind === 'reps' ? '10' : '1');
  const weight = parseWeight(tidyWeight(weightText, unit));
  const reps = repsText.trim() ? parseReps(tidyReps(repsText)) : null;
  const most = kind === 'reps' ? MOST_REPS_BODY : MOST_REPS_WEIGHTED;
  const kg = kind === 'reps' ? null : typeof weight === 'number' && weight > 0 ? toKg(weight, unit) : undefined;
  const goal = kg !== undefined && typeof reps === 'number' && reps >= 1 && reps <= most && (kg === null || kg <= 1000) ? { exerciseId, kg, reps } : null;
  const was = goal ? alreadyDone(goal, sessions) : null;
  const problem =
    kind === 'weight' && (weight === undefined || (typeof weight === 'number' && (weight <= 0 || toKg(weight, unit) > 1000)))
      ? 'That doesn’t read as a weight.'
      : reps === undefined || (typeof reps === 'number' && reps < 1)
        ? 'Reps are a whole number, like 5.'
        : typeof reps === 'number' && reps > most
          ? `Up to ${most} reps.`
          : was
            ? `You did that on ${formatDate(was, { day: 'numeric', month: 'long', year: 'numeric' })}. Aim a little higher.`
            : null;
  return (
    <>
      {body && (
        <Segmented
          options={[
            { value: 'reps', label: 'Reps' },
            { value: 'weight', label: added ? 'Added weight' : 'Weight' },
          ]}
          value={kind}
          onChange={(next: 'weight' | 'reps') => {
            setKind(next);
            setRepsText(next === 'reps' ? '10' : '1');
          }}
        />
      )}
      <View style={styles.target}>
        {kind === 'weight' && (
          <>
            <Input
              value={weightText}
              onChangeText={setWeightText}
              onBlur={() => setWeightText((typed) => tidyWeight(typed, unit))}
              placeholder={unit === 'kg' ? '100' : '225'}
              keyboardType="decimal-pad"
              inputMode="decimal"
              style={styles.weight}
              accessibilityLabel={`${added ? 'Added weight' : 'Weight'} in ${unit}`}
            />
            <Txt variant="headline" color={color.labelSecondary} numberOfLines={1} style={styles.still}>
              {`${unit}\u00a0\u00a0×`}
            </Txt>
          </>
        )}
        <Input
          value={repsText}
          onChangeText={setRepsText}
          onBlur={() => setRepsText((typed) => tidyReps(typed))}
          placeholder="5"
          keyboardType="number-pad"
          inputMode="numeric"
          style={styles.reps}
          accessibilityLabel="Reps"
        />
        <Txt variant="headline" color={color.labelSecondary} numberOfLines={1} style={styles.still}>
          {reps === 1 ? 'rep' : 'reps'}
        </Txt>
      </View>
      {kind === 'weight' && (
        <ScrollView {...rubberBand(edgeFade())} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.steps} accessibilityLabel="Change the weight">
          {(unit === 'kg' ? [-5, -2.5, 2.5, 5, 10] : [-10, -5, 5, 10, 20]).map((step) => (
            <Pressy
              key={step}
              onPress={() => {
                haptic.select();
                setWeightText(String(Math.max(0, Number(((typeof weight === 'number' ? weight : 0) + step).toFixed(2)))));
              }}
              accessibilityRole="button"
              accessibilityLabel={`${step > 0 ? 'Add' : 'Take off'} ${Math.abs(step)} ${unit}`}
              style={styles.step}
            >
              <Txt variant="subhead" style={face('semibold')}>
                {`${step > 0 ? '+' : '−'}${Math.abs(step)}`}
              </Txt>
            </Pressy>
          ))}
        </ScrollView>
      )}
      <LiveLine>
        {problem ? (
          <Txt variant="footnote" color={color.maybeInk}>
            {problem}
          </Txt>
        ) : idea ? (
          <Txt variant="footnote" color={color.labelSecondary}>
            It starts a step up from your best so far. Change it to whatever you like.
          </Txt>
        ) : null}
      </LiveLine>
      <PrimaryButton label={goal && !was ? `Set ${goalTarget(goal, unit)}` : 'Set goal'} disabled={!goal || was !== null} onPress={() => goal && !was && onSet(goal)} />
      <PrimaryButton label="Choose another exercise" tone="quiet" onPress={onBack} />
    </>
  );
}

const field = () => ({ height: 56, borderRadius: radius.md, backgroundColor: color.fill, textAlign: 'center' as const, fontSize: 26, color: color.label, ...face('bold') });

const styles = themed(() => StyleSheet.create({
  page: { flex: 1, backgroundColor: color.groupedBackground },
  content: { padding: space[4], gap: space[4], paddingBottom: space[8], maxWidth: 560, width: '100%', alignSelf: 'center' },
  problem: { gap: space[2] },
  form: { backgroundColor: color.plate, borderRadius: radius.lg, borderCurve: 'continuous', padding: space[4], gap: space[4], ...shadow.plate },
  // Inside the form's own card: rows on it, edge to edge.
  group: { marginHorizontal: -space[4], borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: color.separator },
  // Last in the card: it ends with it.
  groupLast: { marginBottom: -space[4], borderBottomWidth: 0, borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[4], paddingVertical: space[2] },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.separator },
  flex: { flex: 1, minWidth: 0 },
  target: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  // Give way on a narrow phone, so the unit keeps to its line.
  weight: { width: 116, flexShrink: 1, minWidth: 0, ...field() },
  reps: { width: 72, flexShrink: 1, minWidth: 0, ...field() },
  still: { flexShrink: 0 },
  steps: { gap: space[2] },
  step: { minWidth: 56, height: 40, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space[3], borderRadius: radius.pill, backgroundColor: color.fill },
  foot: { paddingHorizontal: space[3] },
}));
