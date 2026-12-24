/**
 * What Focus mode and the guided warm-up share: the athlete doing the move,
 * as big as the screen has room for, and a clock you can read from across
 * the room.
 */

import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';
import { color, face, space, themed } from '@/lib/theme';
import { clockLabel } from '@/lib/training';
import { exerciseById } from '@/lib/workout';
import { ExerciseTile } from './ExerciseGlyph';
import { ProgressRing } from './ProgressRing';
import { Athlete3D, STANDS } from './solid/Athlete3D';
import { Txt } from './ui';

export function StayAwake({ tag }: { tag: string }) {
  useKeepAwake(tag, { suppressDeactivateWarnings: true });
  return null;
}

/** The time now, a few times a second while `on`. */
export function useClock(on: boolean, every = 200): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(timer);
  }, [on, every]);
  return on ? Math.max(now, 0) : Date.now();
}

/** The athlete at the move, leaving `under` points of the screen for the rest of the page. */
export function MoveOnStage({ exerciseId, label, under }: { exerciseId: string; label: string; under: number }) {
  const { height } = useWindowDimensions();
  const exercise = exerciseById(exerciseId);
  const room = Math.round(Math.min(340, height - under));
  // On a small phone the numbers matter more than a picture too small to follow.
  if (!exercise || room < 110) return null;
  const tall = Math.max(150, room);
  if (!STANDS)
    return (
      <View style={[styles.flat, { height: tall }]}>
        <ExerciseTile exerciseId={exerciseId} size={Math.min(200, tall)} moving />
      </View>
    );
  return <Athlete3D key={exerciseId} exerciseId={exercise.id} name={exercise.name} primary={exercise.primary} secondary={exercise.secondary} height={tall} label={label} />;
}

/** A piece for each step, filling as it's done: `shares` from 0 to 1. */
export function Pieces({ shares, at = null, spoken }: { shares: number[]; at?: number | null; spoken: string }) {
  const done = shares.reduce((sum, share) => sum + share, 0) / Math.max(1, shares.length);
  return (
    <View style={styles.pieces} accessible accessibilityRole="progressbar" accessibilityLabel={spoken} accessibilityValue={{ min: 0, max: 100, now: Math.round(done * 100) }}>
      {shares.map((share, index) => (
        <View key={index} style={[styles.piece, index === at && styles.pieceOn]}>
          <View style={[styles.pieceFill, { width: `${share * 100}%` }]} />
        </View>
      ))}
    </View>
  );
}

/** A clock in a ring that drains as the time goes. `children` under the time. */
export function BigClock({ left, total, size: asked = 240, spoken, tint, shown, children }: { left: number; total: number; size?: number; spoken: string; tint?: string; /** In place of the time left. */ shown?: string; children?: ReactNode }) {
  const size = Math.round(Math.min(asked, useWindowDimensions().height * 0.32));
  return (
    <View style={styles.clock} accessible role="timer" accessibilityLabel={spoken}>
      <ProgressRing size={size} stroke={10} progress={total > 0 ? left / total : 0} track={color.fill} tint={tint ?? color.brand}>
        <View style={styles.inside}>
          <Txt variant="largeTitle" style={[styles.time, { fontSize: size * 0.27, lineHeight: size * 0.32 }]} numberOfLines={1}>
            {shown ?? clockLabel(Math.ceil(left))}
          </Txt>
          {children}
        </View>
      </ProgressRing>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  flat: { alignItems: 'center', justifyContent: 'center' },
  pieces: { flexDirection: 'row', gap: 5 },
  piece: { flex: 1, height: 5, borderRadius: 3, backgroundColor: color.fill, overflow: 'hidden' },
  pieceOn: { backgroundColor: color.brandTint },
  pieceFill: { height: 5, borderRadius: 3, backgroundColor: color.brand },
  clock: { alignItems: 'center', paddingVertical: space[2] },
  inside: { alignItems: 'center' },
  time: { ...face('bold'), letterSpacing: -2, fontVariant: ['tabular-nums'] },
}));
