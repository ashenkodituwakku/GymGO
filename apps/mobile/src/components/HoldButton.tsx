/**
 * A button you press and hold until it fills: the welcome's "Hold to begin"
 * and its promise. Letting go early drains it. A keyboard or a screen reader
 * presses it once, as any button; with Reduce Motion, or after one short tap
 * (someone who can't hold, or doesn't want to), a tap does it too.
 */

import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { Icon, type IconName } from './Icon';
import { Pressable, useCalm } from './motion';
import { Txt } from './ui';
import { haptic } from '@/lib/haptics';
import { TAP } from '@/lib/pointer';
import { color, dropShadow, face, radius, themed } from '@/lib/theme';

export function HoldButton({ label, icon, seconds = 1.15, night = false, onProgress, onDone }: { label: string; icon?: IconName; seconds?: number; /** White, over the dark opening. */ night?: boolean; onProgress?: (share: number) => void; onDone: () => void }) {
  const calm = useCalm();
  const [tapped, setTapped] = useState(false);
  const fill = useSharedValue(0);
  const now = useRef({ share: 0, down: false, done: false, frame: 0, last: 0, ticks: 0 });
  const later = useRef({ onProgress, onDone });
  later.current = { onProgress, onDone };
  useEffect(() => {
    const state = now.current;
    return () => cancelAnimationFrame(state.frame);
  }, []);

  const finish = () => {
    const state = now.current;
    if (state.done) return;
    state.done = true;
    cancelAnimationFrame(state.frame);
    fill.value = 1;
    haptic.success();
    later.current.onDone();
  };
  const tick = (at: number) => {
    const state = now.current;
    const passed = state.last ? Math.min(0.05, (at - state.last) / 1000) : 1 / 60;
    state.last = at;
    // It drains quicker than it fills.
    state.share = Math.min(1, Math.max(0, state.share + (state.down ? passed / seconds : -passed * 2.4)));
    fill.value = state.share;
    later.current.onProgress?.(state.share);
    // A tick in the hand each fifth of the way.
    const ticks = Math.floor(state.share * 5);
    if (state.down && ticks > state.ticks) haptic.select();
    state.ticks = ticks;
    if (state.share >= 1) return finish();
    if (state.down || state.share > 0) state.frame = requestAnimationFrame(tick);
    else state.last = 0;
  };
  const press = (down: boolean) => {
    const state = now.current;
    if (state.done || state.down === down) return;
    state.down = down;
    if (calm) return;
    cancelAnimationFrame(state.frame);
    state.last = 0;
    state.frame = requestAnimationFrame(tick);
  };
  const filled = useAnimatedStyle(() => ({ transform: [{ scaleX: fill.value }] }));
  const ink = night ? '#1A1558' : color.onBrand;

  return (
    <Pressable
      onPressIn={() => press(true)}
      onPressOut={() => press(false)}
      onPress={(event) => {
        // A key or a screen reader (no finger or pointer was down), Reduce Motion, or a second short tap.
        const byKey = Platform.OS === 'web' && (event.nativeEvent as unknown as { detail?: number }).detail === 0;
        if (byKey || calm || tapped) return finish();
        setTapped(true);
      }}
      onAccessibilityTap={finish}
      // A long press isn't a menu, or a selection.
      {...(Platform.OS === 'web' ? ({ onContextMenu: (event: { preventDefault: () => void }) => event.preventDefault() } as object) : null)}
      accessibilityRole="button"
      accessibilityLabel={label.replace(/^Hold to (\w)/, (_, letter: string) => letter.toUpperCase())}
      style={[styles.button, night && styles.night]}
    >
      <Animated.View style={[styles.fill, night && styles.nightFill, filled]} />
      <View style={styles.words}>
        {icon && <Icon name={icon} size={18} color={ink} />}
        <Txt variant="headline" color={ink} style={face('semibold')}>
          {tapped && !calm ? `Keep holding, or ${TAP.toLowerCase()} again` : calm ? label.replace(/^Hold to (\w)/, (_, letter: string) => letter.toUpperCase()) : label}
        </Txt>
      </View>
    </Pressable>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    button: { height: 58, borderRadius: radius.pill, overflow: 'hidden', justifyContent: 'center', backgroundColor: color.brandFill, ...({ userSelect: 'none', WebkitTouchCallout: 'none', touchAction: 'manipulation' } as object), ...dropShadow(0.16, 16, 6, 4) },
    night: { backgroundColor: 'rgba(255, 255, 255, 0.82)' },
    fill: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, transformOrigin: 'left', backgroundColor: 'rgba(0, 0, 0, 0.24)' } as object,
    nightFill: { backgroundColor: '#FFFFFF' },
    words: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  }),
);
