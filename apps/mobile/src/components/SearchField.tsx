/**
 * A search field, drawn as iOS draws its own: a soft rounded field with the
 * magnifier, a small grey disc with a cross to clear it, and (on a page's
 * own search) Cancel beside it while you search. Profile's settings search,
 * the exercise library, and the picker that adds or replaces an exercise.
 *
 * Focus shows as the field lifting (the page's card colour and a soft
 * shadow, faded in) and the magnifier darkening, not as a ring inside it:
 * the shared field's ring drew a square inside the rounded field.
 *
 * The motion is one smooth curve, on the UI thread where there is one: as
 * Cancel slides in, its room opens and the field narrows with it, rather
 * than jumping a Cancel's width in one frame; the clear disc scales in and
 * out. With Reduce Motion (the phone's or Appearance's own), it all just
 * changes.
 */

import { forwardRef, useCallback, useEffect, useRef, useState, type ForwardedRef } from 'react';
import { Keyboard, Platform, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type TextInputInstance, type ViewStyle } from 'react-native';
import Animated, { Easing, ReduceMotion, ZoomIn, ZoomOut, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { FIELD_FRAME, color, radius, shadow, space, themed } from '@/lib/theme';
import { haptic } from '@/lib/haptics';
import { Icon } from './Icon';
import { Pressable, useCalm } from './motion';
import { dissolveText } from './craft';
import { Input, Txt } from './ui';

/** iOS's own easing for things settling into place: quick away, gentle to rest. */
const GLIDE = Easing.bezier(0.2, 0, 0, 1);
const CLEAR_IN = ZoomIn.duration(180).easing(GLIDE).reduceMotion(ReduceMotion.System);
const CLEAR_OUT = ZoomOut.duration(120).reduceMotion(ReduceMotion.System);

export interface SearchFieldProps {
  value: string;
  onChange: (text: string) => void;
  placeholder?: string;
  accessibilityLabel: string;
  autoFocus?: boolean;
  /** Cancel beside the field while searching: a page's own search, as iOS has. Not in a picker with its own close. */
  cancel?: boolean;
  /**
   * A key pressed in the field, in a browser, first: return true when it's
   * dealt with (the picker's down arrow into its list, or Escape closing it
   * when nothing's typed). Otherwise Escape clears what's typed.
   */
  onKey?: (key: string) => boolean | void;
  style?: StyleProp<ViewStyle>;
}

export const SearchField = forwardRef(function SearchField(
  { value, onChange, placeholder = 'Search', accessibilityLabel, autoFocus = false, cancel = false, onKey, style }: SearchFieldProps,
  forwarded: ForwardedRef<TextInputInstance>,
) {
  const input = useRef<TextInputInstance | null>(null);
  const setInput = useCallback(
    (node: TextInputInstance | null) => {
      input.current = node;
      if (typeof forwarded === 'function') forwarded(node);
      else if (forwarded) forwarded.current = node;
    },
    [forwarded],
  );
  const [focused, setFocused] = useState(false);
  const calm = useCalm();

  // Cancel's room, opening as it slides in; its width measured once it's drawn.
  const searching = cancel && (focused || value.length > 0);
  const open = useSharedValue(0);
  const [cancelWidth, setCancelWidth] = useState(0);
  useEffect(() => {
    open.value = calm ? (searching ? 1 : 0) : withTiming(searching ? 1 : 0, { duration: 300, easing: GLIDE });
  }, [searching, calm, open]);
  const room = useAnimatedStyle(() => ({ width: open.value * cancelWidth }));
  const slide = useAnimatedStyle(() => ({ opacity: open.value, transform: [{ translateX: (1 - open.value) * 16 }] }));

  const clear = () => {
    // The words dissolve away as the field empties, in a browser.
    dissolveText(input.current);
    onChange('');
    input.current?.focus();
  };
  const stop = () => {
    haptic.select();
    onChange('');
    input.current?.blur();
    Keyboard.dismiss();
  };

  return (
    <View style={[styles.row, style]}>
      {/* The whole field takes a tap, not only the words in it. */}
      <Pressable onPress={() => input.current?.focus()} accessible={false} focusable={false} {...FIELD_FRAME} style={styles.field}>
        <FieldLift on={focused} />
        <Icon name="search" size={16} color={focused ? color.label : color.labelSecondary} />
        <Input
          ref={setInput}
          focusRing={false}
          value={value}
          onChangeText={onChange}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={placeholder}
          accessibilityLabel={accessibilityLabel}
          autoFocus={autoFocus}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          onKeyPress={
            Platform.OS === 'web'
              ? (event) => {
                  const key = event.nativeEvent.key;
                  if (onKey?.(key) === true) return;
                  if (key === 'Escape' && value) {
                    dissolveText(input.current);
                    onChange('');
                  }
                }
              : undefined
          }
          style={styles.input}
        />
        {value.length > 0 && <ClearDisc onPress={clear} />}
      </Pressable>
      {cancel && (
        <Animated.View style={[styles.room, room]} aria-hidden={!searching} importantForAccessibility={searching ? 'auto' : 'no-hide-descendants'}>
          <Animated.View style={[styles.cancel, slide]} onLayout={(event: LayoutChangeEvent) => setCancelWidth(Math.ceil(event.nativeEvent.layout.width))}>
            <Pressable
              onPress={stop}
              disabled={!searching}
              focusable={searching}
              accessibilityRole="button"
              accessibilityLabel="Cancel the search"
              hitSlop={10}
              style={({ pressed }) => [styles.cancelHit, pressed && { opacity: 0.6 }]}
            >
              <Txt variant="body" color={color.brand} numberOfLines={1}>
                Cancel
              </Txt>
            </Pressable>
          </Animated.View>
        </Animated.View>
      )}
    </View>
  );
});

/**
 * A focused field lifting off the page: the card colour and a soft shadow,
 * faded in over the field's own fill. The first child of a field (which has
 * no border, so this covers it exactly); `round` is the field's corners.
 * Explore's search uses it too, as a capsule.
 */
/** iOS's clear button, a small grey disc with a white cross, scaling in and out. Explore's capsule search has it too. */
export function ClearDisc({ onPress }: { onPress: () => void }) {
  return (
    <Animated.View entering={CLEAR_IN} exiting={CLEAR_OUT}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="Clear the search" hitSlop={12} style={({ pressed }) => [styles.clear, pressed && { opacity: 0.6 }]}>
        <Icon name="close" size={9} color={color.plateSolid} weight="bold" />
      </Pressable>
    </Animated.View>
  );
}

export function FieldLift({ on, round = radius.md }: { on: boolean; round?: number }) {
  const calm = useCalm();
  const lift = useSharedValue(0);
  useEffect(() => {
    lift.value = calm ? (on ? 1 : 0) : withTiming(on ? 1 : 0, { duration: on ? 220 : 180, easing: GLIDE });
  }, [on, calm, lift]);
  const faded = useAnimatedStyle(() => ({ opacity: lift.value }));
  return <Animated.View style={[styles.lift, { borderRadius: round }, faded]} pointerEvents="none" />;
}

const styles = themed(() =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center' },
    field: {
      flex: 1,
      minWidth: 0,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      height: 40,
      paddingHorizontal: 11,
      borderRadius: radius.md,
      borderCurve: 'continuous',
      // A clean face with a fine edge, on the page or on a card, as Home's search has.
      backgroundColor: color.plate,
      ...shadow.plate,
    },
    // Focused: lifted off the page, as a card (faded in over the field's own fill).
    lift: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderCurve: 'continuous', backgroundColor: color.plate, ...shadow.plate },
    // Positioned, so in a browser it draws over the lift (an absolute layer draws over plain ones).
    input: { position: 'relative', flex: 1, minWidth: 0, height: 40, fontSize: 17, paddingVertical: 0, color: color.label, borderWidth: 0, backgroundColor: 'transparent' },
    // iOS's clear button: a small grey disc with a white cross.
    clear: { width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: color.labelTertiary },
    // Cancel's room beside the field: none until searching, then as wide as Cancel and the gap before it.
    room: { height: 40, overflow: 'hidden' },
    cancel: { position: 'absolute', left: 0, top: 0, bottom: 0, paddingLeft: space[3], justifyContent: 'center' },
    cancelHit: { minHeight: 40, justifyContent: 'center' },
  }),
);
