/**
 * The welcome, once, straight after making an account: GymGO's coin on a dark
 * page, held until it bursts open, then a few questions answered by moving
 * things about rather than filling in a form (components/WelcomeSetup.tsx
 * says each). Then on to the workout it built if you start it, Pro if you try
 * it, or wherever you were going (a link opened before signing up), or Home.
 *
 * Behind it all, pools of soft colour (components/Aurora.tsx), under the dark
 * until you begin. With Reduce Motion the dark simply goes.
 */

import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Aurora } from '@/components/Aurora';
import { useCalm } from '@/components/motion';
import { useGlassRedraw } from '@/components/Redrawn';
import { ScreenOptions } from '@/components/ScreenOptions';
import { Txt } from '@/components/ui';
import { WelcomeSetup, type SetupEnd } from '@/components/WelcomeSetup';
import { haptic } from '@/lib/haptics';
import { usePageTitle } from '@/lib/pageTitle';
import { color, space, themed } from '@/lib/theme';

export default function WelcomeScreen() {
  useGlassRedraw();
  usePageTitle('Welcome');
  const router = useRouter();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const insets = useSafeAreaInsets();
  const [begun, setBegun] = useState(false);
  // Away, to the workout it built (started), Pro's screen (its free trial), or wherever you were going.
  const finish = (to: SetupEnd) => {
    haptic.success();
    router.replace((to ?? (next && next.startsWith('/') && !next.startsWith('//') ? next : '/')) as Href);
  };
  return (
    <View style={styles.page}>
      <Aurora />
      <Night open={begun} />
      <ScreenOptions options={{ headerShown: false }} />
      <Txt variant="body" accessibilityRole="header" level={1} style={styles.unseen}>
        Welcome to GymGO
      </Txt>
      <View style={[styles.fill, { paddingTop: insets.top, paddingBottom: insets.bottom + space[3] }]}>
        <WelcomeSetup onDone={finish} onBegin={() => setBegun(true)} />
      </View>
    </View>
  );
}

/** The dark it opens on, GymGO's violet glowing up from behind the coin. Opened, light spreads out from the coin and the dark goes with it. */
function Night({ open }: { open: boolean }) {
  const { width, height } = useWindowDimensions();
  const calm = useCalm();
  const t = useSharedValue(0);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (!open) return;
    t.value = withTiming(1, { duration: calm ? 1 : 780, easing: Easing.bezier(0.3, 0, 0.2, 1) });
    const timer = setTimeout(() => setGone(true), calm ? 20 : 820);
    return () => clearTimeout(timer);
  }, [open, calm, t]);
  const reach = Math.hypot(width, height) * 1.15;
  const light = useAnimatedStyle(() => ({ opacity: t.value === 0 ? 0 : 1 - Math.max(0, (t.value - 0.6) / 0.4), transform: [{ scale: Math.min(1, t.value / 0.6) }] }));
  const dark = useAnimatedStyle(() => ({ opacity: t.value < 0.58 ? 1 : 0 }));
  // Stars, where the numbers put them: the same each time.
  const stars = useMemo(() => Array.from({ length: 46 }, (_, k) => ({ x: (k * 61.8) % 100, y: (k * 38.2 + (k % 7) * 9) % 100, r: 0.5 + ((k * 13) % 10) / 9, o: 0.16 + ((k * 7) % 10) / 22 })), []);
  if (gone) return null;
  return (
    <View style={[StyleSheet.absoluteFill, styles.clip]} pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[StyleSheet.absoluteFill, dark]}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id="night" cx="50%" cy="32%" r="78%">
              <Stop offset="0" stopColor="#4A3BE0" />
              <Stop offset="0.36" stopColor="#251B8C" />
              <Stop offset="0.72" stopColor="#120D47" />
              <Stop offset="1" stopColor="#080620" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#night)" />
          {stars.map((star, k) => (
            <Circle key={k} cx={`${star.x}%`} cy={`${star.y}%`} r={star.r} fill="#FFFFFF" opacity={star.o} />
          ))}
        </Svg>
      </Animated.View>
      <Animated.View style={[styles.light, { width: reach * 2, height: reach * 2, borderRadius: reach, left: width / 2 - reach, top: height * 0.3 - reach }, light]} />
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    // Read by a screen reader, never seen: the usual visually-hidden box (as components/RouteFocus.tsx).
    unseen: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', pointerEvents: 'none' } as object,
    page: { flex: 1, backgroundColor: color.groupedBackground },
    fill: { flex: 1 },
    clip: { overflow: 'hidden' },
    light: { position: 'absolute', backgroundColor: color.card },
  }),
);
