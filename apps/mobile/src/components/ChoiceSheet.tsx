/**
 * A short list to pick one from, rising from the foot of the screen as
 * iPhone's action sheet does, with a check on the one that's on. For the
 * sort order on Android and in a browser, where tapping the order used to
 * step it along one at a time (four taps to see them all); iPhone shows
 * Apple's own sheet.
 *
 * Cancel, a tap outside it, Android's back gesture or Escape closes it.
 * A screen reader hears each choice as a radio button, and which is on.
 *
 * It can also hold actions (an exercise's menu, Remove set): buttons in a
 * group of their own, a destructive one in red. With no choices, it's a
 * menu of actions alone.
 *
 * `grow`, on a wide screen in a browser: a small menu growing out of the
 * button that opened it (Explore's sort chip), as a computer's menus do,
 * rather than a phone's sheet from the foot of the window. A click outside
 * or Escape closes it; there's no Cancel to reach for.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { ActionSheetIOS, Modal, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Backdrop } from './Backdrop';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDialogName } from '@/lib/dialogName';
import { haptic } from '@/lib/haptics';
import { HIT, color, face, radius, shadow, space, themed } from '@/lib/theme';
import { DrawnCheck, pressedRect } from './craft';
import { ARRIVE, LEAVE, useCalm } from './motion';
import { SHEET_SIDE } from './SheetBackground';
import { SteadyTxt, Txt } from './ui';

/** A button in the sheet: what it does, and whether it destroys something (shown in red). */
export interface SheetAction<A extends string> {
  key: A;
  label: string;
  destructive?: boolean;
}

/**
 * iPhone: a menu of actions as Apple's own action sheet. Returns false
 * elsewhere, where GymGO's sheet (ChoiceSheet with `actions`) is shown.
 */
export function askActionsNatively<A extends string>(title: string, actions: ReadonlyArray<SheetAction<A>>, onPick: (key: A) => void, message?: string): boolean {
  if (Platform.OS !== 'ios') return false;
  const destructive = actions.findIndex((action) => action.destructive);
  ActionSheetIOS.showActionSheetWithOptions(
    {
      title,
      ...(message ? { message } : {}),
      options: [...actions.map((action) => action.label), 'Cancel'],
      cancelButtonIndex: actions.length,
      ...(destructive >= 0 ? { destructiveButtonIndex: destructive } : {}),
      tintColor: color.brand,
    },
    (chosen) => {
      const action = actions[chosen];
      if (action) onPick(action.key);
    },
  );
  return true;
}

export function ChoiceSheet<K extends string, A extends string = never>({
  title,
  message,
  options = [],
  selected,
  onPick,
  actions = [],
  onAction,
  onClose,
  grow = false,
}: {
  title: string;
  /** A line under the title, as iPhone's sheet has: what the choice does. */
  message?: string;
  options?: ReadonlyArray<{ key: K; label: string }>;
  selected?: K;
  onPick?: (key: K) => void;
  /** Buttons below the choices (or alone, as a menu). */
  actions?: ReadonlyArray<SheetAction<A>>;
  onAction?: (key: A) => void;
  onClose: () => void;
  /** On a wide screen in a browser, a menu growing out of the button that opened it. */
  grow?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const calm = useCalm();
  // The button it grows from, found as it opens: only on a wide screen, where a menu beside the button suits.
  const [from] = useState(() => (grow && Platform.OS === 'web' && screen.width >= MENU_SCREEN ? pressedRect() : null));
  const shown = useSharedValue(0);
  const leaving = useRef(false);
  useEffect(() => {
    shown.value = calm ? 1 : withTiming(1, ARRIVE);
  }, [shown, calm]);

  /** Slides away, then hands over: the choice made, or none. */
  const leave = useCallback(
    (then: () => void) => {
      if (leaving.current) return;
      leaving.current = true;
      if (calm) {
        then();
        return;
      }
      shown.value = withTiming(0, LEAVE, (finished) => {
        if (finished) runOnJS(then)();
      });
    },
    [shown, calm],
  );
  const close = () => leave(onClose);
  const pick = (key: K) => {
    haptic.select();
    leave(() => {
      if (key !== selected) onPick?.(key);
      onClose();
    });
  };
  const act = (key: A) => {
    haptic.select();
    leave(() => {
      onAction?.(key);
      onClose();
    });
  };
  const heading = (
    <View style={styles.title}>
      <Txt variant="footnote" color={color.labelSecondary} style={[styles.center, !!message && face('semibold')]}>
        {title}
      </Txt>
      {!!message && (
        <Txt variant="footnote" color={color.labelSecondary} style={styles.center}>
          {message}
        </Txt>
      )}
    </View>
  );

  const dialogName = useDialogName(title);
  const dim = useAnimatedStyle(() => ({ opacity: shown.value }));
  const rise = useAnimatedStyle(() => ({ opacity: Math.min(1, shown.value * 1.6), transform: [{ translateY: (1 - shown.value) * 48 }] }));
  // The menu growing out of its button: from a sliver the button's size to full, its rows coming in just after.
  const below = from ? from.y + from.height + MENU_GAP + menuHeight(options.length, actions.length) <= screen.height - MENU_EDGE : true;
  const growing = useAnimatedStyle(() => ({
    opacity: Math.min(1, shown.value * 2.5),
    transform: [{ scaleX: 0.55 + 0.45 * shown.value }, { scaleY: 0.25 + 0.75 * shown.value }],
  }));
  const settling = useAnimatedStyle(() => ({ opacity: Math.max(0, (shown.value - 0.35) / 0.65) }));

  if (from) {
    const left = Math.max(MENU_EDGE, Math.min(from.x, screen.width - MENU_WIDTH - MENU_EDGE));
    const place = below ? { top: from.y + from.height + MENU_GAP } : { bottom: screen.height - from.y + MENU_GAP };
    return (
      <Modal visible transparent animationType="none" onRequestClose={close}>
        <View style={StyleSheet.absoluteFill} ref={dialogName}>
          <Backdrop style={StyleSheet.absoluteFill} onPress={close} />
          <Animated.View
            style={[styles.menu, { left, width: MENU_WIDTH, transformOrigin: `${Math.max(0, from.x - left + Math.min(from.width, MENU_WIDTH) / 2)}px ${below ? '0%' : '100%'}` }, place, growing]}
            accessibilityViewIsModal
          >
            <Animated.View style={settling}>
              {options.length > 0 && (
                <View role="radiogroup" accessibilityLabel={title}>
                  <Txt variant="caption" color={color.labelSecondary} style={styles.menuTitle}>
                    {title}
                  </Txt>
                  {options.map((option) => {
                    const on = option.key === selected;
                    return (
                      <Pressable
                        key={option.key}
                        onPress={() => pick(option.key)}
                        accessibilityRole="radio"
                        aria-checked={on}
                        accessibilityLabel={option.label}
                        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.menuRow, (pressed || hovered) && styles.pressed]}
                      >
                        <SteadyTxt on={on} variant="callout" color={on ? color.brand : color.label} boxStyle={styles.label}>
                          {option.label}
                        </SteadyTxt>
                        {on ? <DrawnCheck size={15} color={color.brandOnTint} /> : null}
                      </Pressable>
                    );
                  })}
                </View>
              )}
              {actions.length > 0 && (
                <View role="group" accessibilityLabel={options.length > 0 ? undefined : title}>
                  {options.length > 0 ? <View style={styles.rule} /> : (
                    <Txt variant="caption" color={color.labelSecondary} style={styles.menuTitle}>
                      {title}
                    </Txt>
                  )}
                  {actions.map((action) => (
                    <Pressable
                      key={action.key}
                      onPress={() => act(action.key)}
                      accessibilityRole="button"
                      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.menuRow, (pressed || hovered) && styles.pressed]}
                    >
                      <Txt variant="callout" color={action.destructive ? color.dangerInk : color.label}>
                        {action.label}
                      </Txt>
                    </Pressable>
                  ))}
                </View>
              )}
            </Animated.View>
          </Animated.View>
        </View>
      </Modal>
    );
  }

  return (
    <Modal visible transparent animationType="none" onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
      <View style={styles.root} ref={dialogName}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.dim, dim]}>
          <Backdrop style={StyleSheet.absoluteFill} onPress={close} />
        </Animated.View>
        <Animated.View style={[styles.column, { paddingBottom: insets.bottom + space[2] }, rise]} accessibilityViewIsModal>
          {options.length > 0 && (
            <View style={styles.group} role="radiogroup" accessibilityLabel={title}>
              {heading}
              {options.map((option) => {
                const on = option.key === selected;
                return (
                  <View key={option.key}>
                    <View style={styles.rule} />
                    <Pressable
                      onPress={() => pick(option.key)}
                      accessibilityRole="radio"
                      aria-checked={on}
                      accessibilityLabel={option.label}
                      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                    >
                      <SteadyTxt on={on} variant="body" color={on ? color.brand : color.label} boxStyle={styles.label}>
                        {option.label}
                      </SteadyTxt>
                      {on ? <DrawnCheck size={18} color={color.brandOnTint} /> : null}
                    </Pressable>
                  </View>
                );
              })}
            </View>
          )}
          {actions.length > 0 && (
            <View style={styles.group} role="group" accessibilityLabel={options.length > 0 ? undefined : title}>
              {options.length === 0 && heading}
              {actions.map((action, index) => (
                <View key={action.key}>
                  {(options.length === 0 || index > 0) && <View style={styles.rule} />}
                  <Pressable onPress={() => act(action.key)} accessibilityRole="button" style={({ pressed }) => [styles.row, styles.action, pressed && styles.pressed]}>
                    <Txt variant="body" color={action.destructive ? color.dangerInk : color.brandOnTint}>
                      {action.label}
                    </Txt>
                  </Pressable>
                </View>
              ))}
            </View>
          )}
          <Pressable onPress={close} accessibilityRole="button" style={({ pressed }) => [styles.group, styles.row, styles.cancel, pressed && styles.pressed]}>
            <Txt variant="body" color={color.brandOnTint} style={face('semibold')}>
              Cancel
            </Txt>
          </Pressable>
        </Animated.View>
      </View>
    </Modal>
  );
}

/** How wide a window has room for a menu by its button rather than a sheet from the foot. */
const MENU_SCREEN = 700;
const MENU_WIDTH = 248;
/** Between the button and its menu, and the least between the menu and the window's edge. */
const MENU_GAP = 6;
const MENU_EDGE = 8;
const MENU_ROW = 40;

/** About how tall the menu is, to open it above its button when there's no room below. */
function menuHeight(options: number, actions: number): number {
  return 36 + (options + actions) * MENU_ROW + (options > 0 && actions > 0 ? 1 : 0) + space[1] * 2;
}

const styles = themed(() => StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  menu: {
    position: 'absolute',
    paddingVertical: space[1],
    backgroundColor: color.card,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
    ...shadow.float,
  },
  menuTitle: { paddingHorizontal: space[4], paddingTop: space[2], paddingBottom: space[1] },
  menuRow: { minHeight: MENU_ROW, flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[4] },
  dim: { backgroundColor: 'rgba(0, 0, 0, 0.4)' },
  // As wide as the screen allows, less the sheets' side margin; a phone's width at most in a browser.
  column: { width: '100%', maxWidth: 440, alignSelf: 'center', paddingHorizontal: SHEET_SIDE, gap: space[2] },
  // No shadow: the page is dimmed behind it, as behind iPhone's own (and an iPhone clips a shadow to these corners).
  group: { backgroundColor: color.card, borderRadius: radius.xl, borderCurve: 'continuous', overflow: 'hidden' },
  title: { gap: 2, paddingHorizontal: space[4], paddingVertical: space[3] },
  center: { textAlign: 'center' },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: color.separator },
  row: { minHeight: HIT + 12, flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[5] },
  label: { flex: 1 },
  cancel: { justifyContent: 'center' },
  action: { justifyContent: 'center' },
  pressed: { backgroundColor: color.fill },
}));
