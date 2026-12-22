/** The welcome's stage drawn flat: in the phone apps, and in a browser that can't draw 3D. */

import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import Animated, { ReduceMotion, ZoomIn } from 'react-native-reanimated';
import { BarDiagram } from '@/components/BarDiagram';
import { Icon } from '@/components/Icon';
import { Txt } from '@/components/ui';
import { activeCities } from '@/lib/places';
import { LOGO_OUTLINE } from '@/lib/solid/logoOutline';
import { BLANK, ENAMEL, METAL_COLOURS } from '@/lib/solid/medal';
import { towerFor, type SetupScene } from '@/lib/solid/setup';
import { color, face, radius, themed } from '@/lib/theme';
import type { WeightUnit } from '@/lib/training';
import { facing, globeColours } from './globeLook';
import { GlobeFlat } from './GlobeFlat';

const logo = (size: number, y: number) => `M${LOGO_OUTLINE.map(([a, b]) => `${(50 + a * size).toFixed(1)} ${(y - b * size).toFixed(1)}`).join('L')}Z`;
const [LARGE, SMALL] = [logo(52, 50), logo(34, 36)];

export function SetupFlat({ scene, height, unit }: { scene: SetupScene; height: number; unit: WeightUnit }) {
  return (
    <View style={[styles.stage, { height }]} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View key={scene.kind} entering={ZoomIn.duration(320).reduceMotion(ReduceMotion.System)} style={styles.full}>
        {scene.kind === 'coin' ? (
          <Coin promise={scene.promise} size={height * 0.8} />
        ) : scene.kind === 'globe' ? (
          <GlobeFlat cities={GLOBE} picked={null} home={facing(scene.country)} height={height} colours={globeColours()} />
        ) : scene.kind === 'bar' ? (
          <BarDiagram plates={scene.plates} unit={unit} />
        ) : scene.kind === 'kit' ? (
          <View style={styles.kit}>
            <Icon name={scene.dumbbells ? 'workout' : 'home'} size={56} color={color.brand} />
          </View>
        ) : (
          <View style={styles.week}>
            {scene.days.map((on, day) => (
              <View key={day} style={[styles.tower, { height: on ? (towerFor(scene.minutes) / towerFor(90)) * height * 0.7 : 6 }, on && styles.towerOn]} />
            ))}
          </View>
        )}
      </Animated.View>
    </View>
  );
}

const GLOBE = activeCities().map(({ id, name, centre }) => ({ id, name, centre, gyms: 1, visited: false }));

function Coin({ promise, size }: { promise: Extract<SetupScene, { kind: 'coin' }>['promise']; size: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const blank = promise && !promise.struck;
  const { metal, deep, light } = blank ? BLANK : promise ? METAL_COLOURS.gold : METAL_COLOURS.silver;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: 'absolute' }}>
        <Defs>
          <LinearGradient id={`c${id}`} x1="0.15" y1="0" x2="0.85" y2="1">
            <Stop offset="0" stopColor={light} />
            <Stop offset="0.5" stopColor={metal} />
            <Stop offset="1" stopColor={deep} />
          </LinearGradient>
          <LinearGradient id={`e${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={blank ? '#55585F' : ENAMEL[0]} />
            <Stop offset="1" stopColor={blank ? '#3F4248' : ENAMEL[1]} />
          </LinearGradient>
        </Defs>
        <Circle cx={50} cy={50} r={48} fill={`url(#c${id})`} />
        <Circle cx={50} cy={50} r={40} fill={metal} stroke={deep} strokeOpacity={0.35} />
        <Path d={promise ? SMALL : LARGE} fill={`url(#e${id})`} />
        {!promise && <Rect x={0} y={0} width={0} height={0} />}
      </Svg>
      {promise && (
        <View style={{ marginTop: size * 0.42, alignItems: 'center' }}>
          <Txt variant="title2" color={deep} style={[face('bold'), { fontSize: size * 0.15, lineHeight: size * 0.17 }]}>
            {promise.days}
          </Txt>
          <Txt variant="caption" color={deep} style={[face('bold'), { fontSize: size * 0.045, lineHeight: size * 0.07 }]}>
            {promise.days === 1 ? 'DAY A WEEK' : 'DAYS A WEEK'}
          </Txt>
        </View>
      )}
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    stage: { alignSelf: 'stretch', justifyContent: 'center' },
    full: { alignItems: 'center', justifyContent: 'center' },
    kit: { width: 120, height: 120, borderRadius: 60, alignItems: 'center', justifyContent: 'center', backgroundColor: color.brandWash },
    week: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
    tower: { width: 30, borderRadius: radius.sm, backgroundColor: color.fillStrong },
    towerOn: { backgroundColor: color.brand },
  }),
);
