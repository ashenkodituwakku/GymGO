/**
 * Where your sets went, by group (chest, shoulders, arms, core, legs, back),
 * as a radar: the further out a corner, the more sets that group had. The
 * span before is the dashed outline under it, so a lopsided month shows at a
 * glance. Drawn from Muscle balance's own counts (lib/insights.ts groupSets).
 */

import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Polygon } from 'react-native-svg';
import { alpha } from '@/lib/looks';
import { color } from '@/lib/theme';
import { Txt } from './ui';

/** Wider than tall: the names at the sides need the room. */
const WIDE = 212;
const TALL = 164;
const MIDDLE = { x: WIDE / 2, y: TALL / 2 };
/** The outer ring; the rest is room for the groups' names. */
const RADIUS = 50;
const LABEL_AT = RADIUS + 12;

const sets = (value: number) => (Number.isInteger(value) ? String(value) : value.toFixed(1));

export function MuscleRadar({
  now,
  before,
}: {
  now: ReadonlyArray<{ id: string; label: string; sets: number }>;
  /** The span before, drawn dashed; none when there was no training then. */
  before: ReadonlyArray<{ id: string; sets: number }> | null;
}) {
  const most = Math.max(1, ...now.map((group) => group.sets), ...(before ?? []).map((group) => group.sets));
  // The first group straight up, the rest clockwise.
  const angle = (index: number) => -Math.PI / 2 + (index * 2 * Math.PI) / now.length;
  const at = (index: number, reach: number) => ({ x: MIDDLE.x + Math.cos(angle(index)) * reach, y: MIDDLE.y + Math.sin(angle(index)) * reach });
  const shape = (values: readonly number[]) =>
    values
      .map((value, index) => {
        const point = at(index, Math.max(2, (value / most) * RADIUS));
        return `${point.x.toFixed(1)},${point.y.toFixed(1)}`;
      })
      .join(' ');
  const spoken = `Sets by group: ${now.map((group, index) => `${group.label} ${sets(group.sets)}${before ? ` (${sets(before[index]?.sets ?? 0)} before)` : ''}`).join(', ')}.`;
  return (
    <View style={styles.wrap} accessible accessibilityRole="image" accessibilityLabel={spoken}>
      <Svg width={WIDE} height={TALL}>
        {[0.5, 1].map((ring) => (
          <Polygon key={ring} points={shape(now.map(() => most * ring))} fill="none" stroke={color.separator} strokeWidth={1} />
        ))}
        {now.map((group, index) => {
          const end = at(index, RADIUS);
          return <Line key={group.id} x1={MIDDLE.x} y1={MIDDLE.y} x2={end.x} y2={end.y} stroke={color.separator} strokeWidth={1} />;
        })}
        {before && <Polygon points={shape(before.map((group) => group.sets))} fill="none" stroke={color.labelSecondary} strokeWidth={1.5} strokeDasharray="3 3" />}
        <Polygon points={shape(now.map((group) => group.sets))} fill={alpha(color.brand, 0.22)} stroke={color.brand} strokeWidth={2} strokeLinejoin="round" />
        {now.map((group, index) => {
          const point = at(index, Math.max(2, (group.sets / most) * RADIUS));
          return group.sets > 0 ? <Circle key={group.id} cx={point.x} cy={point.y} r={2.5} fill={color.brand} /> : null;
        })}
      </Svg>
      {/* The groups' names, in the app's own type rather than the drawing's. */}
      {now.map((group, index) => {
        const spot = at(index, LABEL_AT);
        const side = Math.cos(angle(index));
        const place =
          Math.abs(side) < 0.2
            ? { left: spot.x - 40, width: 80, top: Math.sin(angle(index)) < 0 ? spot.y - 12 : spot.y - 4, textAlign: 'center' as const }
            : side > 0
              ? { left: spot.x, top: spot.y - 8 }
              : { right: WIDE - spot.x, top: spot.y - 8, textAlign: 'right' as const };
        return (
          <Txt key={group.id} variant="caption" color={color.labelSecondary} numberOfLines={1} style={[styles.label, place]}>
            {group.label}
          </Txt>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: WIDE, height: TALL },
  label: { position: 'absolute' },
});
