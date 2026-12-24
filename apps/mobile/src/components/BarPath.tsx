/**
 * The line the weight took on each rep (Pro, lib/barPath.ts): one column a
 * rep, all to the same scale, against a plumb line from where it started.
 * Solid on the way up, lighter on the way down, as the bars above it are.
 * The camera draws them in one after the other, once.
 */

import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedProps, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Line, Path } from 'react-native-svg';
import { about, pathNote, type RepPath } from '@/lib/barPath';
import { alpha } from '@/lib/looks';
import { color, radius, shadow, space, themed } from '@/lib/theme';
import { edgeFade } from './edgeFade';
import { EASE_IN_OUT } from './motion';
import { rubberBand } from './rubberBand';
import { Txt } from './ui';

const TALL = 150;
const PAD = 8;
const COLUMN = 52;

const Stroke = Animated.createAnimatedComponent(Path);

/** Through every point, bending rather than turning at each: a slow phone sees only a few to a rep. */
function curve(points: ReadonlyArray<[number, number]>): string {
  const at = (k: number) => points[Math.max(0, Math.min(points.length - 1, k))]!;
  const n = (value: number) => value.toFixed(1);
  return points
    .map(([x, y], k) => {
      if (k === 0) return `M ${n(x)} ${n(y)}`;
      const [a, b, d] = [at(k - 2), at(k - 1), at(k + 1)];
      return `C ${n(b[0] + (x - a[0]) / 6)} ${n(b[1] + (y - a[1]) / 6)} ${n(x - (d[0] - b[0]) / 6)} ${n(y - (d[1] - b[1]) / 6)} ${n(x)} ${n(y)}`;
    })
    .join(' ');
}

/** One piece of the path, drawn from its start to its end. */
function Drawn({ points, ink, width, delay, ms }: { points: Array<[number, number]>; ink: string; width: number; delay: number; ms: number }) {
  const [d, long] = useMemo(() => {
    let length = 0;
    for (let k = 1; k < points.length; k += 1) length += Math.hypot(points[k]![0] - points[k - 1]![0], points[k]![1] - points[k - 1]![1]);
    return [curve(points), Math.max(1, length)] as const;
  }, [points]);
  const drawn = useSharedValue(0);
  useEffect(() => {
    drawn.value = withDelay(delay, withTiming(1, { duration: ms, easing: EASE_IN_OUT, reduceMotion: ReduceMotion.System }), ReduceMotion.System);
  }, [drawn, delay, ms]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: long * 1.1 * (1 - drawn.value), strokeOpacity: drawn.value > 0.001 ? 1 : 0 }));
  if (points.length < 2) return null;
  return <Stroke animatedProps={props} d={d} fill="none" stroke={ink} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${long * 1.1} ${long * 1.1 + 4}`} />;
}

export function BarPath({ paths, liftFirst, thing, inches }: { paths: Array<RepPath | null>; inches: boolean; /** Whether a rep starts with the way up. */ liftFirst: boolean; /** "bar path", or "path" with dumbbells. */ thing: string }) {
  const [room, setRoom] = useState(0);
  const seen = paths.filter((path): path is RepPath => path !== null);
  const note = useMemo(() => pathNote(paths, inches), [paths, inches]);
  if (seen.length === 0)
    return (
      <View style={styles.card}>
        <Txt variant="headline" accessibilityRole="header" level={2}>
          Your {thing}
        </Txt>
        <Txt variant="subhead" color={color.labelSecondary}>
          The camera lost sight of it. Stand side-on, with your near arm in clear view, and it draws the line the weight takes.
        </Txt>
      </View>
    );
  const mean = (of: (path: RepPath) => number) => seen.reduce((sum, path) => sum + of(path), 0) / seen.length;
  const tallest = Math.max(...seen.map((path) => path.height)) / 100;
  // Each side of the plumb line, the furthest any rep went.
  const wide = Math.max(0.02, ...seen.flatMap((path) => path.points.map((point) => Math.abs(point.x))));
  const column = Math.max(COLUMN, paths.length ? Math.min(84, room / paths.length) : COLUMN);
  const scale = Math.min((TALL - PAD * 2) / tallest, (column / 2 - 6) / wide);
  return (
    <View style={styles.card}>
      <Txt variant="headline" accessibilityRole="header" level={2}>
        Your {thing}
      </Txt>
      <View style={styles.figures}>
        <Figure value={about(mean((path) => path.height), inches)} label="Up and down" />
        <View style={styles.rule} />
        <Figure value={about(mean((path) => path.drift), inches)} label="Across" />
      </View>
      <View onLayout={(event) => setRoom(event.nativeEvent.layout.width)}>
        {room > 0 && (
          <ScrollView {...rubberBand(edgeFade())} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.columns}>
            {paths.map((path, k) => {
              if (!path)
                return (
                  <View key={k} style={[styles.column, { width: column }]} accessible accessibilityLabel={`Rep ${k + 1}: lost sight of it`}>
                    <View style={styles.lost}>
                      <Txt variant="caption" color={color.labelTertiary}>
                        –
                      </Txt>
                    </View>
                    <Txt variant="caption" color={color.labelSecondary}>
                      {k + 1}
                    </Txt>
                  </View>
                );
              const foot = Math.min(...path.points.map((point) => point.y));
              const put = path.points.map((point): [number, number] => [column / 2 + point.x * scale, TALL - PAD - (point.y - foot) * scale]);
              const [first, second] = [put.slice(0, path.turn + 1), put.slice(path.turn)];
              const [up, down] = [color.brand, alpha(color.brand, 0.42)];
              return (
                <View key={k} style={[styles.column, { width: column }]} accessible accessibilityLabel={`Rep ${k + 1}: ${about(path.height, inches)} up and down, ${about(path.drift, inches)} across`}>
                  <Svg width={column} height={TALL} aria-hidden>
                    <Line x1={column / 2} x2={column / 2} y1={2} y2={TALL - 2} stroke={color.separator} strokeWidth={1} strokeDasharray="2 4" />
                    <Drawn points={first} ink={liftFirst ? up : down} width={3} delay={200 + k * 140} ms={420} />
                    <Drawn points={second} ink={liftFirst ? down : up} width={3} delay={620 + k * 140} ms={420} />
                  </Svg>
                  <Txt variant="caption" color={color.labelSecondary}>
                    {k + 1}
                  </Txt>
                </View>
              );
            })}
          </ScrollView>
        )}
      </View>
      {note && <Txt variant="subhead">{note}</Txt>}
      <Txt variant="footnote" color={color.labelSecondary}>
        Judged from your size in the picture, so it’s a guide. From your side it sees forward and back; from in front, left and right. Most presses drift a little on purpose.
      </Txt>
    </View>
  );
}

function Figure({ value: said, label }: { value: string; label: string }) {
  const value = `${said[0]!.toUpperCase()}${said.slice(1)}`;
  return (
    <View style={styles.figure} accessible accessibilityLabel={`${label}: ${value}`}>
      <Txt variant="figure">{value}</Txt>
      <Txt variant="caption" color={color.labelSecondary} style={styles.centre}>
        {label}
      </Txt>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  card: { backgroundColor: color.plate, borderRadius: radius.xl, borderCurve: 'continuous', padding: space[4], gap: space[3], ...shadow.plate },
  figures: { flexDirection: 'row' },
  figure: { flex: 1, alignItems: 'center', gap: 2 },
  rule: { width: StyleSheet.hairlineWidth, marginVertical: 4, backgroundColor: color.separator },
  columns: { flexGrow: 1, justifyContent: 'center' },
  column: { alignItems: 'center', gap: 4 },
  lost: { height: TALL, alignItems: 'center', justifyContent: 'center' },
  centre: { textAlign: 'center' },
}));
