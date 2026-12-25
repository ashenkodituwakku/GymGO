/**
 * Which muscles a workout worked, as bars: each muscle's share of the sets
 * (lib/feed.ts muscleSplit). On a workout's page and its finish summary;
 * and what a plan works, from its planned sets, on a saved or shared
 * workout's page (PlanMuscles).
 */

import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { muscleSplit } from '@/lib/feed';
import { color, radius, shadow, space, themed } from '@/lib/theme';
import { SmallFigures } from './MuscleFigures';
import { Body3D, TURNS } from './solid/Body3D';
import { Txt } from './ui';
import { muscleLabel, type Muscle } from '@/lib/workout';
import { mix } from '@/lib/looks';

/** A plan's muscles, each one's share of its planned sets (a main muscle a set, a helper half), in a card. */
export function PlanMuscles({ items }: { items: ReadonlyArray<{ exerciseId: string; sets: number }> }) {
  const split = muscleSplit(items.map((item) => ({ exerciseId: item.exerciseId, sets: Array.from({ length: Math.max(0, item.sets) }, () => ({ weight: null, reps: 1 })) })));
  if (split.length === 0) return null;
  return (
    <View style={styles.card}>
      <Txt variant="label" color={color.labelSecondary} accessibilityRole="header" level={2}>
        Muscles it works
      </Txt>
      <MuscleBars split={split} figures />
    </View>
  );
}

export function MuscleBars({ split, limit = 6, figures = false, solid = false }: { split: ReturnType<typeof muscleSplit>; limit?: number; figures?: boolean; solid?: boolean }) {
  const most = Math.max(0, ...split.map((part) => part.share));
  const [chosen, setChosen] = useState<Muscle | null>(null);
  const levels = useMemo(() => new Map(split.map((part) => [part.muscle, part.share > 0 && most > 0 ? 0.18 + 0.72 * (part.share / most) : 0])), [split, most]);
  const picked = split.find((part) => part.muscle === chosen);
  return (
    <>
      {/* The same on the body, front and back: the bigger a muscle's share, the deeper its shade. */}
      {solid && TURNS && most > 0 ? (
        <Body3D
          proud
          levels={levels}
          chosen={chosen}
          onChoose={setChosen}
          tag={chosen && (picked ? `${muscleLabel(chosen)} · ${Math.round(picked.share * 100)}%` : muscleLabel(chosen))}
          height={330}
          label={`The muscles this workout worked: ${split.map((part) => part.label).join(', ')}.`}
        />
      ) : figures && most > 0 && (
        <View style={styles.figures}>
          <SmallFigures width={52} fillFor={(muscle) => {
            const share = split.find((part) => part.muscle === muscle)?.share ?? 0;
            return share > 0 ? mix(color.bodyIdle, color.brand, 0.25 + 0.75 * (share / most)) : undefined;
          }} />
        </View>
      )}
      {split.slice(0, limit).map((part) => {
        const percent = Math.round(part.share * 100);
        return (
          <View key={part.muscle} style={styles.row} accessible accessibilityLabel={`${part.label}: ${percent}% of the sets`}>
            <Txt variant="subhead" style={styles.label} numberOfLines={1}>
              {part.label}
            </Txt>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.max(4, percent)}%` }]} />
            </View>
            <Txt variant="footnote" color={color.labelSecondary} style={styles.share}>
              {`${percent}%`}
            </Txt>
          </View>
        );
      })}
    </>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    figures: { alignItems: 'center' },
    card: { gap: space[3], padding: space[4], backgroundColor: color.plate, borderRadius: radius.lg, borderCurve: 'continuous', ...shadow.plate },
    row: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
    label: { width: 92 },
    track: { flex: 1, height: 8, borderRadius: 4, backgroundColor: color.fill, overflow: 'hidden' },
    fill: { height: '100%', borderRadius: 4, backgroundColor: color.brand },
    share: { width: 40, textAlign: 'right', fontVariant: ['tabular-nums'] },
  }),
);
