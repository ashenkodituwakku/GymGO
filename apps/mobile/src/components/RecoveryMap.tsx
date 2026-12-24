/**
 * On Progress: the recovery map (lib/recovery.ts). The body, front and
 * back, each muscle in a heat colour for how long since you last trained it
 * as a main muscle, from your log (hottest for today); the same as a list underneath, so nothing rests on
 * colour alone. It shows what you've trained, not whether a muscle is
 * recovered: GymGO can't know that.
 */

import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { mix } from '@/lib/looks';
import { BANDS, byDay, recoveryMap, restLine, type RestBand } from '@/lib/recovery';
import { haptic } from '@/lib/haptics';
import { color, currentTheme, face, radius, shadow, space, themed } from '@/lib/theme';
import type { TrainingSession } from '@/lib/training';
import { MUSCLES, type Muscle } from '@/lib/workout';
import { BodyFigure } from './body/BodyFigure';
import { inertFill } from './body/shapes';
import { setBodyGender, useBodyGender } from '@/lib/bodyGender';
import { Pressable } from './motion';
import { TURNS } from './solid/Body3D';
import { Segmented, Txt } from './ui';

const isMuscle = (slug: string): slug is Muscle => MUSCLES.some((muscle) => muscle.id === slug);

/**
 * A heat scale, hottest for today: deep red, then orange, then amber, then
 * a faint warmth for four days or more; muscles never logged stay the
 * body's own grey. Warm colours only: green would read as "ready", which
 * GymGO can't know (the list below says it in words, so nothing rests on
 * colour alone).
 */
export const HEAT = { today: '#E5484D', yesterday: '#F76B15', days: '#F5A524' } as const;
export const heatShade = (band: RestBand) => {
  switch (band) {
    case 'today':
      return HEAT.today;
    case 'yesterday':
      return HEAT.yesterday;
    case 'days':
      return HEAT.days;
    case 'longer':
      return mix(color.bodyIdle, HEAT.days, 0.38);
    case 'never':
      return color.bodyIdle;
  }
};

export function RecoveryMap({ sessions, maxWidth }: { sessions: TrainingSession[]; maxWidth?: number }) {
  const router = useRouter();
  const window = useWindowDimensions();
  const map = useMemo(() => recoveryMap(sessions), [sessions]);
  const byMuscle = useMemo(() => new Map(map.map((rest) => [rest.muscle, rest])), [map]);
  const [picked, setPicked] = useState<Muscle | null>(null);
  const gender = useBodyGender();
  const room = Math.min(maxWidth ?? window.width, 560) - space[4] * 4;
  const figureWidth = Math.max(110, Math.min(200, room / 2));
  const pickedRest = picked ? byMuscle.get(picked) : null;
  return (
    <View style={styles.card}>
      <View>
        <Txt variant="headline">Recovery map</Txt>
        <Txt variant="footnote" color={color.labelSecondary}>
          How long since you last trained each muscle, from your log
        </Txt>
      </View>
      <View style={styles.figures}>
        {(['front', 'back'] as const).map((side) => (
          <BodyFigure
            key={side}
            gender={gender}
            side={side}
            width={figureWidth}
            height={figureWidth * 2}
            fillFor={(slug) => (isMuscle(slug) ? heatShade(byMuscle.get(slug)?.band ?? 'never') : inertFill(slug))}
            // Under the mouse, its own colour lifted, so the heat stays readable.
            hoverFor={(slug) => mix(heatShade(byMuscle.get(slug as Muscle)?.band ?? 'never'), currentTheme().scheme === 'dark' ? '#FFFFFF' : '#000000', 0.14)}
            pickable={isMuscle}
            selected={(slug) => slug === picked}
            labelFor={(slug) => {
              const rest = isMuscle(slug) ? byMuscle.get(slug) : undefined;
              return rest ? restLine(rest) : slug;
            }}
            onPress={(slug) => setPicked(isMuscle(slug) && slug !== picked ? slug : null)}
          />
        ))}
      </View>
      {TURNS && (
        <Pressable
          onPress={() => {
            haptic.select();
            router.push({ pathname: '/muscles', params: picked ? { muscle: picked } : {} });
          }}
          accessibilityRole="link"
          hitSlop={6}
          style={({ pressed }) => [styles.open, pressed && { opacity: 0.7 }]}
        >
          <Txt variant="subhead" color={color.brandOnTint} style={face('semibold')}>
            Open it in 3D
          </Txt>
        </Pressable>
      )}
      {/* The same choice as in the workout builder, kept for both. */}
      <View style={styles.genderSwitch}>
        <Segmented
          options={[
            { value: 'male', label: 'Male' },
            { value: 'female', label: 'Female' },
          ]}
          value={gender}
          onChange={setBodyGender}
        />
      </View>
      {/* Always there, empty until a muscle is picked: a screen reader says a
          live region's change, and may say nothing of one that arrives full. */}
      <Txt variant="subhead" style={[styles.center, !pickedRest && styles.none]} aria-live="polite">
        {pickedRest ? restLine(pickedRest) : ''}
      </Txt>
      <View style={styles.legend} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
        {BANDS.map((band) => (
          <View key={band.id} style={styles.key}>
            <View style={[styles.swatch, { backgroundColor: heatShade(band.id) }]} />
            <Txt variant="caption" color={color.labelSecondary}>
              {band.label}
            </Txt>
          </View>
        ))}
      </View>
      <View style={styles.list}>
        {/* A line a day, with its muscles: one chip each saying the same day over made a column of eight. */}
        {byDay(map).map((day) => (
          <View key={day.days} style={styles.day}>
            <View style={styles.when}>
              <View style={[styles.dot, { backgroundColor: heatShade(day.band) }]} />
              <Txt variant="footnote" color={color.labelSecondary}>
                {day.when}
              </Txt>
            </View>
            <View style={styles.chips}>
              {day.muscles.map((rest) => (
                <Pressable key={rest.muscle} onPress={() => setPicked(rest.muscle === picked ? null : rest.muscle)} accessibilityRole="button" accessibilityLabel={restLine(rest)} style={[styles.chip, rest.muscle === picked && styles.chipOn]}>
                  <Txt variant="footnote" style={face('medium')}>
                    {rest.label}
                  </Txt>
                </Pressable>
              ))}
            </View>
          </View>
        ))}
      </View>
      <Txt variant="caption" color={color.labelSecondary}>
        Based on the main muscles each exercise works. It shows what you’ve trained. Only you can tell whether a muscle has recovered.
      </Txt>
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    card: { backgroundColor: color.plate, borderRadius: radius.lg, borderCurve: 'continuous', padding: space[4], gap: space[3], ...shadow.plate },
    figures: { flexDirection: 'row', justifyContent: 'center', gap: space[2] },
    open: { alignSelf: 'center', minHeight: 40, justifyContent: 'center', paddingHorizontal: space[4], borderRadius: radius.pill, backgroundColor: color.brandTint },
    center: { textAlign: 'center' },
    // Out of the layout while empty, so it adds no gap, but still in the page for its announcement.
    none: { position: 'absolute', width: 1, height: 1, overflow: 'hidden' },
    genderSwitch: { width: 160, alignSelf: 'center' },
    legend: { flexDirection: 'row', flexWrap: 'wrap', gap: space[3], justifyContent: 'center' },
    key: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    swatch: { width: 14, height: 14, borderRadius: 4, borderWidth: StyleSheet.hairlineWidth, borderColor: color.separator },
    list: { gap: space[3] },
    day: { flexDirection: 'row', alignItems: 'flex-start', gap: space[2] },
    when: { width: 104, minHeight: 30, flexDirection: 'row', alignItems: 'center', gap: 6 },
    chips: { flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    chip: { paddingHorizontal: space[3], paddingVertical: 6, borderRadius: radius.pill, backgroundColor: color.fill },
    chipOn: { backgroundColor: color.brandTint },
    dot: { width: 10, height: 10, borderRadius: 5 },
  }),
);
