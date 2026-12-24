/**
 * The workout in progress, on every other screen: a bar at the foot with
 * its name, how long it's been going and the rest you're on, to tap back
 * into it. Above the tab bar on a tab, at the foot of any other page, on the
 * side away from GymPal's button so the two never meet. Not on the workout
 * itself, or on the screens that cover the app (sign-in, the welcome tour),
 * and it steps aside where GymPal's button does (customising Home, a gym's
 * card open on Explore).
 *
 * It ticks once a second by itself; the screen under it isn't drawn again.
 */

import { usePathname, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeInDown, FadeOutDown, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useActiveSessionClock } from '@/lib/activeSession';
import { useGymPalTucked } from '@/lib/gymPalBus';
import { useHomeEditing } from '@/lib/homeEditing';
import { useApp } from '@/lib/app-state';
import { GYMPAL_BUTTON, GYMPAL_EDGE, GYMPAL_PILL, GYMPAL_TAB } from '@/lib/gymPalSize';
import { haptic } from '@/lib/haptics';
import { tabBarBottom } from '@/lib/layout';
import { MENU_BUTTON, navMode, sidebarInset } from '@/lib/navLayout';
import { color, face, radius, shadow, space, themed } from '@/lib/theme';
import { useThemeChoice } from '@/lib/themePrefs';
import { clockLabel } from '@/lib/training';
import { Icon } from './Icon';
import { Pressable } from './motion';
import { Txt } from './ui';

const TABS = new Set(['/', '/explore', '/saved', '/profile']);
/** Where it isn't shown: the workout itself, and the screens that stand in for the app. */
const HIDDEN = new Set(['/train', '/focus', '/warm-up', '/welcome', '/welcome-back', '/sign-in', '/country', '/pro']);
/** The tab bar's height (app/(tabs)/_layout.tsx), and the air above it. */
const TAB_BAR = 64;
const ABOVE = 12;
/** As wide as it needs on a big screen, no wider. */
const MAX_WIDE = 420;
/** GymPal's pill shows from this size of window (components/GymPal.tsx). */
const PILL_FROM = { wide: 640, tall: 500 };
/** Found by a page in a browser, so Tab scrolls a control clear of it (lib/clearOfFloaters.ts). */
const MARK = { dataSet: { workoutBar: '' } } as object;

export function WorkoutBar() {
  const clock = useActiveSessionClock();
  const pathname = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { prefs } = useApp();
  const { gymPalSide, gymPalLauncher, nav, foldOnMap } = useThemeChoice();
  const [now, setNow] = useState(() => Date.now());
  // Out of the way where GymPal's button steps aside too: customising Home (its bar is there) and a gym's card open on Explore.
  const editingHome = useHomeEditing();
  const tucked = useGymPalTucked(pathname);
  const showing = clock !== null && !HIDDEN.has(pathname) && !pathname.startsWith('/card/') && !(editingHome && TABS.has(pathname)) && !tucked;
  useEffect(() => {
    if (!showing) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [showing]);
  if (!showing || !clock) return null;

  const mode = navMode(nav, width, Platform.OS === 'web');
  const onTab = TABS.has(pathname);
  // In the row GymPal's button sits in: above the tab bar (or the Menu button) on a tab, else at the page's foot.
  const bottom = onTab && mode === 'tabs' ? tabBarBottom(insets.bottom) + TAB_BAR + ABOVE : onTab && mode === 'drawer' ? tabBarBottom(insets.bottom) + MENU_BUTTON + ABOVE : insets.bottom + GYMPAL_EDGE;
  // Room for GymPal's button on its side, when it's there.
  const pill = width >= PILL_FROM.wide && height >= PILL_FROM.tall;
  const palWide = !prefs.gymPal || gymPalLauncher === 'hidden' ? 0 : gymPalLauncher === 'tab' ? GYMPAL_TAB.wide : pill ? GYMPAL_PILL.wide : GYMPAL_BUTTON;
  const palRoom = palWide > 0 ? palWide + 2 * GYMPAL_EDGE : GYMPAL_EDGE;
  const sidebar = sidebarInset(mode, pathname, true, foldOnMap);
  const left = insets.left + sidebar + (gymPalSide === 'left' ? palRoom : GYMPAL_EDGE);
  const right = insets.right + (gymPalSide === 'right' ? palRoom : GYMPAL_EDGE);
  const room = width - left - right;
  const resting = clock.restEndsAt !== null && clock.restEndsAt > now;
  const elapsed = clockLabel((now - Date.parse(clock.startedAt)) / 1000);
  const rest = resting ? clockLabel((clock.restEndsAt! - now) / 1000) : null;

  return (
    <View pointerEvents="box-none" style={[styles.layer, { bottom, left, width: Math.min(MAX_WIDE, room) }, gymPalSide === 'left' && room > MAX_WIDE && { left: left + room - MAX_WIDE }]}>
      <Animated.View
        entering={FadeInDown.duration(280).reduceMotion(ReduceMotion.System)}
        exiting={FadeOutDown.duration(200).reduceMotion(ReduceMotion.System)}
      >
        <Pressable
          onPress={() => {
            haptic.select();
            router.push('/train');
          }}
          accessibilityRole="button"
          accessibilityLabel={`${clock.name}, in progress for ${elapsed}${rest ? `, resting, ${rest} left` : ''}. Back to your workout`}
          style={({ pressed }) => [styles.bar, pressed && { opacity: 0.85 }]}
          {...MARK}
        >
          <View style={styles.mark}>
            <Icon name={resting ? 'timer' : 'play'} size={15} color={color.onBrand} />
          </View>
          <View style={styles.flex}>
            <Txt variant="subhead" numberOfLines={1} style={face('semibold')}>
              {clock.name}
            </Txt>
            <Txt variant="footnote" color={resting ? color.brandOnTint : color.labelSecondary} numberOfLines={1} style={styles.tabular}>
              {/* The rest first: on a narrow phone it's what's cut last. */}
              {rest ? `Rest ${rest} · ${elapsed}` : elapsed}
            </Txt>
          </View>
          <Icon name="chevron" size={13} color={color.labelTertiary} />
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    layer: { position: 'absolute' },
    bar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space[3],
      minHeight: 56,
      paddingLeft: space[2],
      paddingRight: space[4],
      paddingVertical: space[2],
      borderRadius: radius.pill,
      borderCurve: 'continuous',
      // Solid on every look: what's under it mustn't show through.
      backgroundColor: color.plateSolid,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: color.separator,
      ...shadow.float,
    },
    mark: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: color.brand },
    flex: { flex: 1, minWidth: 0 },
    tabular: { fontVariant: ['tabular-nums'] },
  }),
);
