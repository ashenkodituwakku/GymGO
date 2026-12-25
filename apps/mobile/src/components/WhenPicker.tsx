/**
 * A day and a time for a visit: the next two weeks as days to tap, the time
 * a half hour at a time. On the gym's own calendar and clock.
 */

import { ScrollView, StyleSheet, View } from 'react-native';
import { haptic } from '@/lib/haptics';
import { timeLabel } from '@/lib/copy';
import { addDays } from '@/lib/query';
import { color, face, radius, space, themed } from '@/lib/theme';
import { visitDay } from '@/lib/visits';
import { edgeFade } from './edgeFade';
import { Icon } from './Icon';
import { Pressy } from './motion';
import { rubberBand } from './rubberBand';
import { Txt } from './ui';

const DAYS = 14;
const STEP = 30;
const weekday = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-AU', { timeZone: 'UTC', weekday: 'short' });

export function WhenPicker({ today, date, minute, onChange }: { today: string; date: string; minute: number; onChange: (date: string, minute: number) => void }) {
  // A plan made for later than the two weeks still shows its own day.
  const days = Array.from({ length: DAYS }, (_, k) => addDays(today, k));
  if (!days.includes(date)) days.push(date);
  const shift = (by: number) => {
    haptic.select();
    onChange(date, (Math.round((minute + by) / STEP) * STEP + 1440) % 1440);
  };
  return (
    <View style={styles.box}>
      <ScrollView {...rubberBand(edgeFade())} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.days} accessibilityRole="radiogroup" accessibilityLabel="Day">
        {days.map((day) => {
          const on = day === date;
          return (
            <Pressy
              key={day}
              onPress={() => {
                haptic.select();
                onChange(day, minute);
              }}
              role="radio"
              aria-checked={on}
              accessibilityLabel={visitDay(day, today)}
              style={[styles.day, on && styles.dayOn]}
            >
              <Txt variant="caption" color={on ? color.onBrand : color.labelSecondary}>
                {day === today ? 'Today' : weekday(day)}
              </Txt>
              <Txt variant="figure" color={on ? color.onBrand : color.label}>
                {String(Number(day.slice(8)))}
              </Txt>
            </Pressy>
          );
        })}
      </ScrollView>
      <View style={styles.time}>
        <Pressy onPress={() => shift(-STEP)} accessibilityRole="button" accessibilityLabel="Half an hour earlier" style={styles.step}>
          <Icon name="minus" size={18} color={color.brandOnTint} />
        </Pressy>
        <View style={styles.clock} accessible accessibilityLiveRegion="polite" accessibilityLabel={`At ${timeLabel(minute)}`}>
          <Txt variant="title" style={styles.figure}>
            {timeLabel(minute)}
          </Txt>
        </View>
        <Pressy onPress={() => shift(STEP)} accessibilityRole="button" accessibilityLabel="Half an hour later" style={styles.step}>
          <Icon name="plus" size={18} color={color.brandOnTint} />
        </Pressy>
      </View>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  box: { gap: space[3] },
  days: { gap: 6 },
  day: { width: 54, height: 60, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: color.fill },
  dayOn: { backgroundColor: color.brandFill },
  time: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  step: { width: 56, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: color.brandTint },
  clock: { flex: 1, alignItems: 'center' },
  figure: { fontVariant: ['tabular-nums'], ...face('bold') },
}));
