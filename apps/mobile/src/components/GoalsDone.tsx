/** On a finished workout: a lift goal it reached (lib/goals.ts), and the way to the next one. Nothing when it didn't. */

import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useApp } from '@/lib/app-state';
import { goalStore } from '@/lib/goalStore';
import { goalTarget } from '@/lib/goalWords';
import { goalsReached } from '@/lib/goals';
import { color, radius, shadow, space, themed } from '@/lib/theme';
import { unitFor, type TrainingSession } from '@/lib/training';
import { useTrainingLog } from '@/lib/useTraining';
import { exerciseName } from '@/lib/workout';
import { ExerciseTile } from './ExerciseGlyph';
import { Icon } from './Icon';
import { Pressable } from './motion';
import { Txt } from './ui';

export function GoalsDone({ session }: { session: TrainingSession }) {
  const router = useRouter();
  const { account, prefs } = useApp();
  const { sessions } = useTrainingLog(account.token);
  const goals = goalStore.use();
  const unit = unitFor(prefs.country);
  const done = goals.length === 0 ? [] : goalsReached(goals, session, sessions);
  if (done.length === 0) return null;
  return (
    <View style={styles.card}>
      {done.map((goal) => (
        <Pressable
          key={goal.id}
          onPress={() => router.push('/goals')}
          accessibilityRole="button"
          accessibilityLabel={`Goal reached: ${exerciseName(goal.exerciseId)}, ${goalTarget(goal, unit)}. Open Goals`}
          style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
        >
          <ExerciseTile exerciseId={goal.exerciseId} size={44} />
          <View style={styles.flex}>
            <Txt variant="headline">Goal reached</Txt>
            <Txt variant="footnote" color={color.labelSecondary}>
              {`${exerciseName(goal.exerciseId)}, ${goalTarget(goal, unit)}`}
            </Txt>
          </View>
          <Icon name="done" size={22} color={color.goodInk} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  card: { alignSelf: 'stretch', width: '100%', maxWidth: 480, marginHorizontal: 'auto', gap: space[3], padding: space[4], borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: color.plate, ...shadow.plate },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  flex: { flex: 1, minWidth: 0, gap: 2 },
}));
