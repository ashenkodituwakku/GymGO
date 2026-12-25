/**
 * Progress's Main exercises (lib/mainExercises.ts): a row for each, with its
 * latest best, the change over the span its chart opens on, and a small line
 * of it. A row opens the exercise's page, where it's added or removed.
 */

import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';
import { defaultRange, inRange, rangesFor } from '@/lib/chartRange';
import { dateLabel } from '@/lib/copy';
import { mainExercises, mainSeries } from '@/lib/mainExercises';
import { color, face, radius, shadow, space, themed } from '@/lib/theme';
import { distanceLabel, formatWeight, fromKg, secondsLabel, type ExerciseMetric, type TrainingSession, type WeightUnit } from '@/lib/training';
import { exerciseName } from '@/lib/workout';
import { ExerciseTile } from './ExerciseGlyph';
import { Icon } from './Icon';
import { Pressable } from './motion';
import { Txt } from './ui';

const LINE_W = 72;
const LINE_H = 30;

/** A figure as it reads on its row: "≈ 120 kg", "14 reps", "1:30", "400 m". */
function figure(metric: ExerciseMetric, value: number, unit: WeightUnit): string {
  if (metric === 'bestReps') return `${Math.round(value)} rep${Math.round(value) === 1 ? '' : 's'}`;
  if (metric === 'longest') return secondsLabel(Math.round(value));
  if (metric === 'furthest') return distanceLabel(Math.round(value));
  const weight = formatWeight(Math.round(fromKg(value, unit) * 10) / 10, unit);
  return metric === 'e1rm' ? `≈ ${weight}` : weight;
}

/** What the figure is, said after it. */
const MEASURE: Partial<Record<ExerciseMetric, string>> = {
  e1rm: '1-rep max',
  bestReps: 'most in a set',
  help: 'least help',
  longest: 'longest',
  furthest: 'furthest',
};

export function MainExercises({ sessions, pinned, unit }: { sessions: TrainingSession[]; pinned: readonly string[] | null; unit: WeightUnit }) {
  const router = useRouter();
  // On the narrowest phones the name needs the room more than the little line does.
  const roomy = useWindowDimensions().width >= 360;
  const { ids, chosen } = useMemo(() => mainExercises(sessions, pinned), [sessions, pinned]);
  const [now] = useState(() => new Date());
  const rows = useMemo(
    () =>
      ids.flatMap((exerciseId) => {
        const series = mainSeries(sessions, exerciseId);
        if (!series) return [];
        const shown = rangesFor(series.points, now).length ? inRange(series.points, defaultRange(series.points, now), now) : series.points;
        return [
          {
            exerciseId,
            metric: series.metric,
            points: shown.length ? shown : series.points,
          },
        ];
      }),
    [ids, sessions, now],
  );
  return (
    <View style={styles.wrap}>
      {rows.length > 0 && (
        <View style={styles.group}>
          {rows.map(({ exerciseId, metric, points }, index) => {
            const lower = metric === 'help';
            const values = points.map((point) => (metric === 'e1rm' || metric === 'help' ? fromKg(point.kg, unit) : point.kg));
            const latest = points[points.length - 1]!;
            const first = points[0]!;
            const raw = Math.round((values[values.length - 1]! - values[0]!) * 10) / 10;
            const better = lower ? raw < 0 : raw > 0;
            const change =
              points.length < 2
                ? null
                : raw === 0
                  ? `No change since ${dateLabel(first.date)}`
                  : `${raw > 0 ? '+' : '−'}${
                      metric === 'e1rm' || metric === 'help'
                        ? formatWeight(Math.abs(raw), unit)
                        : metric === 'bestReps'
                          ? `${Math.abs(raw)} rep${Math.abs(raw) === 1 ? '' : 's'}`
                          : metric === 'longest'
                            ? secondsLabel(Math.round(Math.abs(raw)))
                            : distanceLabel(Math.round(Math.abs(raw)))
                    } since ${dateLabel(first.date)}`;
            const name = exerciseName(exerciseId);
            const shown = figure(metric, latest.kg, unit);
            return (
              <Pressable
                key={exerciseId}
                onPress={() =>
                  router.push({
                    pathname: '/progress/[exercise]',
                    params: { exercise: exerciseId },
                  })
                }
                accessibilityRole="button"
                accessibilityLabel={`${name}: ${shown.replace('≈ ', 'about ')} ${MEASURE[metric] ?? ''}${change ? `, ${change.replace('−', 'down ').replace('+', 'up ')}` : ''}`}
                style={({ pressed }) => [styles.row, index > 0 && styles.rowLine, pressed && { backgroundColor: color.fill }]}
              >
                <ExerciseTile exerciseId={exerciseId} size={40} />
                <View style={styles.flex}>
                  <Txt variant="body" style={face('medium')} numberOfLines={1}>
                    {name}
                  </Txt>
                  <Txt variant="footnote" color={color.labelSecondary} numberOfLines={1}>
                    <Txt variant="footnote" color={color.label} style={styles.figure}>
                      {shown}
                    </Txt>
                    {` ${MEASURE[metric] ?? ''}`}
                  </Txt>
                  {change && (
                    <Txt variant="caption" color={raw === 0 ? color.labelSecondary : better ? color.goodInk : color.maybeInk} numberOfLines={1}>
                      {change}
                    </Txt>
                  )}
                </View>
                {roomy && <Sparkline values={values} />}
                <Icon name="chevron" size={13} color={color.labelTertiary} />
              </Pressable>
            );
          })}
        </View>
      )}
      <Txt variant="caption" color={color.labelSecondary}>
        {rows.length === 0
          ? 'Add one from any exercise’s page.'
          : chosen
            ? 'Add or remove one from its page.'
            : 'The ones you log most. Add your own from any exercise’s page.'}
      </Txt>
    </View>
  );
}

/** The values as a small line, the latest as a dot. Hidden from screen readers: the row says it. */
function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return <View style={styles.line} />;
  const low = Math.min(...values);
  const high = Math.max(...values);
  const span = high - low || 1;
  const pad = 3;
  const at = (value: number, index: number) => ({
    x: pad + (index / (values.length - 1)) * (LINE_W - pad * 2),
    y: pad + (1 - (high === low ? 0.5 : (value - low) / span)) * (LINE_H - pad * 2),
  });
  const last = at(values[values.length - 1]!, values.length - 1);
  return (
    <View style={styles.line} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={LINE_W} height={LINE_H}>
        <Polyline
          points={values
            .map((value, index) => {
              const point = at(value, index);
              return `${point.x},${point.y}`;
            })
            .join(' ')}
          fill="none"
          stroke={color.brand}
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <Circle cx={last.x} cy={last.y} r={3} fill={color.brand} />
      </Svg>
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    wrap: { gap: space[2] },
    group: {
      backgroundColor: color.plate,
      borderRadius: radius.lg,
      borderCurve: 'continuous',
      overflow: 'hidden',
      ...shadow.plate,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space[3],
      paddingHorizontal: space[4],
      paddingVertical: space[3],
    },
    rowLine: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: color.separator,
    },
    flex: { flex: 1, minWidth: 0, gap: 1 },
    figure: { ...face('semibold'), fontVariant: ['tabular-nums'] },
    line: { width: LINE_W, height: LINE_H },
  }),
);
