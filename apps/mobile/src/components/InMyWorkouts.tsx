/**
 * Which of My workouts have an exercise in them, on its page: each with how
 * it's planned there ("3 × 8–10 · 62.5 kg"), opening the workout. Nothing
 * when none do, or signed out.
 */

import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { api, type SavedWorkout } from '@/lib/api';
import { useApp } from '@/lib/app-state';
import { libraryTitle } from '@/lib/savedWorkouts';
import { color, face, radius, shadow, space, themed } from '@/lib/theme';
import { formatWeight, fromKg, unitFor } from '@/lib/training';
import { Icon } from './Icon';
import { Pressable } from './motion';
import { Txt } from './ui';

export function InMyWorkouts({ exerciseId }: { exerciseId: string }) {
  const { account, prefs } = useApp();
  const router = useRouter();
  const unit = unitFor(prefs.country);
  const [workouts, setWorkouts] = useState<SavedWorkout[]>([]);
  // Read again each time the page shows: a workout changed or deleted meanwhile is as it is now.
  useFocusEffect(
    useCallback(() => {
      const token = account.token;
      if (!token) return;
      let live = true;
      api
        .workouts(token)
        .then((result) => live && setWorkouts(result.workouts.filter((workout) => workout.plan.items.some((item) => item.exerciseId === exerciseId))))
        .catch(() => undefined);
      return () => {
        live = false;
      };
    }, [account.token, exerciseId]),
  );
  if (workouts.length === 0) return null;
  return (
    <>
      <Txt variant="section" color={color.labelSecondary} accessibilityRole="header" level={2} style={styles.section}>
        In my workouts
      </Txt>
      <View style={styles.group}>
        {workouts.map((workout, index) => {
          const item = workout.plan.items.find((each) => each.exerciseId === exerciseId)!;
          const line = `${item.sets} × ${item.reps}${item.weight ? ` · ${formatWeight(Number(fromKg(item.weight, unit).toFixed(1)), unit)}` : ''}`;
          const title = libraryTitle(workout.name, workout.plan.gymName);
          return (
            <Pressable
              key={workout.id}
              onPress={() => router.push({ pathname: '/workouts/[id]', params: { id: workout.id } })}
              accessibilityRole="link"
              accessibilityLabel={`${title}: ${line}`}
              style={({ pressed }) => [styles.row, index > 0 && styles.rowLine, pressed && { backgroundColor: color.fill }]}
            >
              <Icon name="workout" size={18} color={color.brand} />
              <View style={styles.flex}>
                <Txt variant="body" style={face('medium')} numberOfLines={1}>
                  {title}
                </Txt>
                <Txt variant="footnote" color={color.labelSecondary}>
                  {line}
                </Txt>
              </View>
              <Icon name="chevron" size={13} color={color.labelTertiary} />
            </Pressable>
          );
        })}
      </View>
    </>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    section: { marginTop: space[3], marginLeft: space[4] },
    group: { backgroundColor: color.plate, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden', ...shadow.plate },
    row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[4], paddingVertical: space[3] },
    rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.separator },
    flex: { flex: 1, minWidth: 0, gap: 2 },
  }),
);
