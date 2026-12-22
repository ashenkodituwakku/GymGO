/**
 * The four tabs: Home, Explore (the map), Saved and Profile.
 *
 * Styled after Instagram on iOS 26: a floating Liquid Glass capsule above the
 * home indicator, each tab an icon (outline, filled when selected, your initial
 * for Profile once you're signed in) over its one-word name, as Apple's tab bar
 * guidance asks ("Include tab labels to help with navigation"; icons alone
 * were Instagram's way), and a glass lens behind the tab you're on.
 * The lens springs to the tab you tap, and you can drag it along the bar to
 * switch, the way iOS 26's tab bars work; it swells while your finger is on
 * it.
 *
 * With Appearance → Layout → Sidebar, a menu down the left instead
 * (components/Sidebar.tsx): beside the page on a wide screen, or slid in
 * from a Menu button at the foot on a phone. The tab bar is the default.
 *
 * The same bar on every platform, so it looks the same whatever iOS version
 * the phone runs:
 *  - iOS 26: Apple's own Liquid Glass material (UIGlassEffect), which bends
 *    and lights what's behind it and flexes under a finger;
 *  - older iPhones: the system's ultra-thin blur, with a sheen and rim;
 *  - Android: a bright wash with the same sheen and rim;
 *  - the web: blur, specular edges and, in Chrome and Edge, real refraction
 *    (liquidGlass.web.ts).
 */

import { TabList, TabSlot, TabTrigger, Tabs, defaultTabsSlotRender, type TabTriggerSlotProps } from 'expo-router/ui';
import { router, useFocusEffect, useIsFocused, usePathname } from 'expo-router';
import { forwardRef, useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, StyleSheet, View, useWindowDimensions, type ViewInstance } from 'react-native';
import { ARRIVE, LIQUID, Pressable } from '@/components/motion';
import { fetchBodyPaths } from '@/components/body/bodyPaths';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Glass, HAS_LIQUID_GLASS, useGlassLevel } from '@/components/Glass';
import { PIcon, type PhosphorName } from '@/components/PIcon';
import { Redrawn, useThemeVersion } from '@/components/Redrawn';
import { glassMark, installLiquidGlass, sizeRefraction } from '@/components/liquidGlass';
import { ACCOUNT_OPTIONAL } from '@/lib/accountRule';
import { looksLikeFirstVisit } from '@/lib/firstVisit';
import { HeldWhileAway, useApp } from '@/lib/app-state';
import { haptic } from '@/lib/haptics';
import { TabBarInset, tabBarBottom } from '@/lib/layout';
import { CHILD_TOUCH, color, currentTheme, face, radius, shadow, solidSurfaces, themed } from '@/lib/theme';
import { Txt } from '@/components/ui';
import { Avatar } from '@/components/Avatar';
import { BrandFill } from '@/components/BrandFill';
import { ClearOfSidebar, MenuButton, SidebarDrawer } from '@/components/Sidebar';
import { MENU_BUTTON, navMode } from '@/lib/navLayout';
import { mayPrefetch, type ConnectionHint } from '@/lib/prefetch';
import { useThemeChoice } from '@/lib/themePrefs';

const BAR_HEIGHT = 64;

// The same 16 pt edge as the sheets and the controls over the map.
const SIDE_MARGIN = 16;
const MAX_WIDTH = 400;
const PAD = 5;
const LENS_INSET = 5;
const SPRING = LIQUID;
/** The lens following a finger: close behind it, never past it. */
const FOLLOW = { damping: 28, stiffness: 600, mass: 0.4, overshootClamping: true };

const TABS: Array<{ name: string; href: '/' | '/explore' | '/saved' | '/profile'; label: string; icon: PhosphorName }> = [
  { name: 'index', href: '/', label: 'Home', icon: 'house' },
  { name: 'explore', href: '/explore', label: 'Explore', icon: 'map-trifold' },
  { name: 'saved', href: '/saved', label: 'Saved', icon: 'bookmark-simple' },
  { name: 'profile', href: '/profile', label: 'Profile', icon: 'user-circle' },
];

/**
 * In a browser, a screen's code is fetched the first time it's opened, and
 * the page is empty until it arrives: over a second for Explore on a phone
 * connection. Once the first screen has settled, the likeliest next ones
 * are fetched ahead, one at a time in the browser's idle moments, so a tap
 * on a tab or a gym shows it at once. Their code is only fetched and read,
 * nothing is drawn. Phones have every screen inside the app already.
 */
const AHEAD: Array<() => Promise<unknown>> = [
  () => import('./explore'),
  () => import('./saved'),
  () => import('./profile'),
  () => import('../gym/[id]'),
  () => import('../train'),
  // The body drawings, which an exercise's page or Progress draws.
  fetchBodyPaths,
];

function useScreensFetchedAhead() {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    if (!mayPrefetch((navigator as { connection?: ConnectionHint }).connection)) return;
    let stopped = false;
    const whenIdle = (run: () => void) => {
      if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(run, { timeout: 4000 });
      else setTimeout(run, 1000);
    };
    const fetchFrom = (index: number) => {
      const load = AHEAD[index];
      if (stopped || !load) return;
      // A failure is nothing to act on: the screen fetches its own code when it's opened, as before.
      whenIdle(() => void load().then(() => fetchFrom(index + 1), () => fetchFrom(index + 1)));
    };
    // After the first screen's own pictures and requests have had their turn.
    const start = setTimeout(() => fetchFrom(0), 1500);
    return () => {
      stopped = true;
      clearTimeout(start);
    };
  }, []);
}

/** The browser's own storage, or null where it's refused and a stand-in holds things for this page only (lib/storageGuard.web.ts). */
const keptStorage = () => (typeof Storage !== 'undefined' && typeof localStorage !== 'undefined' && localStorage instanceof Storage ? localStorage : null);

/** The website, open to anyone. */
const GREETS = Platform.OS === 'web' && ACCOUNT_OPTIONAL;

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  // Whether the tabs are what's showing, not under a page opened over them (Appearance over Profile): a tab out of
  // sight takes new colours when it's next shown (components/Redrawn.tsx).
  const tabsInView = useIsFocused();
  useScreensFetchedAhead();
  // The bar is drawn again in new colours; each tab's screen redraws itself (below).
  useThemeVersion();
  // The first time GymGO opens, it asks which country is yours: Free covers it.
  // Only once you're on a tab: a gym opened from a link shows first.
  // On the website, a first visit without an account gets the short welcome instead, which asks it too
  // (lib/firstVisit.ts): the tabs stay covered until then, so Home doesn't show for a moment first.
  const { prefsReady, prefs, account } = useApp();
  const asked = useRef(false);
  const [greeting, setGreeting] = useState(() => GREETS && looksLikeFirstVisit(keptStorage()));
  useFocusEffect(
    useCallback(() => {
      if (!prefsReady) return;
      if (greeting && !asked.current && !account.token && !prefs.country) {
        asked.current = true;
        router.push({ pathname: '/welcome', params: { visit: '1' } });
        // Uncovered under the welcome, once it's over them.
        setTimeout(() => setGreeting(false), 600);
        return;
      }
      setGreeting(false);
      if (prefs.country || prefs.demo || asked.current) return;
      asked.current = true;
      router.push({ pathname: '/country', params: { first: '1' } });
    }, [prefsReady, prefs.country, prefs.demo, greeting, account.token]),
  );
  // Like iOS 26, the bar floats just above the home indicator; on Android,
  // clear of the navigation bar.
  const bottom = tabBarBottom(insets.bottom);
  // With Android's keyboard up the bar steps aside, and nothing needs to clear it.
  const keyboardUp = useAndroidKeyboard();
  // The tab bar, or the sidebar: docked beside the page on a wide screen, behind a Menu button on a phone.
  const { width } = useWindowDimensions();
  const mode = navMode(useThemeChoice().nav, width, Platform.OS === 'web');
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    if (mode !== 'drawer') setMenuOpen(false);
  }, [mode]);
  // What a screen leaves clear at its foot: the bar, the Menu button, or just the phone's edge.
  const clearance = keyboardUp ? 8 : mode === 'tabs' ? bottom + BAR_HEIGHT + 8 : mode === 'drawer' ? bottom + MENU_BUTTON + 8 : insets.bottom + 8;
  return (
    <TabBarInset.Provider value={clearance}>
      {/* Docked, the sidebar is beside every page, tabs or not (app/_layout.tsx). */}
      <Tabs style={styles.root}>
        {/* Its own container defaults to never shrinking, which lets a
            screen grow past the window so nothing scrolls. */}
        <TabSlot
          style={styles.slot}
          // Drawn again when the colours change, without leaving the tab;
          // a tab you're not on waits for you to come back to catch up.
          renderFn={(descriptor, options) =>
            defaultTabsSlotRender(
              {
                ...descriptor,
                render: () => {
                  const tab = (
                    <Redrawn kind="tab" focused={options.isFocused} inView={options.isFocused && tabsInView}>
                      <HeldWhileAway here={options.isFocused}>{descriptor.render()}</HeldWhileAway>
                    </Redrawn>
                  );
                  // Clear of a docked sidebar; Explore's map runs on under it, its panels moved in.
                  return descriptor.route.name === 'explore' ? tab : <ClearOfSidebar>{tab}</ClearOfSidebar>;
                },
              },
              options,
            )
          }
        />
        {/* Declares the routes; the visible bar is GymGO's own. */}
        <TabList style={styles.hidden}>
          {TABS.map((tab) => (
            <TabTrigger key={tab.name} name={tab.name} href={tab.href} />
          ))}
        </TabList>
        {mode === 'tabs' && !keyboardUp && <GlassTabBar bottom={bottom} />}
        {mode === 'drawer' && !keyboardUp && !menuOpen && <MenuButton bottom={bottom} onPress={() => setMenuOpen(true)} />}
        {mode === 'drawer' && menuOpen && <SidebarDrawer onClose={() => setMenuOpen(false)} />}
      </Tabs>
      {greeting && <View style={styles.greeting} />}
    </TabBarInset.Provider>
  );
}

function GlassTabBar({ bottom }: { bottom: number }) {
  // Liquid Glass at 0% makes the bar solid; any other level, glass again.
  useGlassLevel();
  const { width } = useWindowDimensions();
  const pathname = usePathname();
  const barWidth = Math.min(width - SIDE_MARGIN * 2, MAX_WIDTH);
  const tabWidth = (barWidth - PAD * 2) / TABS.length;
  // The tab you're on. A page or sheet opened over the tabs is on no tab's
  // path: the lens stays where it was, rather than sliding to Home under it
  // and springing back when you return.
  const found = TABS.findIndex((tab) => (tab.href === '/' ? pathname === '/' : pathname.startsWith(tab.href)));
  const onTab = useRef(Math.max(0, found));
  if (found >= 0) onTab.current = found;
  const index = onTab.current;

  // In a browser: the bar's glass styles are there for its first frame, not added after it.
  installLiquidGlass();
  useEffect(() => sizeRefraction(barWidth, BAR_HEIGHT, round(BAR_HEIGHT)), [barWidth]);

  // The lens: where it is, and how lifted (0 resting, 1 under a finger).
  const x = useSharedValue(index * tabWidth);
  const lift = useSharedValue(0);
  useEffect(() => {
    x.value = withSpring(index * tabWidth, SPRING);
  }, [index, tabWidth, x]);

  const go = (target: number) => {
    const tab = TABS[target];
    if (!tab || target === index) return;
    haptic.select();
    router.navigate(tab.href);
  };

  // Drag the lens along the bar to switch tabs. With a mouse, the browser
  // follows a drag with a click on the tab it started on; that click mustn't
  // take you back, so presses just after a drag are ignored.
  const dragEndedAt = useRef(0);
  const markDragEnd = () => {
    dragEndedAt.current = Date.now();
  };
  // Only a browser's mouse follows a drag with a click; on a touch screen a tap just after a drag is a tap.
  const justDragged = () => Platform.OS === 'web' && Date.now() - dragEndedAt.current < 400;
  const last = TABS.length - 1;
  const drag = Gesture.Pan()
    .activeOffsetX([-10, 10])
    .onBegin(() => {
      lift.value = withTiming(1, { ...ARRIVE, duration: 170 });
    })
    .onUpdate((event) => {
      // Glides after the finger: a drag begun on another tab used to jump the lens there in one frame.
      x.value = withSpring(Math.min(Math.max(event.x - PAD - tabWidth / 2, 0), tabWidth * last), FOLLOW);
    })
    .onEnd((event) => {
      // A flick carries on: where the lens would coast to at the speed it was let go (a fifth of a
      // second's travel) picks the tab, and the spring starts at that speed, so it doesn't stop dead first.
      const coast = x.value + event.velocityX * 0.2;
      const target = Math.min(Math.max(Math.round(coast / tabWidth), 0), last);
      x.value = withSpring(target * tabWidth, { ...SPRING, velocity: event.velocityX });
      runOnJS(markDragEnd)();
      runOnJS(go)(target);
    })
    .onFinalize(() => {
      lift.value = withTiming(0, { ...ARRIVE, duration: 240 });
    });

  const lensStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { scaleX: 1 + lift.value * 0.12 }, { scaleY: 1 + lift.value * 0.16 }],
  }));
  const liftStyle = useAnimatedStyle(() => ({ opacity: lift.value }));

  // A look drawn in solid plates, or Liquid Glass at 0%: a plain bar with
  // the look's corners and shadow, and a lens tinted with the accent
  // (painted, for Rainbow or Camo).
  const solid = solidSurfaces();
  const lens = solid ? (
    <Animated.View style={[styles.lens, { width: tabWidth }, lensStyle, { pointerEvents: 'none' }]}>
      <View style={[StyleSheet.absoluteFill, styles.lensShape, styles.lensSolid]}>
        <BrandFill opacity={0.45} />
      </View>
    </Animated.View>
  ) : (
    <Animated.View style={[styles.lens, { width: tabWidth }, lensStyle, { pointerEvents: 'none' }]}>
      <View {...glassMark('lens')} style={[StyleSheet.absoluteFill, styles.lensShape, Platform.OS !== 'web' && styles.lensNative]} />
      <Animated.View
        {...glassMark('lift')}
        style={[StyleSheet.absoluteFill, styles.lensShape, Platform.OS !== 'web' && styles.liftNative, liftStyle]}
      />
    </Animated.View>
  );

  return (
    <View style={[CHILD_TOUCH, styles.dock, { bottom }]}>
      <GestureDetector gesture={drag}>
        <View style={[styles.shadow, { width: barWidth }]} accessibilityRole="tablist">
          {/* The glass, clipped to the capsule… */}
          {Platform.OS === 'web' && !solid ? (
            <View {...glassMark('bar')} style={[StyleSheet.absoluteFill, styles.capsule]}>
              {/* As solid as the bar on phones (see Glass.tsx), under the browser's glass highlights. */}
              <View {...glassMark('wash')} style={[StyleSheet.absoluteFill, styles.wash]} />
              <View {...glassMark('shine')} style={StyleSheet.absoluteFill} />
            </View>
          ) : solid ? (
            // A plain plate: its shadow is on the view around it, as a clipped
            // view hides its own (iPhone), and an Android elevation would
            // have drawn it over the lens and the tabs.
            <View style={[StyleSheet.absoluteFill, styles.capsule, styles.plate]} />
          ) : (
            <Glass kind="control" interactive style={[StyleSheet.absoluteFill, styles.capsule]} />
          )}
          {/* …and the lens above it, free to swell past the edge like iOS 26's. */}
          {lens}
          <View style={styles.row}>
            {TABS.map((tab) => (
              <TabTrigger key={tab.name} name={tab.name} asChild>
                <TabButton icon={tab.icon} label={tab.label} width={tabWidth} ignorePress={justDragged} />
              </TabTrigger>
            ))}
          </View>
        </View>
      </GestureDetector>
    </View>
  );
}

type TabButtonProps = TabTriggerSlotProps & { icon: PhosphorName; label: string; width: number; ignorePress: () => boolean };

const TabButton = forwardRef<ViewInstance, TabButtonProps>(function TabButton(
  { icon, label, width, ignorePress, isFocused, onPress, ...props },
  ref,
) {
  const { account } = useApp();
  const me = icon === 'user-circle' ? account.face : null;
  return (
    <Pressable
      ref={ref}
      {...props}
      // A held tab switched silently; a tap switches (with its tick), a drag moves the lens.
      onLongPress={undefined}
      onPress={(event) => {
        if (ignorePress()) {
          event.preventDefault();
          return;
        }
        if (!isFocused) haptic.select();
        onPress?.(event);
      }}
      accessibilityRole="tab"
      aria-selected={isFocused}
      accessibilityLabel={label}
      style={({ pressed }) => [styles.tab, { width }, pressed && styles.pressed]}
    >
      {me ? (
        // Your picture (or initial) for Profile, ringed when selected.
        <View style={[styles.avatarRing, isFocused && styles.avatarRingOn]}>
          <Avatar account={me} size={20} variant="subhead" />
        </View>
      ) : (
        <PIcon name={icon} weight={isFocused ? 'fill' : 'regular'} size={isFocused ? 25 : 24} color={color.label} />
      )}
      {/* Its name, one word: the tab's spoken name is the same, so this is only for the eye. In the
          ink, as iOS 26's are: the bar is clear glass now, and grey over the map (water) fell under 4.5:1. */}
      <Txt variant="caption" color={color.label} style={[styles.tabLabel, isFocused && face('semibold')]} numberOfLines={1} aria-hidden>
        {label}
      </Txt>
    </Pressable>
  );
});

/** Android lifts everything above the keyboard; the bar steps aside instead. */
function useAndroidKeyboard(): boolean {
  const [up, setUp] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', () => setUp(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setUp(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return up;
}

/** A corner no rounder than the look allows (8-bit is square), up to a full pill. */
const round = (size: number) => Math.min(size / 2, radius.pill);

const styles = themed(() => StyleSheet.create({
  root: { flex: 1 },
  // The welcome's own dark (app/welcome.tsx).
  greeting: { ...StyleSheet.absoluteFill, zIndex: 100, backgroundColor: '#08080D' },
  slot: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0 },
  hidden: { display: 'none' },
  dock: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  shadow: {
    height: BAR_HEIGHT,
    borderRadius: round(BAR_HEIGHT),
    // Real Liquid Glass casts its own soft shadow, and a browser's glass bar
    // has one in its CSS; the phones' imitation needs one; a solid bar takes the look's own.
    ...(solidSurfaces()
      ? shadow.float
      : { boxShadow: Platform.OS === 'web' ? undefined : HAS_LIQUID_GLASS ? '0 6px 18px rgba(0, 0, 0, 0.08)' : '0 12px 30px rgba(0, 0, 0, 0.16), 0 2px 8px rgba(0, 0, 0, 0.07)' }),
  },
  plate: { backgroundColor: color.card },
  capsule: { borderRadius: round(BAR_HEIGHT), overflow: 'hidden' },
  wash: { backgroundColor: color.glassWashThin },
  row: { flexDirection: 'row', alignItems: 'center', height: BAR_HEIGHT, paddingHorizontal: PAD },
  lens: {
    position: 'absolute',
    left: PAD,
    top: LENS_INSET,
    height: BAR_HEIGHT - LENS_INSET * 2,
  },
  lensShape: { borderRadius: round(BAR_HEIGHT - LENS_INSET * 2), borderCurve: 'continuous' },
  lensSolid: { backgroundColor: color.brandTint, overflow: 'hidden' },
  lensNative: {
    backgroundColor: color.fill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.glassEdge,
  },
  liftNative: {
    backgroundColor: currentTheme().scheme === 'dark' ? 'rgba(120, 120, 128, 0.36)' : 'rgba(255, 255, 255, 0.72)',
    borderWidth: 1,
    borderColor: currentTheme().scheme === 'dark' ? 'rgba(255, 255, 255, 0.22)' : 'rgba(255, 255, 255, 0.95)',
    boxShadow: '0 6px 16px rgba(0, 0, 0, 0.14)',
  },
  // Rounded like the bar, so the keyboard's focus ring is a pill, not a box.
  tab: { height: BAR_HEIGHT, alignItems: 'center', justifyContent: 'center', gap: 1, borderRadius: round(BAR_HEIGHT) },
  tabLabel: face('medium'),
  pressed: { transform: [{ scale: 0.9 }] },
  // The same height as an icon (24), so Profile's name lines up with the others.
  avatarRing: { width: 24, height: 24, borderRadius: round(24), alignItems: 'center', justifyContent: 'center' },
  avatarRingOn: { borderWidth: 1.5, borderColor: color.label },
}));
