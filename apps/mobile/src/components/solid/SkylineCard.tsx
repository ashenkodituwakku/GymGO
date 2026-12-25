/**
 * The way into your skyline (app/skyline.tsx), on Progress and the year in
 * review: the year's last four months you could have trained in, drawn small.
 */

import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { Pressable } from '@/components/motion';
import { useThemeVersion } from '@/components/Redrawn';
import { Txt } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import { skyline } from '@/lib/solid/skyline';
import { skylineColours } from '@/lib/solid/skylineColours';
import { color, radius, shadow, space, themed } from '@/lib/theme';
import type { TrainingSession } from '@/lib/training';
import { SkylineFlat } from './SkylineFlat';

export function SkylineCard({ sessions, year = new Date().getFullYear() }: { sessions: readonly TrainingSession[]; year?: number }) {
  const router = useRouter();
  const theme = useThemeVersion();
  const colours = useMemo(skylineColours, [theme]);
  // In a row, whatever the page's width.
  const city = useMemo(() => skyline(sessions, year, 'lifted', new Date(), 12), [sessions, year]);
  const months = useMemo(() => city.months.filter((month) => !month.future).slice(-4), [city]);
  if (city.daysTrained === 0) return null;
  const line = `${city.daysTrained} ${city.daysTrained === 1 ? 'tower' : 'towers'}, one for each day you trained`;
  return (
    <Pressable
      onPress={() => {
        haptic.select();
        router.push({ pathname: '/skyline', params: { year: String(year) } });
      }}
      accessibilityRole="link"
      accessibilityLabel={`Your ${year} skyline: ${line}`}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.8 }]}
    >
      <SkylineFlat city={city} colours={colours} months={months} height={132} />
      <View style={styles.row}>
        <View style={styles.flex}>
          <Txt variant="headline">{`Your ${year} skyline`}</Txt>
          <Txt variant="footnote" color={color.labelSecondary}>
            {line}
          </Txt>
        </View>
        <Icon name="chevron" size={13} color={color.labelTertiary} />
      </View>
    </Pressable>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    card: { gap: space[2], padding: space[4], borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: color.plate, ...shadow.plate },
    row: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
    flex: { flex: 1, minWidth: 0 },
  }),
);
