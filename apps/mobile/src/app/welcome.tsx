/**
 * The welcome, once, straight after making an account: what GymGO does, told
 * by scrolling (components/WelcomeStory.tsx), then a few questions, each
 * changing the thing in the middle of the page (components/WelcomeSetup.tsx).
 * Then on to the workout it built if you start it, Pro if you try it, or
 * wherever you were going (a link opened before signing up), or Home.
 *
 * On the website, someone's first visit without an account gets a short one
 * (`visit`, lib/firstVisit.ts): the story, their country, then the gyms or
 * the questions that build a workout, whichever they choose.
 */

import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useBrowserBarColour } from '@/components/LimitedBanner';
import { useCalm } from '@/components/motion';
import { useGlassRedraw } from '@/components/Redrawn';
import { ScreenOptions } from '@/components/ScreenOptions';
import { STORY_DARK, StoryGround } from '@/components/StoryGround';
import { Txt } from '@/components/ui';
import { WelcomeSetup, type SetupEnd } from '@/components/WelcomeSetup';
import { WelcomeStory } from '@/components/WelcomeStory';
import { visitStore } from '@/lib/firstVisit';
import { haptic } from '@/lib/haptics';
import { usePageTitle } from '@/lib/pageTitle';
import { playSound } from '@/lib/sounds';
import { color, currentTheme, space, themed } from '@/lib/theme';

export default function WelcomeScreen() {
  useGlassRedraw();
  usePageTitle('Welcome');
  const router = useRouter();
  const { next, visit } = useLocalSearchParams<{ next?: string; visit?: string }>();
  const insets = useSafeAreaInsets();
  const calm = useCalm();
  const [begun, setBegun] = useState(false);
  // The Pro page at the end is on the story's dark.
  const [dark, setDark] = useState(false);
  // The strip above the page on a phone's browser, in the colour of its top.
  useBrowserBarColour(begun && !dark ? color.groupedBackground : STORY_DARK);
  const visiting = visit === '1';
  useEffect(() => {
    if (visiting) visitStore.set(true);
  }, [visiting]);
  // Away, to the workout it built (started), Pro's screen (its free trial), or wherever you were going.
  const finish = (to: SetupEnd) => {
    haptic.success();
    // It opened over the tabs: back to them, on the one asked for.
    if (visiting && to !== '/train' && router.canGoBack()) return router.dismissTo((to ?? '/') as Href);
    router.replace((to ?? (next && next.startsWith('/') && !next.startsWith('//') ? next : '/')) as Href);
  };
  // Whether a finger (or a mouse button) is down, wherever it started (web): see Guard.
  const pressed = useRef(false);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const on = () => (pressed.current = true);
    const off = () => (pressed.current = false);
    document.addEventListener('pointerdown', on, true);
    document.addEventListener('pointerup', off, true);
    document.addEventListener('pointercancel', off, true);
    return () => {
      document.removeEventListener('pointerdown', on, true);
      document.removeEventListener('pointerup', off, true);
      document.removeEventListener('pointercancel', off, true);
    };
  }, []);
  const begin = () => {
    playSound('record');
    setBegun(true);
  };
  return (
    <View style={styles.page}>
      <ScreenOptions options={{ headerShown: false }} />
      <Txt variant="body" accessibilityRole="header" level={1} style={styles.unseen}>
        Welcome to GymGO
      </Txt>
      {!begun ? (
        <WelcomeStory visiting={visiting} onDone={begin} />
      ) : (
        <>
          <Glow />
          {dark && (
            <Animated.View entering={FadeIn.duration(420).reduceMotion(ReduceMotion.System)} style={StyleSheet.absoluteFill}>
              <StoryGround y={20} />
            </Animated.View>
          )}
          <View style={[styles.fill, { paddingTop: insets.top, paddingBottom: insets.bottom + space[3] }]}>
            <WelcomeSetup visiting={visiting} onDone={finish} onDark={setDark} />
          </View>
          {!calm && <Lift />}
          <Guard pressed={pressed} />
        </>
      )}
    </View>
  );
}

/** One soft light behind the thing in the middle, on the page's own plain ground. */
function Glow() {
  const strength = currentTheme().scheme === 'dark' ? 0.26 : 0.13;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id="glow" cx="50%" cy="16%" r="58%">
            <Stop offset="0" stopColor={color.brand} stopOpacity={strength} />
            <Stop offset="1" stopColor={color.brand} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#glow)" />
      </Svg>
    </View>
  );
}

/**
 * The finger that held Hold to begin is still down as the questions come, over
 * their Continue: letting go mustn't press it. Over everything until it's up,
 * and the tap a browser makes of that is past. In the phone apps a touch stays
 * with what it started on.
 */
function Guard({ pressed }: { /** Whether a finger is down. */ pressed: RefObject<boolean> }) {
  const [up, setUp] = useState(Platform.OS !== 'web');
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    let timer = 0;
    const lift = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => setUp(true), 350);
    };
    const ends = ['pointerup', 'pointercancel', 'touchend', 'touchcancel'] as const;
    for (const kind of ends) document.addEventListener(kind, lift, true);
    // Nothing held (Skip, or a key): only for as long as the page takes to come.
    timer = window.setTimeout(() => setUp(true), pressed.current ? 8000 : 350);
    return () => {
      clearTimeout(timer);
      for (const kind of ends) document.removeEventListener(kind, lift, true);
    };
  }, [pressed]);
  return up ? null : <View style={StyleSheet.absoluteFill} aria-hidden />;
}

/** The story's dark, lifting off the questions as they come. */
function Lift() {
  const t = useSharedValue(1);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    t.value = withTiming(0, { duration: 640, easing: Easing.bezier(0.4, 0, 0.2, 1) });
    const timer = setTimeout(() => setGone(true), 680);
    return () => clearTimeout(timer);
  }, [t]);
  const lifting = useAnimatedStyle(() => ({ opacity: t.value }));
  if (gone) return null;
  return <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: STORY_DARK }, lifting]} pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />;
}

const styles = themed(() =>
  StyleSheet.create({
    // Read by a screen reader, never seen: the usual visually-hidden box (as components/RouteFocus.tsx).
    unseen: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', pointerEvents: 'none' } as object,
    page: { flex: 1, backgroundColor: color.groupedBackground },
    fill: { flex: 1 },
  }),
);
