/**
 * Home's big card, once your log shows a rotation (lib/rotation.ts): the
 * workout that comes next, with what's in it and how long it takes you, to
 * start as you did it last time. One of My workouts starts as it's saved.
 */

import { useRouter } from 'expo-router';
import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { startSession } from '@/lib/activeSession';
import { againPlan } from '@/lib/again';
import { api } from '@/lib/api';
import { haptic } from '@/lib/haptics';
import type { UpNext } from '@/lib/rotation';
import { startSavedWorkout } from '@/lib/savedWorkouts';
import { color, face, radius, shadow, shadowUnder, space, themed } from '@/lib/theme';
import type { WeightUnit } from '@/lib/training';
import { exerciseById, exerciseName } from '@/lib/workout';
import { BrandFill } from './BrandFill';
import { CardLight } from './CardLight';
import { ExerciseGlyph } from './ExerciseGlyph';
import { Icon } from './Icon';
import { Pressy } from './motion';
import { Txt } from './ui';

/** Icons it shows before "+2". */
const STRIP = 4;

export function NextWorkoutCard({ next, token, unit }: { next: UpNext; token: string | null; unit: WeightUnit }) {
  const router = useRouter();
  const starting = useRef(false);
  const plan = againPlan(next.session);
  if (!plan) return null;
  const exercises = plan.items.length;
  const known = plan.items.filter((item) => exerciseById(item.exerciseId));
  const strip = known.slice(0, exercises - STRIP === 1 ? STRIP + 1 : STRIP);
  const more = exercises - strip.length;

  const start = async () => {
    if (starting.current) return;
    starting.current = true;
    haptic.success();
    const { workoutId } = next.session;
    // As it's saved now, with its notes, weights and targets; without a connection, or since deleted, as it was last time.
    const saved =
      workoutId && token
        ? await api.workouts(token).then(
            ({ workouts }) => workouts.find((item) => item.id === workoutId),
            () => undefined,
          )
        : undefined;
    if (saved) startSavedWorkout(saved, unit);
    else startSession({ ...plan, gymId: null, gymName: null, unit });
    starting.current = false;
    router.push('/train');
  };

  return (
    <View style={styles.card} role="group" accessibilityLabel={`${next.trainedToday ? 'Next time' : 'Up next'}, ${next.name}`}>
      <BrandFill round={radius.xl} />
      <CardLight round={radius.xl} />
      <View style={styles.words}>
        <Txt variant="footnote" color={color.onBrandSoft} style={face('semibold')}>
          {next.trainedToday ? 'Next time' : 'Up next'}
        </Txt>
        <Txt variant="title" color={color.onBrand} style={face('bold')} numberOfLines={2} accessibilityRole="header" level={2}>
          {next.name}
        </Txt>
        <Txt variant="subhead" color={color.onBrandSoft}>
          {`${exercises} ${exercises === 1 ? 'exercise' : 'exercises'}${next.minutes ? ` · about ${next.minutes} min` : ''}`}
        </Txt>
      </View>
      <View style={styles.foot}>
        <View style={styles.strip} accessible accessibilityLabel={plan.items.map((item) => exerciseName(item.exerciseId)).join(', ')}>
          {strip.map((item) => (
            <View key={item.exerciseId} style={styles.glyph}>
              <ExerciseGlyph exerciseId={item.exerciseId} size={32} ink={color.onBrand} accent={color.onBrandSoft} />
            </View>
          ))}
          {more > 0 && (
            <Txt variant="footnote" color={color.onBrandSoft} style={[face('semibold'), styles.more]}>
              {`+${more}`}
            </Txt>
          )}
        </View>
        <Pressy onPress={() => void start()} accessibilityRole="button" accessibilityLabel={`Start ${next.name}`} style={styles.start}>
          <Icon name="play" size={13} color={color.brandFill} />
          <Txt variant="subhead" color={color.brandFill} style={face('semibold')}>
            Start
          </Txt>
        </Pressy>
      </View>
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    card: {
      borderRadius: radius.xl,
      borderCurve: 'continuous',
      padding: space[5],
      gap: space[4],
      justifyContent: 'space-between',
      overflow: 'hidden',
      backgroundColor: color.brandFill,
      ...shadowUnder(shadow.plate),
    },
    words: { gap: 2 },
    foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[3] },
    strip: { flexDirection: 'row', alignItems: 'center', flexShrink: 1, gap: 6 },
    glyph: {
      width: 40,
      height: 40,
      borderRadius: Math.min(12, radius.md),
      borderCurve: 'continuous',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: color.onBrandFaint,
      overflow: 'hidden',
    },
    more: { paddingLeft: 2 },
    // White on the accent: the one thing to tap.
    start: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: space[5], borderRadius: radius.pill, backgroundColor: color.onBrand },
  }),
);
