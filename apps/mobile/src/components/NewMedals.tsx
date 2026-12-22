/**
 * The medals a workout just earned (lib/medals.ts), on its finish screen:
 * each opens Your medals at it. Nothing for a workout that earned none.
 */

import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Icon } from '@/components/Icon';
import { POP_IN, Pressable } from '@/components/motion';
import { MedalFlat } from '@/components/solid/MedalFlat';
import { Txt } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import { medalsFrom } from '@/lib/medals';
import { color, radius, shadow, space, themed } from '@/lib/theme';
import type { TrainingSession } from '@/lib/training';
import { useTrainingLog } from '@/lib/useTraining';

export function NewMedals({ session, token }: { session: TrainingSession; token: string | null }) {
  const router = useRouter();
  const { sessions, status } = useTrainingLog(token);
  // The log may not have taken this workout in yet.
  const medals = useMemo(() => medalsFrom(sessions.some((each) => each.id === session.id) ? sessions : [...sessions, session], session.id), [sessions, session]);
  // Until the rest of the log is here, every medal would look new.
  if (status !== 'ready' || medals.length === 0) return null;
  return (
    <View style={styles.card}>
      {medals.map((medal, index) => (
        <Pressable
          key={medal.id}
          onPress={() => {
            haptic.select();
            router.push({ pathname: '/medals', params: { m: medal.id } });
          }}
          accessibilityRole="link"
          accessibilityLabel={`New medal: ${medal.name}. See it`}
          style={({ pressed }) => [styles.row, index > 0 && styles.line, pressed && { opacity: 0.7 }]}
        >
          {/* A slot of its own size: in a browser an entrance can be lifted out of the page's flow, under the words. */}
          <View style={styles.slot}>
            <Animated.View entering={POP_IN}>
              <MedalFlat medal={medal} size={56} />
            </Animated.View>
          </View>
          <View style={styles.flex}>
            <Txt variant="footnote" color={color.labelSecondary}>
              New medal
            </Txt>
            <Txt variant="headline">{medal.name}</Txt>
          </View>
          <Icon name="chevron" size={12} color={color.labelTertiary} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    card: { alignSelf: 'stretch', paddingHorizontal: space[4], borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: color.plate, ...shadow.plate },
    row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3] },
    line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.separator },
    slot: { width: 56, height: 56 },
    flex: { flex: 1, minWidth: 0 },
  }),
);
