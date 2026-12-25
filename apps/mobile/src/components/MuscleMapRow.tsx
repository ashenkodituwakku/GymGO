/** The way into the muscle map (app/muscles.tsx), as a row on Exercises and Progress. */

import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { haptic } from '@/lib/haptics';
import { color, radius, shadow, space, themed } from '@/lib/theme';
import { Icon } from './Icon';
import { MuscleFigures } from './MuscleFigures';
import { Pressable } from './motion';
import { TURNS } from './solid/Body3D';
import { Txt } from './ui';

export function MuscleMapRow({ detail }: { detail: string }) {
  const router = useRouter();
  const title = TURNS ? 'Muscle map in 3D' : 'Muscle map';
  return (
    <Pressable
      onPress={() => {
        haptic.select();
        router.push('/muscles');
      }}
      accessibilityRole="link"
      accessibilityLabel={`${title}. ${detail}`}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.8 }]}
    >
      <MuscleFigures primary={['chest', 'quadriceps', 'upper-back', 'gluteal']} secondary={['deltoids', 'biceps', 'hamstring', 'calves']} width={30} />
      <View style={styles.flex}>
        <Txt variant="headline">{title}</Txt>
        <Txt variant="footnote" color={color.labelSecondary}>
          {detail}
        </Txt>
      </View>
      <Icon name="chevron" size={13} color={color.labelTertiary} />
    </Pressable>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: space[4], padding: space[4], borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: color.plate, ...shadow.plate },
    flex: { flex: 1, minWidth: 0 },
  }),
);
