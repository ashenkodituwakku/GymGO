/**
 * Every time you've done one of My workouts, on its page: the weight it
 * moved each time as a chart (tap a point for that day, and Open workout),
 * then each time newest first with how long it took, its sets and its
 * volume, opening that workout. From your own log; nothing when you
 * haven't done it yet.
 */

import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useApp } from '@/lib/app-state';
import { dateLabel } from '@/lib/copy';
import { color, face, radius, shadow, space, themed } from '@/lib/theme';
import { durationLabel, formatWeight, fromKg, setCount, unitFor, volumeKg } from '@/lib/training';
import { useTrainingLog } from '@/lib/useTraining';
import { Icon } from './Icon';
import { Pressable } from './motion';
import { ProgressChart } from './ProgressChart';
import { PrimaryButton, Txt } from './ui';

/** Rows shown before Show all. */
const FIRST = 5;

export function WorkoutHistory({ workoutId }: { workoutId: string }) {
  const { account, prefs } = useApp();
  const log = useTrainingLog(account.token);
  const unit = unitFor(prefs.country);
  const router = useRouter();
  const [all, setAll] = useState(false);
  // Newest first.
  const done = useMemo(
    () => log.sessions.filter((session) => session.workoutId === workoutId).sort((a, b) => Date.parse(b.finishedAt) - Date.parse(a.finishedAt)),
    [log.sessions, workoutId],
  );
  // Oldest first, for the chart: the days it moved some weight.
  const points = useMemo(
    () =>
      [...done]
        .reverse()
        .map((session) => ({ id: session.id, date: session.finishedAt, kg: volumeKg(session) }))
        .filter((point) => point.kg > 0),
    [done],
  );
  if (done.length === 0) return null;
  const open = (id: string) => router.push({ pathname: '/feed/[id]', params: { id } });
  const lifted = (kg: number) => formatWeight(Math.round(fromKg(kg, unit)), unit);
  return (
    <View style={styles.wrap}>
      <Txt variant="eyebrow" color={color.labelSecondary} accessibilityRole="header" level={2} style={styles.section}>
        {`DONE ${done.length} ${done.length === 1 ? 'TIME' : 'TIMES'}`}
      </Txt>
      {points.length >= 2 && (
        <View style={styles.card}>
          <ProgressChart
            points={points.map(({ date, kg }) => ({ date, kg }))}
            unit={unit}
            title="Weight moved"
            onOpen={(index) => {
              const point = points[index];
              if (point) open(point.id);
            }}
          />
        </View>
      )}
      <View style={styles.group}>
        {(all ? done : done.slice(0, FIRST)).map((session, index) => {
          const kg = volumeKg(session);
          const line = [durationLabel(Date.parse(session.finishedAt) - Date.parse(session.startedAt)), `${setCount(session)} ${setCount(session) === 1 ? 'set' : 'sets'}`, ...(kg > 0 ? [lifted(kg)] : [])].join(' · ');
          return (
            <Pressable
              key={session.id}
              onPress={() => open(session.id)}
              accessibilityRole="link"
              accessibilityLabel={`${dateLabel(session.finishedAt, { weekday: 'long', day: 'numeric', month: 'long' })}: ${line}`}
              style={({ pressed }) => [styles.row, index > 0 && styles.rowLine, pressed && { backgroundColor: color.fill }]}
            >
              <View style={styles.flex}>
                <Txt variant="body" style={face('medium')}>
                  {dateLabel(session.finishedAt, { weekday: 'short', day: 'numeric', month: 'short' })}
                </Txt>
                <Txt variant="footnote" color={color.labelSecondary} style={styles.tabular}>
                  {line}
                </Txt>
              </View>
              <Icon name="chevron" size={13} color={color.labelTertiary} />
            </Pressable>
          );
        })}
      </View>
      {!all && done.length > FIRST && <PrimaryButton label={`Show all ${done.length}`} icon="history" tone="quiet" onPress={() => setAll(true)} />}
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    wrap: { gap: space[3] },
    section: { marginTop: space[3], marginLeft: space[4] },
    card: { padding: space[4], borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: color.plate, ...shadow.plate },
    group: { backgroundColor: color.plate, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden', ...shadow.plate },
    row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[4], paddingVertical: space[3] },
    rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.separator },
    flex: { flex: 1, minWidth: 0, gap: 2 },
    tabular: { fontVariant: ['tabular-nums'] },
  }),
);
