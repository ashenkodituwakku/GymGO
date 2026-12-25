/**
 * How to do an exercise, over the workout you're in rather than on a page of
 * its own: GymGO's athlete doing it in 3D, its cue, what it works and what
 * your plan says. Where there's no 3D (HowToTile), the exercise's page opens
 * instead.
 *
 * Done, a tap outside it or Escape closes it, and you're where you were.
 */

import { useCallback, useEffect, useRef } from 'react';
import { Modal, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDialogName } from '@/lib/dialogName';
import { color, radius, space, themed } from '@/lib/theme';
import { muscleLabel, type Exercise } from '@/lib/workout';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Backdrop } from './Backdrop';
import { ARRIVE, LEAVE, useCalm } from './motion';
import { SHEET_SIDE } from './SheetBackground';
import { Athlete3D } from './solid/Athlete3D';
import { PrimaryButton, Txt } from './ui';

export function HowToSheet({ exercise, plan, onPage, onClose }: { exercise: Exercise; plan?: string; onPage?: () => void; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const calm = useCalm();
  const shown = useSharedValue(0);
  const leaving = useRef(false);
  useEffect(() => {
    shown.value = calm ? 1 : withTiming(1, ARRIVE);
  }, [shown, calm]);
  const leave = useCallback(
    (then: () => void) => {
      if (leaving.current) return;
      leaving.current = true;
      if (calm) return then();
      shown.value = withTiming(0, LEAVE, (finished) => {
        if (finished) runOnJS(then)();
      });
    },
    [shown, calm],
  );
  const close = () => leave(onClose);
  const dialogName = useDialogName(`How to do ${exercise.name}`);
  const dim = useAnimatedStyle(() => ({ opacity: shown.value }));
  const rise = useAnimatedStyle(() => ({ opacity: Math.min(1, shown.value * 1.6), transform: [{ translateY: (1 - shown.value) * 48 }] }));
  const works = [
    exercise.primary.length ? `Works ${list(exercise.primary)}` : '',
    exercise.secondary.length ? `${exercise.primary.length ? 'with help from' : 'Works'} ${list(exercise.secondary)}` : '',
  ].filter(Boolean).join(', ');
  return (
    <Modal visible transparent animationType="none" onRequestClose={close}>
      {/* A pop-up is a window of its own on Android: turning the athlete with a finger needs this inside it. */}
      <GestureHandlerRootView style={styles.fill}>
      <View style={styles.root} ref={dialogName}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.dim, dim]}>
          <Backdrop style={StyleSheet.absoluteFill} onPress={close} />
        </Animated.View>
        <Animated.View style={[styles.column, { paddingBottom: insets.bottom + space[2], maxHeight: screen.height - insets.top - space[6] }, rise]} accessibilityViewIsModal>
          <ScrollView style={styles.sheet} contentContainerStyle={styles.content}>
            <View>
              <Txt variant="title2" accessibilityRole="header" level={2}>
                {exercise.name}
              </Txt>
              {plan ? (
                <Txt variant="subhead" color={color.labelSecondary}>
                  {plan}
                </Txt>
              ) : null}
            </View>
            <Athlete3D
              exerciseId={exercise.id}
              name={exercise.name}
              primary={exercise.primary}
              secondary={exercise.secondary}
              // Whatever the words and buttons leave on a short screen.
              height={Math.max(180, Math.min(330, screen.height - 420))}
              label={exercise.own ? 'Your own exercise' : exercise.cardio ? 'Conditioning' : exercise.compound ? 'Compound' : 'Isolation'}
            />
            {exercise.cue ? <Txt variant="headline">{exercise.cue}</Txt> : null}
            {works ? (
              <Txt variant="footnote" color={color.labelSecondary}>
                {`${works}.`}
              </Txt>
            ) : null}
            <PrimaryButton label="Done" onPress={close} />
            {onPage && <PrimaryButton label="History and records" tone="quiet" onPress={() => leave(() => { onClose(); onPage(); })} />}
          </ScrollView>
        </Animated.View>
      </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const list = (muscles: Exercise['primary']) => {
  const names = muscles.map((muscle) => muscleLabel(muscle).toLowerCase());
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
};

const styles = themed(() => StyleSheet.create({
  fill: { flex: 1 },
  root: { flex: 1, justifyContent: 'flex-end' },
  dim: { backgroundColor: 'rgba(0, 0, 0, 0.4)' },
  column: { width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: SHEET_SIDE },
  sheet: { flexShrink: 1, backgroundColor: color.card, borderRadius: radius.xl, borderCurve: 'continuous', overflow: 'hidden' },
  content: { padding: space[4], gap: space[3] },
}));
