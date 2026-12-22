/** The welcome's stage drawn flat: in the phone apps, and in a browser that can't draw 3D. */

import { StyleSheet, View } from 'react-native';
import Animated, { ReduceMotion, ZoomIn } from 'react-native-reanimated';
import { BarDiagram } from '@/components/BarDiagram';
import { Icon } from '@/components/Icon';
import { activeCities } from '@/lib/places';
import { towerFor, type SetupScene } from '@/lib/solid/setup';
import { color, currentTheme, radius, themed } from '@/lib/theme';
import type { WeightUnit } from '@/lib/training';
import { facing, globeColours } from './globeLook';
import { GlobeFlat } from './GlobeFlat';
import { MarkFlat } from './MarkFlat';
import { MARK_PRO, markFor } from './storyLook';

export function SetupFlat({ scene, height, unit }: { scene: SetupScene; height: number; unit: WeightUnit }) {
  return (
    <View style={[styles.stage, { height }]} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View key={scene.kind} entering={ZoomIn.duration(320).reduceMotion(ReduceMotion.System)} style={styles.full}>
        {scene.kind === 'mark' || scene.kind === 'pro' ? (
          <MarkFlat size={height * 0.7} colours={scene.kind === 'pro' ? MARK_PRO : markFor(currentTheme().scheme)} />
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
