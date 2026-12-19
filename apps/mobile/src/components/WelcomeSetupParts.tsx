/**
 * The pieces the welcome tour's later questions are drawn with
 * (components/WelcomeSetup.tsx): how long you've trained as bars that rise,
 * how long you have as a dial that fills, the kit you have at home to tick,
 * the figures that move while your first workout is built, the workout
 * itself, and what Pro adds. Only what the words beside them say, drawn.
 */

import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, ReduceMotion, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { auroraInk } from './Aurora';
import { ExerciseTile } from './ExerciseGlyph';
import { Icon, type IconName } from './Icon';
import { DrawnCheck, usePopDigits } from './craft';
import { Pressable, useCalm } from './motion';
import { Txt } from './ui';
import type { FirstWorkoutPlan, Focus } from '@/lib/firstWorkout';
import { haptic } from '@/lib/haptics';
import { color, dropShadow, face, radius, space, themed } from '@/lib/theme';
import { restLabel } from '@/lib/training';
import { exerciseById, exerciseName } from '@/lib/workout';
import { minutesLabel, planMinutes } from '@/lib/workoutStats';

/** How long you've trained, as one, two or three bars; the picked one's rise into place. */
export function LevelBars({ level, lit }: { level: 1 | 2 | 3; lit: boolean }) {
  return (
    <View style={styles.levelTile} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {([1, 2, 3] as const).map((bar) => (
        <LevelBar key={bar} height={9 + bar * 8} on={bar <= level} lit={lit} delay={(bar - 1) * 80} />
      ))}
    </View>
  );
}

function LevelBar({ height, on, lit, delay }: { height: number; on: boolean; lit: boolean; delay: number }) {
  const calm = useCalm();
  const grow = useSharedValue(1);
  useEffect(() => {
    if (calm || !lit || !on) return;
    grow.value = withDelay(delay, withSequence(withTiming(0.25, { duration: 1 }), withSpring(1, { damping: 9, stiffness: 240 })));
  }, [lit, on, calm, delay, grow]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: grow.value }] }));
  return <Animated.View style={[styles.levelBar, { height }, on ? (lit ? styles.levelBarLit : styles.levelBarOn) : styles.levelBarOff, style]} />;
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const DIAL = 148;
const DIAL_STROKE = 12;
const DIAL_R = (DIAL - DIAL_STROKE) / 2;
const DIAL_LENGTH = 2 * Math.PI * DIAL_R;

/** How long you have: the minutes in the middle, their new digits rising, and a ring filling towards an hour and a half. */
export function MinutesDial({ minutes, most = 90 }: { minutes: number | null; most?: number }) {
  const calm = useCalm();
  const share = minutes === null ? 0 : Math.min(1, minutes / most);
  const fill = useSharedValue(share);
  useEffect(() => {
    fill.value = calm ? share : withSpring(share, { damping: 16, stiffness: 120 });
  }, [share, calm, fill]);
  const ring = useAnimatedProps(() => ({ strokeDashoffset: DIAL_LENGTH * (1 - fill.value) }));
  const digits = usePopDigits(minutes === null ? '–' : String(minutes));
  return (
    <View style={styles.dial} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={DIAL} height={DIAL} style={styles.dialRing}>
        <Circle cx={DIAL / 2} cy={DIAL / 2} r={DIAL_R} stroke={color.fill} strokeWidth={DIAL_STROKE} fill="none" />
        <AnimatedCircle
          cx={DIAL / 2}
          cy={DIAL / 2}
          r={DIAL_R}
          stroke={color.brand}
          strokeWidth={DIAL_STROKE}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={DIAL_LENGTH}
          animatedProps={ring}
        />
      </Svg>
      <View ref={digits}>
        <Txt variant="largeTitle" style={styles.dialNumber}>
          {minutes === null ? '–' : String(minutes)}
        </Txt>
      </View>
      <Txt variant="subhead" color={auroraInk()} style={face('semibold')}>
        min
      </Txt>
    </View>
  );
}

/** One answer of a few in a row (the minutes): a pill, filled when it's the one. */
export function Pill({ label, spoken, selected, onPress }: { label: string; spoken?: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={() => {
        haptic.select();
        onPress();
      }}
      accessibilityRole="radio"
      aria-checked={selected}
      accessibilityState={{ selected }}
      accessibilityLabel={spoken ?? label}
      hitSlop={4}
      style={({ pressed }) => [styles.pill, selected && styles.pillOn, pressed && { opacity: 0.85 }]}
    >
      <Txt variant="headline" color={selected ? color.onBrand : color.label}>
        {label}
      </Txt>
    </Pressable>
  );
}

/** Kit to tick (what you have at home): a tick pops in when it's on. */
export function KitChip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const calm = useCalm();
  const pop = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  return (
    <Pressable
      onPress={() => {
        haptic.select();
        if (!calm) pop.value = withSequence(withTiming(on ? 0.94 : 1.08, { duration: 100 }), withSpring(1, { damping: 12, stiffness: 280 }));
        onPress();
      }}
      accessibilityRole="checkbox"
      aria-checked={on}
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      hitSlop={3}
    >
      <Animated.View style={[styles.kit, on && styles.kitOn, style]}>
        {on && <DrawnCheck size={13} color={color.onBrand} weight={2.2} />}
        <Txt variant="subhead" color={on ? color.onBrand : color.label} style={face('semibold')}>
          {label}
        </Txt>
      </Animated.View>
    </Pressable>
  );
}

/** Moves of the kind a focus works, going through reps one after another while the workout is built. */
const BUILDING_FIGURES: Record<Focus, string[]> = {
  full: ['goblet-squat', 'push-up', 'db-row'],
  upper: ['push-up', 'db-row', 'db-curl'],
  lower: ['goblet-squat', 'glute-bridge', 'wall-sit'],
  core: ['dead-bug', 'bicycle-crunch', 'plank'],
};

export function BuildingFigures({ focus }: { focus: Focus | null }) {
  const calm = useCalm();
  return (
    <View style={styles.building} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {BUILDING_FIGURES[focus ?? 'full'].map((id, index) => (
        <Animated.View key={id} entering={FadeInDown.delay(index * 160).duration(360).reduceMotion(ReduceMotion.System)}>
          <ExerciseTile exerciseId={id} size={68} moving={!calm} reps={6} delay={index * 450} />
        </Animated.View>
      ))}
    </View>
  );
}

/** The first workout: its name, how big and how long, GymPal's note, and each exercise, coming in one after another. */
export function FirstWorkoutCard({ plan }: { plan: FirstWorkoutPlan }) {
  const minutes = useMemo(
    () => planMinutes(plan.items.map((item) => ({ sets: item.sets, restSeconds: item.restSeconds, cardio: Boolean(exerciseById(item.exerciseId)?.cardio) }))),
    [plan],
  );
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Txt variant="title2" style={face('bold')}>
          {plan.name}
        </Txt>
        <Txt variant="subhead" color={color.labelSecondary}>
          {`${plan.items.length} ${plan.items.length === 1 ? 'exercise' : 'exercises'} · ${minutesLabel(minutes)}`}
        </Txt>
        {plan.note ? (
          <Txt variant="subhead" color={color.labelSecondary}>
            {plan.note}
          </Txt>
        ) : null}
      </View>
      {plan.items.map((item, index) => {
        const cardio = exerciseById(item.exerciseId)?.cardio;
        return (
          <Animated.View
            key={item.exerciseId}
            entering={FadeInDown.delay(380 + index * 90).duration(320).reduceMotion(ReduceMotion.System)}
            style={[styles.item, index > 0 && styles.itemLine]}
          >
            <ExerciseTile exerciseId={item.exerciseId} size={40} />
            <View style={styles.flex}>
              <Txt variant="subhead" style={face('semibold')}>
                {exerciseName(item.exerciseId)}
              </Txt>
              <Txt variant="footnote" color={color.labelSecondary}>
                {cardio ? (exerciseById(item.exerciseId)?.cue ?? 'Finisher') : `${item.sets} × ${item.reps}${item.restSeconds ? ` · rest ${restLabel(item.restSeconds)}` : ''}`}
              </Txt>
            </View>
          </Animated.View>
        );
      })}
      <View style={styles.hint}>
        <Icon name="info" size={14} color={color.labelSecondary} />
        <Txt variant="caption" color={color.labelSecondary} style={styles.flex}>
          Swap, add or remove exercises as you go.
        </Txt>
      </View>
    </View>
  );
}

/** What Pro adds, as the Pro screen says it (@gymgo/domain PRO_FEATURES), one row each. */
const PRO_ROWS: Array<{ icon: IconName; text: string }> = [
  { icon: 'globe', text: 'Gyms in every country' },
  { icon: 'saved', text: 'No limit on saved gyms' },
  { icon: 'chart', text: 'A chart for every exercise' },
];

/** Pro's crown, springing in. */
export function ProCrown() {
  return (
    <Animated.View entering={FadeInDown.springify().damping(14).reduceMotion(ReduceMotion.System)} style={styles.crown} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Icon name="crown" size={34} color={color.onBrand} />
    </Animated.View>
  );
}

/** What Pro adds, row by row. */
export function ProRows() {
  return (
    <View style={styles.proRows}>
      {PRO_ROWS.map((row, index) => (
        <Animated.View key={row.text} entering={FadeInDown.delay(240 + index * 110).duration(320).reduceMotion(ReduceMotion.System)} style={styles.proRow}>
          <View style={styles.proIcon}>
            <Icon name={row.icon} size={17} color={color.brand} />
          </View>
          <Txt variant="body" style={[styles.flex, face('semibold')]}>
            {row.text}
          </Txt>
        </Animated.View>
      ))}
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    flex: { flex: 1, minWidth: 0 },
    levelTile: {
      width: 52,
      height: 52,
      borderRadius: radius.md,
      borderCurve: 'continuous',
      backgroundColor: color.brandWash,
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'center',
      gap: 5,
      paddingBottom: 11,
    },
    levelBar: { width: 8, borderRadius: 3, transformOrigin: 'bottom' } as object,
    levelBarOff: { backgroundColor: color.brandBorder },
    levelBarOn: { backgroundColor: color.brand, opacity: 0.55 },
    levelBarLit: { backgroundColor: color.brand },
    dial: { alignSelf: 'center', width: DIAL, height: DIAL, alignItems: 'center', justifyContent: 'center' },
    // Turned a quarter back, so the ring fills from the top (on the web, the circle's own rotation became a DOM attribute React refuses).
    dialRing: { position: 'absolute', top: 0, left: 0, transform: [{ rotate: '-90deg' }] },
    dialNumber: { fontSize: 48, lineHeight: 54, fontVariant: ['tabular-nums'] },
    pill: {
      minWidth: 64,
      height: 48,
      paddingHorizontal: space[3],
      borderRadius: radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: color.plate,
      borderWidth: 1.5,
      borderColor: color.separator,
      ...dropShadow(0.05, 6, 2, 1),
    },
    pillOn: { backgroundColor: color.brand, borderColor: color.brand },
    kit: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      minHeight: 40,
      paddingHorizontal: space[3],
      borderRadius: radius.pill,
      backgroundColor: color.plate,
      borderWidth: 1.5,
      borderColor: color.separator,
    },
    kitOn: { backgroundColor: color.brand, borderColor: color.brand },
    building: { flexDirection: 'row', justifyContent: 'center', gap: space[3] },
    card: { gap: space[2], padding: space[4], borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: color.card, ...dropShadow(0.08, 16, 4, 3) },
    cardHead: { gap: 2, paddingBottom: space[1] },
    item: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingTop: space[2] },
    itemLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.separator },
    hint: { flexDirection: 'row', alignItems: 'center', gap: space[2], paddingTop: space[2] },
    crown: { alignSelf: 'center', width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', backgroundColor: color.brand, ...dropShadow(0.18, 16, 6, 4) },
    proRows: { gap: space[2] },
    proRow: { flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[3], borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: color.plate },
    proIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: color.brandWash },
  }),
);
