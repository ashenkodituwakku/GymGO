/**
 * Against last time, live (Pro): one line under a workout's progress, or on
 * Focus mode's rest clock. Nothing until there's a set to compare. Without
 * Pro, Focus mode offers it (`offer`); the workout's own page doesn't.
 */

import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { ActiveItem } from '@/lib/activeSession';
import { useApp } from '@/lib/app-state';
import { againstLast, compareWords } from '@/lib/liveCompare';
import { color, face, radius, space, themed } from '@/lib/theme';
import type { TrainingSession, WeightUnit } from '@/lib/training';
import { BlurSwap } from './craft';
import { Icon } from './Icon';
import { Pressable } from './motion';
import { Txt } from './ui';

export function AgainstLast({ items, history, unit, workoutId, offer = false, centred = false }: { items: ActiveItem[]; history: TrainingSession[]; unit: WeightUnit; workoutId: string | null; offer?: boolean; centred?: boolean }) {
  const { billing, openPro } = useApp();
  // Only what's ticked counts, so typing in a box doesn't work it out again.
  const key = items.map((item) => `${item.exerciseId}:${item.sets.map((set) => (set.done ? `${set.weight}x${set.reps}${set.kind ?? ''}` : '')).join()}`).join('|');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const compared = useMemo(() => againstLast(items, history, unit, workoutId), [key, history, unit, workoutId]);
  if (!compared) return null;
  if (!billing.isPro)
    return offer ? (
      <Pressable onPress={() => openPro('live')} accessibilityRole="button" accessibilityLabel="See how you compare with last time, with GymGO Pro" hitSlop={8} style={({ pressed }) => [styles.pill, styles.plain, centred && styles.centred, pressed && { opacity: 0.7 }]}>
        <Icon name="crown" size={13} color={color.brandOnTint} />
        <Txt variant="footnote" color={color.brandOnTint} style={face('semibold')}>
          Ahead of last time?
        </Txt>
      </Pressable>
    ) : null;
  const words = compareWords(compared, unit);
  const [ink, tint] = words.way === 'ahead' ? [color.goodInk, color.goodTint] : [color.labelSecondary, color.fill];
  return (
    <View style={[styles.pill, { backgroundColor: tint }, centred && styles.centred]} accessible accessibilityLiveRegion="polite" accessibilityLabel={words.text}>
      <Icon name="history" size={13} color={ink} />
      <BlurSwap of={words.text}>
        <Txt variant="footnote" color={ink} style={[face('semibold'), styles.figure]}>
          {words.text}
        </Txt>
      </BlurSwap>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, minHeight: 30, marginTop: space[2], paddingHorizontal: space[3], borderRadius: radius.pill },
  centred: { alignSelf: 'center', marginTop: 0 },
  plain: { backgroundColor: color.brandTint },
  figure: { fontVariant: ['tabular-nums'] },
}));
