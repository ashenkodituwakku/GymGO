/**
 * Where your lift goal's date comes from (Pro): your last 12 weeks as dots,
 * the straight line through them carried on to the goal, and how unsure
 * that line is as a wedge that widens with time. Dashed where it's a guess.
 */

import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { goalTarget } from '@/lib/goalWords';
import { lineThrough, type GoalState, type LiftGoal } from '@/lib/goals';
import { formatDate } from '@/lib/dates';
import { alpha } from '@/lib/looks';
import { color, space, themed } from '@/lib/theme';
import { exerciseSeries, type TrainingSession, type WeightUnit } from '@/lib/training';
import { Txt } from './ui';

const HEIGHT = 128;
const TOP = 26;
const FOOT = 8;
const WEEK = 7 * 86_400_000;

const day = (at: number, now: number) =>
  formatDate(at, new Date(at).getFullYear() === new Date(now).getFullYear() ? { day: 'numeric', month: 'short' } : { month: 'short', year: 'numeric' });

export function GoalChart({ goal, state, sessions, unit, now }: { goal: LiftGoal; state: GoalState; sessions: readonly TrainingSession[]; unit: WeightUnit; now: number }) {
  const [width, setWidth] = useState(0);
  const points = useMemo(
    () =>
      exerciseSeries([...sessions], goal.exerciseId, state.metric)
        .map((point) => ({ at: Date.parse(point.date), date: point.date, kg: point.kg }))
        .filter((point) => point.at <= now && now - point.at <= 12 * WEEK),
    [sessions, goal.exerciseId, state.metric, now],
  );
  const line = useMemo(() => lineThrough(points, now), [points, now]);
  const { pace, need } = state;
  if (!pace || !line || points.length === 0) return null;

  const from = points[0]!.at;
  const ahead = pace.at - now;
  // As far as the late end, but never so far that your own weeks shrink to nothing.
  const to = Math.min(pace.late ?? Infinity, pace.at + ahead * 0.6) + ahead * 0.04;
  const low = Math.min(...points.map((point) => point.kg), line.today + line.perWeek * ((from - now) / WEEK));
  const span = Math.max(need - low, need * 0.02);
  const x = (at: number) => 6 + ((at - from) / (to - from)) * (width - 12);
  const y = (kg: number) => TOP + (1 - (kg - low) / span) * (HEIGHT - TOP - FOOT);
  const today = Math.min(line.today, need);
  const late = Math.min(pace.late ?? Infinity, to);
  // Where the slow end of the wedge is when it meets the chart's edge before the goal.
  const slow = pace.late !== null && pace.late <= to ? need : today + (need - today) * (pace.late === null ? 0 : (to - now) / (pace.late - now));
  const middle = x(pace.at);
  return (
    <View style={styles.wrap} accessible accessibilityLabel={`Your last ${points.length} workouts with it, and the line through them carried on to ${goalTarget(goal, unit)} around ${day(pace.at, now)}`}>
      <View style={styles.chart} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        {width > 0 && (
          <Svg width={width} height={HEIGHT} aria-hidden>
            <Path d={`M ${x(now)} ${y(today)} L ${x(pace.early)} ${y(need)} L ${x(late)} ${y(need)} L ${x(late)} ${y(slow)} Z`} fill={alpha(color.brand, 0.12)} />
            <Line x1={0} x2={width} y1={y(need)} y2={y(need)} stroke={color.labelTertiary} strokeWidth={1} />
            <Line x1={x(now)} x2={x(now)} y1={TOP} y2={HEIGHT - 2} stroke={color.separator} strokeWidth={1} />
            <Line x1={x(from)} y1={y(line.today + line.perWeek * ((from - now) / WEEK))} x2={x(now)} y2={y(today)} stroke={color.brand} strokeWidth={2} strokeLinecap="round" />
            <Line x1={x(now)} y1={y(today)} x2={middle} y2={y(need)} stroke={color.brand} strokeWidth={2} strokeDasharray="1 6" strokeLinecap="round" />
            {points.map((point) => (
              <Circle key={point.date} cx={x(point.at)} cy={y(Math.min(point.kg, need))} r={3} fill={color.plateSolid} stroke={color.brand} strokeWidth={1.5} />
            ))}
            <Circle cx={middle} cy={y(need)} r={5} fill={color.brand} stroke={color.plateSolid} strokeWidth={2.5} />
          </Svg>
        )}
        <Txt variant="caption" color={color.labelSecondary} style={styles.goal}>
          {goalTarget(goal, unit)}
        </Txt>
      </View>
      {width > 0 && (
        <View style={styles.days}>
          <Txt variant="caption" color={color.labelSecondary}>
            {day(from, now)}
          </Txt>
          {/* Between the two ends when there's room beside both. */}
          {x(now) > 74 && x(now) < width - 100 && (
            <Txt variant="caption" color={color.labelSecondary} style={[styles.today, { left: x(now) - 30 }]}>
              Today
            </Txt>
          )}
          <Txt variant="caption" color={color.labelSecondary}>
            {day(to, now)}
          </Txt>
        </View>
      )}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  wrap: { gap: space[1] },
  chart: { height: HEIGHT },
  goal: { position: 'absolute', left: 0, top: 4 },
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  today: { position: 'absolute', width: 60, textAlign: 'center' },
}));
