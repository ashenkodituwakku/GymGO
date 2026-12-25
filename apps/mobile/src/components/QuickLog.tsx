/**
 * Quick log, at the top of a workout: a set typed or said the way it's said
 * in a gym ("bench 80 for 8", "3x5 at 100", "plank 45 seconds") goes
 * straight into the workout, ticked, with the rest that follows (lib/quickLog.ts
 * reads it). Undo puts the workout back as it was, for a few seconds after.
 *
 * On a phone the keyboard's own dictation fills the field; a browser's
 * microphone is built but off for now (lib/listen.ts LISTEN_LIVE). A line it can't read
 * for certain asks, rather than logging a guess.
 */

import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View, type TextInputInstance } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import type { ActiveItem } from '@/lib/activeSession';
import { haptic } from '@/lib/haptics';
import { canListen, listen, type ListenTrouble } from '@/lib/listen';
import { quickLog, type QuickLogged } from '@/lib/quickLog';
import { FIELD_FRAME, color, face, radius, space, themed } from '@/lib/theme';
import type { WeightUnit } from '@/lib/training';
import { Icon } from './Icon';
import { Pressable } from './motion';
import { FieldLift } from './SearchField';
import { Input, LiveLine, Txt } from './ui';

/** How long Undo stays after a set is logged. */
const UNDO_FOR = 8000;
const SHOW = FadeIn.duration(180).reduceMotion(ReduceMotion.System);
const HIDE = FadeOut.duration(140).reduceMotion(ReduceMotion.System);

const TROUBLE: Record<ListenTrouble, string> = {
  blocked: 'The microphone is off for GymGO in this browser. Type the set instead.',
  silence: 'Didn’t hear a set. Try again, or type it.',
  other: 'Couldn’t listen just now. Type the set instead.',
};

type Shown =
  { kind: 'logged'; said: string; before: readonly ActiveItem[]; after: readonly ActiveItem[] } | { kind: 'problem'; text: string } | { kind: 'listening' } | null;

export function QuickLog({
  items,
  unit,
  restDefault,
  onLog,
  onUndo,
}: {
  items: readonly ActiveItem[];
  unit: WeightUnit;
  restDefault: number | null;
  /** The workout with the sets logged, and where they went (for the rest that follows). */
  onLog: (logged: QuickLogged) => void;
  /** The workout as it was before the last log. */
  onUndo: (items: readonly ActiveItem[]) => void;
}) {
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState<Shown>(null);
  const [listening, setListening] = useState(false);
  const stopListening = useRef<(() => void) | null>(null);
  const input = useRef<TextInputInstance | null>(null);
  const mic = canListen();

  // Undo goes after a while, or once the workout's changed some other way since.
  useEffect(() => {
    if (shown?.kind !== 'logged') return;
    if (items !== shown.after) {
      setShown(null);
      return;
    }
    const timer = setTimeout(() => setShown((now) => (now === shown ? null : now)), UNDO_FOR);
    return () => clearTimeout(timer);
  }, [shown, items]);
  // Listening ends with the page.
  useEffect(() => () => stopListening.current?.(), []);

  const log = (line: string) => {
    const result = quickLog(line, items, unit, { restDefault });
    if ('problem' in result) {
      haptic.warn();
      setShown({ kind: 'problem', text: result.problem });
      return;
    }
    haptic.success();
    setText('');
    setShown({ kind: 'logged', said: result.said, before: items, after: result.items });
    onLog(result);
  };

  const hear = () => {
    if (listening) {
      stopListening.current?.();
      return;
    }
    haptic.select();
    setShown({ kind: 'listening' });
    setListening(true);
    stopListening.current = listen({
      onWords: (words) => setText(words),
      onDone: (words) => {
        setText(words);
        log(words);
      },
      onTrouble: (trouble) => {
        haptic.warn();
        setShown({ kind: 'problem', text: TROUBLE[trouble] });
      },
      onEnd: () => {
        setListening(false);
        stopListening.current = null;
        setShown((now) => (now?.kind === 'listening' ? null : now));
      },
    });
  };

  const undo = () => {
    if (shown?.kind !== 'logged') return;
    haptic.select();
    onUndo(shown.before);
    setShown(null);
  };

  const ready = text.trim().length > 0;
  return (
    <View style={styles.wrap}>
      <Pressable onPress={() => input.current?.focus()} accessible={false} focusable={false} {...FIELD_FRAME} style={styles.field}>
        <FieldLift on={focused} round={radius.lg} />
        <Icon name={listening ? 'mic' : 'pencil'} size={16} color={listening ? color.brand : focused ? color.label : color.labelSecondary} />
        <Input
          ref={input}
          focusRing={false}
          value={text}
          onChangeText={(next) => {
            setText(next);
            if (shown?.kind === 'problem') setShown(null);
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onSubmitEditing={() => ready && log(text)}
          placeholder={listening ? 'Listening…' : 'Log “bench 80 for 8”'}
          placeholderTextColor={color.labelTertiary}
          accessibilityLabel="Log a set by typing or saying it, like bench 80 for 8, or squat 3 by 5 at 100"
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="done"
          enterKeyHint="done"
          maxLength={160}
          style={styles.input}
        />
        {mic && (
          <Pressable
            onPress={hear}
            accessibilityRole="button"
            accessibilityLabel={listening ? 'Stop listening' : 'Say a set'}
            accessibilityHint="Your browser turns what you say into words"
            aria-pressed={listening}
            hitSlop={6}
            style={({ pressed, hovered }) => [styles.round, listening && styles.roundOn, hovered && { opacity: 0.85 }, pressed && { opacity: 0.6 }]}
          >
            <Icon name="mic" size={16} color={listening ? color.onBrand : color.brandOnTint} />
          </Pressable>
        )}
        {ready && !listening && (
          <Animated.View entering={SHOW} exiting={HIDE}>
            <Pressable
              onPress={() => log(text)}
              accessibilityRole="button"
              accessibilityLabel="Log it"
              hitSlop={6}
              style={({ pressed }) => [styles.round, styles.roundOn, pressed && { opacity: 0.7 }]}
            >
              <Icon name="send" size={16} color={color.onBrand} weight="bold" />
            </Pressable>
          </Animated.View>
        )}
      </Pressable>
      <LiveLine>
        {shown?.kind === 'logged' ? (
          <Animated.View entering={SHOW} exiting={HIDE} style={styles.line}>
            <Icon name="done" size={14} color={color.goodInk} />
            <Txt variant="footnote" color={color.label} style={styles.flex} numberOfLines={2}>
              {shown.said}
            </Txt>
            <Pressable
              onPress={undo}
              accessibilityRole="button"
              accessibilityLabel={`Undo logging ${shown.said}`}
              hitSlop={8}
              style={({ pressed }) => [styles.undo, pressed && { opacity: 0.6 }]}
            >
              <Txt variant="footnote" color={color.brandOnTint} style={face('semibold')}>
                Undo
              </Txt>
            </Pressable>
          </Animated.View>
        ) : shown?.kind === 'problem' ? (
          <Animated.View entering={SHOW} exiting={HIDE} style={styles.line}>
            <Icon name="warning" size={14} color={color.dangerInk} />
            <Txt variant="footnote" color={color.dangerInk} style={styles.flex}>
              {shown.text}
            </Txt>
          </Animated.View>
        ) : listening ? (
          <Txt variant="caption" color={color.labelSecondary} style={styles.hint}>
            Your browser listens and turns it into words.
          </Txt>
        ) : focused && !text ? (
          <Txt variant="caption" color={color.labelSecondary} style={styles.hint}>
            {`“squat 3x5 at 100”, “pull ups 10 8 8”, “plank 45 seconds”${Platform.OS === 'web' ? '' : '. The keyboard’s microphone works here too'}.`}
          </Txt>
        ) : null}
      </LiveLine>
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    wrap: { gap: space[2] },
    field: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space[2],
      minHeight: 46,
      paddingLeft: space[3],
      paddingRight: 6,
      borderRadius: radius.lg,
      borderCurve: 'continuous',
      backgroundColor: color.fill,
    },
    input: {
      position: 'relative',
      flex: 1,
      minWidth: 0,
      height: 44,
      fontSize: 16,
      paddingVertical: 0,
      color: color.label,
      borderWidth: 0,
      backgroundColor: 'transparent',
    },
    round: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: color.brandTint },
    roundOn: { backgroundColor: color.brand },
    line: { flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: space[1] },
    flex: { flex: 1, minWidth: 0 },
    undo: { paddingHorizontal: space[2], paddingVertical: 4, borderRadius: radius.pill, backgroundColor: color.brandTint },
    hint: { paddingHorizontal: space[1] },
  }),
);
