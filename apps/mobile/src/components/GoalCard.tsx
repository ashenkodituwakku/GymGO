/**
 * A lift goal: what's left, how far you've come since you set it, and with
 * Pro when your last 12 weeks would get you there. `GoalCard` is the whole
 * of it (the Goals page); `GoalLine` is one row, for Progress and an
 * exercise's page.
 */

import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { ReduceMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { goalWords, paceWords } from '@/lib/goalWords';
import { goalState, readySets, sayable, type LiftGoal } from '@/lib/goals';
import { AGAIN, useTapAgain } from '@/lib/tapAgain';
import { color, face, radius, shadow, space, themed } from '@/lib/theme';
import { formatWeight, type TrainingSession, type WeightUnit } from '@/lib/training';
import { exerciseName } from '@/lib/workout';
import { ExerciseTile } from './ExerciseGlyph';
import { GoalChart } from './GoalChart';
import { Icon } from './Icon';
import { EASE_OUT, Pressable, useFillBar } from './motion';
import { Txt } from './ui';

/** How far along, filling as it comes. */
function Track({ share, done, thin = false }: { share: number; done: boolean; thin?: boolean }) {
  const progress = useSharedValue(0);
  const fill = useFillBar(progress);
  useEffect(() => {
    progress.value = withDelay(120, withTiming(share, { duration: 700, easing: EASE_OUT, reduceMotion: ReduceMotion.System }), ReduceMotion.System);
  }, [progress, share]);
  return (
    <View style={[styles.track, thin && styles.trackThin]} onLayout={fill.onLayout}>
      <Animated.View style={[styles.trackFill, done && { backgroundColor: color.goodInk }, fill.style]} />
    </View>
  );
}

export function GoalCard({
  goal,
  sessions,
  unit,
  pro,
  now,
  onRemove,
}: {
  goal: LiftGoal;
  sessions: readonly TrainingSession[];
  unit: WeightUnit;
  pro: boolean;
  now: number;
  onRemove: (goal: LiftGoal) => void;
}) {
  const router = useRouter();
  const state = useMemo(() => goalState(goal, sessions, new Date(now)), [goal, sessions, now]);
  const words = goalWords(goal, state, unit);
  const pace = pro ? paceWords(goal, state, unit, now) : null;
  const sets = pro && state.stage !== 'reached' && state.stage !== 'ready' ? readySets(goal, unit) : [];
  const [confirm, setConfirm] = useTapAgain();
  const done = state.stage === 'reached';
  const name = exerciseName(goal.exerciseId);
  return (
    <View style={styles.card}>
      <Pressable
        onPress={() => router.push({ pathname: '/progress/[exercise]', params: { exercise: goal.exerciseId } })}
        accessibilityRole="button"
        accessibilityLabel={`${name}, goal ${words.target}. Open the exercise`}
        style={({ pressed }) => [styles.head, pressed && { opacity: 0.6 }]}
      >
        <ExerciseTile exerciseId={goal.exerciseId} size={44} />
        <View style={styles.flex}>
          <Txt variant="headline" numberOfLines={2}>
            {name}
          </Txt>
          <Txt variant="footnote" color={color.labelSecondary}>
            {words.target}
          </Txt>
        </View>
        <Icon name="chevron" size={13} color={color.labelTertiary} />
      </Pressable>

      <View style={styles.now}>
        <View style={styles.bigLine}>
          {done && <Icon name="done" size={22} color={color.goodInk} />}
          <Txt variant="title" style={styles.figure}>
            {words.big}
          </Txt>
        </View>
        <Txt variant="footnote" color={color.labelSecondary}>
          {words.line}
        </Txt>
      </View>

      {state.now !== null && (
        <View style={styles.trackBlock}>
          <Track share={state.share} done={done || state.stage === 'ready'} />
          {!done && (
            <View style={styles.ends}>
              <Txt variant="caption" color={color.labelSecondary}>
                {words.from ? `${words.from} at the start` : ''}
              </Txt>
              <Txt variant="caption" color={color.labelSecondary}>
                {words.target}
              </Txt>
            </View>
          )}
        </View>
      )}

      {pace && (
        <View style={styles.pace}>
          <Txt variant="label" color={color.labelSecondary}>
            At your pace
          </Txt>
          <Txt variant="title2">{pace.big}</Txt>
          {state.stage === 'moving' && state.pace && sayable(state.pace, now) && <GoalChart goal={goal} state={state} sessions={sessions} unit={unit} now={now} />}
          <Txt variant="footnote" color={color.labelSecondary}>
            {pace.line}
          </Txt>
        </View>
      )}

      {sets.length > 0 && (
        <View style={styles.pace}>
          <Txt variant="label" color={color.labelSecondary}>
            Any of these means you’re about there
          </Txt>
          <View style={styles.sets}>
            {sets.map((set) => (
              <View key={set.reps} style={styles.set}>
                <Txt variant="headline" style={styles.figure}>
                  {formatWeight(set.weight, unit)}
                </Txt>
                <Txt variant="caption" color={color.labelSecondary}>
                  {`for ${set.reps}`}
                </Txt>
              </View>
            ))}
          </View>
        </View>
      )}

      <Pressable
        onPress={() => (confirm ? onRemove(goal) : setConfirm(true))}
        accessibilityRole="button"
        accessibilityLabel={confirm ? `${AGAIN} to remove this goal` : `Remove the ${name} goal`}
        style={({ pressed }) => [styles.remove, pressed && { opacity: 0.6 }]}
      >
        <Txt variant="footnote" color={confirm ? color.dangerInk : color.labelSecondary} style={face('semibold')}>
          {confirm ? `${AGAIN} to remove it` : done ? 'Clear' : 'Remove'}
        </Txt>
      </Pressable>
    </View>
  );
}

/** One row of it: its name, what's left and the track. */
export function GoalLine({ goal, sessions, unit, first, onPress, named = true }: { goal: LiftGoal; sessions: readonly TrainingSession[]; unit: WeightUnit; first: boolean; onPress: () => void; /** Off on the exercise's own page. */ named?: boolean }) {
  const state = useMemo(() => goalState(goal, sessions), [goal, sessions]);
  const words = goalWords(goal, state, unit);
  const name = exerciseName(goal.exerciseId);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${named ? `${name}, g` : 'G'}oal ${words.target}. ${words.big}`}
      style={({ pressed }) => [styles.row, !first && styles.rowLine, pressed && { backgroundColor: color.fill }]}
    >
      {named && <ExerciseTile exerciseId={goal.exerciseId} size={40} />}
      <View style={styles.rowText}>
        <View style={styles.rowTop}>
          <Txt variant="body" style={[face('medium'), styles.rowName]} numberOfLines={2}>
            {named ? name : `Goal: ${words.target}`}
          </Txt>
          <Txt variant="footnote" color={state.stage === 'reached' || state.stage === 'ready' ? color.goodInk : color.labelSecondary} style={styles.figure}>
            {state.now === null && state.stage !== 'reached' ? 'Not logged yet' : words.big}
          </Txt>
        </View>
        {named && (
          <Txt variant="footnote" color={color.labelSecondary}>
            {words.target}
          </Txt>
        )}
        {state.now !== null && <Track share={state.share} done={state.stage === 'reached' || state.stage === 'ready'} thin />}
      </View>
      <Icon name="chevron" size={13} color={color.labelTertiary} />
    </Pressable>
  );
}

const styles = themed(() => StyleSheet.create({
  card: { backgroundColor: color.plate, borderRadius: radius.lg, borderCurve: 'continuous', padding: space[4], gap: space[4], ...shadow.plate },
  head: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  flex: { flex: 1, minWidth: 0 },
  now: { gap: space[1] },
  bigLine: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  figure: { fontVariant: ['tabular-nums'] },
  trackBlock: { gap: space[2] },
  track: { height: 8, borderRadius: 4, backgroundColor: color.fill, overflow: 'hidden' },
  trackThin: { height: 4, borderRadius: 2, marginTop: 6 },
  trackFill: { ...StyleSheet.absoluteFill, borderRadius: 4, backgroundColor: color.brand },
  ends: { flexDirection: 'row', justifyContent: 'space-between', gap: space[3] },
  pace: { gap: space[2], paddingTop: space[4], borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.separator },
  sets: { flexDirection: 'row', gap: space[2] },
  set: { flex: 1, alignItems: 'center', paddingVertical: space[2], borderRadius: radius.md, backgroundColor: color.fill },
  remove: { alignSelf: 'flex-start', paddingVertical: space[1], minHeight: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[4], paddingVertical: space[3] },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.separator },
  rowText: { flex: 1, minWidth: 0 },
  rowTop: { flexDirection: 'row', alignItems: 'baseline', gap: space[3] },
  rowName: { flex: 1, minWidth: 0 },
}));
