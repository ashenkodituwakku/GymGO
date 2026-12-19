/**
 * A weight over time (your estimated one-rep max, a point per day you
 * trained it; or your body weight): a plain line chart of your own logged
 * numbers. Nothing is smoothed or
 * projected. The weights sit on the gridlines at the right, as in Health.
 * The line is shaded down to the foot in the accent, fading out, and the
 * latest day's point has a soft halo. Tap a point, or drag across the
 * chart, to read any day's value; with `onOpen`, the workout it came from
 * opens from there.
 */

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { PanResponder, Platform, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Polyline, Stop } from 'react-native-svg';
import { chartScale } from '@/lib/chartScale';
import { alpha } from '@/lib/looks';
import { color, space, themed } from '@/lib/theme';
import { formatWeight, fromKg, type WeightUnit } from '@/lib/training';
import { Txt } from './ui';
import { dateLabel } from '@/lib/copy';

const HEIGHT = 170;
const PAD = 10;
/** Room at the right for the gridlines' weights. */
const GUTTER = 58;

export function ProgressChart({
  points,
  unit,
  title = 'Estimated 1-rep max',
  legend = true,
  count,
  format,
  axis,
  lowerBetter = false,
  onOpen,
}: {
  /** A workout's finish time, or a calendar date (YYYY-MM-DD). `kg` is the value: a count when `count` is given. */
  points: Array<{ date: string; kg: number }>;
  unit: WeightUnit;
  /** A count or a length rather than a weight ("reps", "cm"): drawn as it is, to a tenth, never converted to pounds. */
  count?: string;
  /** What's drawn, for its legend and screen readers. */
  title?: string;
  /** The title and change above the chart: off where the card above says them. */
  legend?: boolean;
  /** A value written its own way (a pace, "1:52 /500 m"), drawn as it is, never converted. */
  format?: (value: number) => string;
  /** The gridlines' values, shorter where the title says the rest ("1:52" for a pace per 500 m). */
  axis?: (value: number) => string;
  /** Lower is better (a pace): a fall shows as the good change, and the best is the lowest. */
  lowerBetter?: boolean;
  /** The workout behind a point, opened from its readout ("Open workout"). */
  onOpen?: (index: number) => void;
}) {
  const [width, setWidth] = useState(0);
  // The point being read (a tap, or a drag across the chart), until tapped again or the points change.
  const [picked, setPicked] = useState<number | null>(null);
  useEffect(() => setPicked(null), [points.length, points[0]?.date]);
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const values = points.map((point) => (count || format ? point.kg : fromKg(point.kg, unit)));
  const { base, span } = chartScale(values);
  // Whole numbers, unless the lines are closer together than that; hundredths when they're under a tenth apart (1.86 to 2 mi).
  const places = span >= 4 || format ? 0 : span >= 0.4 ? 1 : 2;
  /** A value as it's written: "102.5 kg", "36 reps", "1.86 mi", "1:52 /500 m". */
  const show = (value: number) => (format ? format(value) : count ? `${Number(value.toFixed(Math.max(1, places)))} ${count}` : formatWeight(value, unit));
  const first = Date.parse(points[0]?.date ?? '');
  const last = Date.parse(points[points.length - 1]?.date ?? '');
  const x = (index: number) => {
    if (points.length === 1) return (width - GUTTER) / 2;
    const at = Date.parse(points[index]!.date);
    return PAD + ((at - first) / Math.max(1, last - first)) * (width - GUTTER - PAD * 2);
  };
  const y = (value: number) => PAD + (1 - (value - base) / span) * (HEIGHT - PAD * 2);
  // The gridlines, top to bottom, and the weight each marks.
  const grid = [0, 0.5, 1].map((share) => ({ at: PAD + share * (HEIGHT - PAD * 2), value: base + span * (1 - share) }));
  const gridLabel = (value: number) => (axis ?? show)(Math.round(value * 10 ** places) / 10 ** places);
  // A time on the phone's clock; a calendar date (a weigh-in) as written.
  const day = (iso: string) => dateLabel(iso);
  // The point nearest a spot across the chart: what a tap or a drag reads.
  const nearest = (at: number) => {
    let best = 0;
    for (let index = 1; index < points.length; index += 1) if (Math.abs(x(index) - at) < Math.abs(x(best) - at)) best = index;
    return best;
  };
  const nearestRef = useRef(nearest);
  nearestRef.current = nearest;
  // When a drag last ended: a browser follows it with a click, which isn't a tap of its own.
  const dragEnded = useRef(0);
  // A drag across (not down: that scrolls the page) reads each point it passes; a tap reads one (below).
  const drag = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, move) => Math.abs(move.dx) > 6 && Math.abs(move.dx) > Math.abs(move.dy) * 1.5,
        onPanResponderGrant: (event) => setPicked(nearestRef.current(event.nativeEvent.locationX)),
        onPanResponderMove: (event) => setPicked(nearestRef.current(event.nativeEvent.locationX)),
        onPanResponderRelease: () => {
          dragEnded.current = Date.now();
        },
        onPanResponderTerminationRequest: () => false,
      }),
    [],
  );
  const reading = picked !== null && picked < points.length ? picked : null;
  // To a tenth, as it's shown: no change reads as that, not a green "+0".
  const change = values.length > 1 ? Math.round((values[values.length - 1]! - values[0]!) * 10) / 10 : 0;

  // What a screen reader hears: the chart's message in words (Apple's charts guidance: summarise the main message),
  // where it starts and ends, the change, and the highest, each with its day.
  // To a tenth, as the change is, so "79.4 to 87 kg" adds up to "up 7.6".
  const round = (value: number) => Math.round(value * 10) / 10;
  const top = values.length ? values.indexOf(lowerBetter ? Math.min(...values) : Math.max(...values)) : -1;
  const better = lowerBetter ? change < 0 : change > 0;
  const spoken =
    values.length === 0
      ? `${title}: nothing logged yet`
      : values.length === 1
        ? `${title}: ${show(round(values[0]!))} on ${day(points[0]!.date)}, the only day so far`
        : `${title}: ${show(round(values[0]!))} on ${day(points[0]!.date)} to ${show(round(values[values.length - 1]!))} on ${day(points[points.length - 1]!.date)}, ${
            change === 0 ? 'no change' : `${change > 0 ? 'up' : 'down'} ${show(Math.abs(change))}`
          }. ${lowerBetter ? 'Best' : 'Highest'} ${show(round(values[top]!))} on ${day(points[top]!.date)}. ${points.length} days.`;
  // The point being read: its value and day, and its workout when there's one to open. It takes the
  // title's row, or the dates' row under a chart with no title, so nothing moves when you tap.
  const readoutRow =
    reading !== null ? (
      <View style={styles.legend} accessibilityLiveRegion="polite">
        <Txt variant="caption" style={styles.readout}>
          {`${show(round(values[reading]!))} on ${day(points[reading]!.date)}`}
        </Txt>
        {onOpen && (
          <Pressable onPress={() => onOpen(reading)} accessibilityRole="link" hitSlop={8}>
            <Txt variant="caption" color={color.brand}>
              Open workout
            </Txt>
          </Pressable>
        )}
      </View>
    ) : null;
  return (
    <View
      style={styles.wrap}
      accessible
      accessibilityLabel={spoken}
    >
      {legend && (readoutRow ?? (
        <View style={styles.legend}>
          <Txt variant="caption" color={color.labelSecondary}>
            {title}
          </Txt>
          {values.length > 1 && (
            <Txt variant="caption" color={change === 0 ? color.labelSecondary : better ? color.goodInk : color.maybeInk}>
              {change === 0 ? `No change since ${day(points[0]!.date)}` : `${change > 0 ? '+' : '−'}${show(Math.abs(change))} since ${day(points[0]!.date)}`}
            </Txt>
          )}
        </View>
      ))}
      <View style={styles.chart} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        {width > 0 && (
          <Svg width={width} height={HEIGHT}>
            <Defs>
              <LinearGradient id={`shade${id}`} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={color.brand} stopOpacity={0.24} />
                <Stop offset="1" stopColor={color.brand} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            {grid.map((line, index) => (
              <Line
                key={line.at}
                x1={0}
                x2={width - GUTTER + space[2]}
                y1={line.at}
                y2={line.at}
                stroke={color.separator}
                strokeWidth={1}
                // The foot solid, the lines above it dashed and quieter.
                strokeDasharray={index === grid.length - 1 ? undefined : '3 5'}
              />
            ))}
            {points.length > 1 && (
              <Path
                d={`M ${x(0)} ${HEIGHT - PAD} ${values.map((value, index) => `L ${x(index)} ${y(value)}`).join(' ')} L ${x(values.length - 1)} ${HEIGHT - PAD} Z`}
                fill={`url(#shade${id})`}
              />
            )}
            {points.length > 1 && (
              <Polyline
                points={values.map((value, index) => `${x(index)},${y(value)}`).join(' ')}
                fill="none"
                stroke={color.brand}
                strokeWidth={2.5}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}
            {values.length > 0 && <Circle cx={x(values.length - 1)} cy={y(values[values.length - 1]!)} r={11} fill={alpha(color.brand, 0.16)} />}
            {values.map((value, index) =>
              index === values.length - 1 ? (
                <Circle key={index} cx={x(index)} cy={y(value)} r={5.5} fill={color.brand} stroke={color.plateSolid} strokeWidth={2.5} />
              ) : (
                <Circle key={index} cx={x(index)} cy={y(value)} r={3.5} fill={color.plateSolid} stroke={color.brand} strokeWidth={2} />
              ),
            )}
            {reading !== null && (
              <>
                <Line x1={x(reading)} x2={x(reading)} y1={PAD / 2} y2={HEIGHT - PAD} stroke={color.labelSecondary} strokeWidth={1} strokeDasharray="2 3" />
                <Circle cx={x(reading)} cy={y(values[reading]!)} r={7} fill={color.brand} stroke={color.plateSolid} strokeWidth={3} />
              </>
            )}
          </Svg>
        )}
        {/* Over the chart, to be tapped or dragged across: it's what the touch lands on, so a spot across it is the chart's own. */}
        {width > 0 && points.length > 0 && (
          <View style={StyleSheet.absoluteFill} {...drag.panHandlers}>
            <Pressable
              style={[StyleSheet.absoluteFill, Platform.OS === 'web' && styles.pointer]}
              onPress={(event) => {
                if (Date.now() - dragEnded.current < 400) return;
                const at = nearest(event.nativeEvent.locationX);
                setPicked(at === reading ? null : at);
              }}
              accessible={false}
              importantForAccessibility="no"
            />
          </View>
        )}
        {width > 0 &&
          grid.map((line) => (
            <Txt key={line.at} variant="caption" color={color.labelSecondary} numberOfLines={1} style={[styles.gridLabel, { top: line.at - 8 }]}>
              {gridLabel(line.value)}
            </Txt>
          ))}
      </View>
      {(!legend && readoutRow) || (
        <View style={[styles.axis, { marginRight: GUTTER }, points.length === 1 && styles.axisSingle]}>
          <Txt variant="caption" color={color.labelSecondary}>
            {points[0] ? day(points[0].date) : ''}
          </Txt>
          {points.length > 1 && (
            <Txt variant="caption" color={color.labelSecondary}>
              {day(points[points.length - 1]!.date)}
            </Txt>
          )}
        </View>
      )}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  wrap: { gap: space[2] },
  legend: { flexDirection: 'row', justifyContent: 'space-between' },
  readout: { fontVariant: ['tabular-nums'] },
  pointer: { cursor: 'pointer' } as object,
  chart: { height: HEIGHT, width: '100%' },
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
  // One day: its date under its point, in the middle.
  axisSingle: { justifyContent: 'center' },
  gridLabel: { position: 'absolute', right: 0, width: GUTTER - space[2], textAlign: 'right', lineHeight: 16 },
}));
