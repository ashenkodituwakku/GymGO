import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, router, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { ReduceMotion, ReducedMotionConfig, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { EASE_IN_OUT, EASE_OUT, useCalm } from '@/components/motion';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Redrawn, useThemeVersion } from '@/components/Redrawn';
import { WebBack } from '@/components/WebBack';
import { WebsiteBanner } from '@/components/LimitedBanner';
import { GymPal } from '@/components/GymPal';
import { ClearOfSidebar, SidebarFrame } from '@/components/Sidebar';
import { Txt } from '@/components/ui';
import { LIMITED } from '@/lib/limited';
import { backLabel } from '@/lib/backLabel';
import { setGlassLevel } from '@/components/liquidGlass';
import { installSpaceKey } from '@/lib/spaceKey';
import { installIconHover } from '@/lib/iconHover';
import { ProNudge } from '@/components/ProNudge';
import { WorkoutBar } from '@/components/WorkoutBar';
import { CommandPalette } from '@/components/CommandPalette';
import { OutboxSender } from '@/components/OutboxSender';
import { RouteFocus } from '@/components/RouteFocus';
import { AppProvider, useApp } from '@/lib/app-state';
import {
  BUNDLED_FACES,
  FREE_ACCENT,
  FREE_LOOK,
  NEEDS_BUNDLED_FACES,
  isFreeLook,
  applyTheme,
  paletteFor,
  color,
  currentTheme,
  dimApplies,
  face,
  themed,
  type AccentId,
  type DarkStyle,
  type LookId,
  glassLevel,
  type Scheme,
  moveSkyOn,
} from '@/lib/theme';
import { loadLookFonts } from '@/lib/lookFonts';
import { allowCorners, loadThemeChoice, schemeFor, tryLook, useLookTried, useSystemScheme, useThemeChoice } from '@/lib/themePrefs';
import { skyHour } from '@/lib/sky';
import { rememberOpeningLink, takeWanted } from '@/lib/afterSignIn';
import { installProblemLog } from '@/lib/problemLog';
import { SHEET_DONE } from '@/components/SheetDone';
import { installTooltips } from '@/components/tooltips';
import { inDialog } from '@/lib/inDialog';

// A link opened while signed out goes there once you've signed in (lib/afterSignIn.ts).
void rememberOpeningLink();

// Hold the splash screen until the typeface is ready, so nothing draws in the
// wrong font first. iPhone draws in SF Pro, built in, and loads nothing.
SplashScreen.preventAutoHideAsync().catch(() => undefined);
// The last few errors and warnings, for a bug report to list if you send one (lib/problemLog.ts).
installProblemLog();

// Browser: real weights only (never a bold faked from a regular cut), and
// text smoothed the way macOS draws SF Pro in Apple's own pages.
// Keyboard focus is a ring in the accent colour with a band of the page's
// own colour inside it, laid over the control's edge. The browser's own ring
// is near-black (lost in dark mode) and drawn outside, where rounded cards
// and glass buttons cut it to fragments; drawn over the top, a gym card's
// photo can't hide it, and the inner band keeps it visible on a button
// filled with the accent. Text fields draw their own focus, so they're left
// alone.
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  // In a group of tabs or choices (the tab bar, a segmented control, a set of
  // options), the arrow keys move between them, Home and End to the ends,
  // as a screen reader announcing "tab, 1 of 2" or "radio button, 1 of 3"
  // leads you to expect; Space or Enter chooses, so arrowing through a
  // set of looks doesn't put each one on in turn.
  // Each group is one stop for the Tab key: whichever of its options last
  // had focus is the one Tab comes back to.
  //
  // A grid of days marked `data-roving` (lib/roving.ts) works the same way,
  // in date order and without going round.
  const GROUPS = '[role="tablist"],[role="radiogroup"],[data-roving]';
  const itemsOf = (group: Element) => {
    const kind = group.hasAttribute('data-roving') ? '[role="button"],[role="link"]' : '[role="tab"],[role="radio"]';
    return Array.from(group.querySelectorAll<HTMLElement>(kind)).filter(
      (each) => each.closest(GROUPS) === group && each.getAttribute('aria-disabled') !== 'true' && each.getClientRects().length > 0,
    );
  };
  document.addEventListener('keydown', (event) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Home: 0, End: 0 }[event.key];
    if (step === undefined || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || !(event.target instanceof Element)) return;
    const group = event.target.closest(GROUPS);
    if (!group) return;
    const items = itemsOf(group);
    const at = items.indexOf(event.target as HTMLElement);
    if (at < 0 || items.length < 2) return;
    const last = items.length - 1;
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? last : group.hasAttribute('data-roving') ? Math.min(last, Math.max(0, at + step)) : (at + step + items.length) % items.length;
    event.preventDefault();
    items[next]!.focus();
  });
  // Tabbing into tabs or choices lands on the one that's on (the tab you're
  // in, the look you chose), as a screen reader user expects; a tap or click
  // on another goes where it was aimed.
  let byKeys = false;
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Tab') byKeys = true;
  }, true);
  document.addEventListener('pointerdown', () => {
    byKeys = false;
  }, true);
  document.addEventListener('focusin', (event) => {
    const group = event.target instanceof Element ? event.target.closest(GROUPS) : null;
    if (!group) return;
    const items = itemsOf(group);
    if (!items.includes(event.target as HTMLElement)) return;
    const from = event.relatedTarget instanceof Node && group.contains(event.relatedTarget);
    const on = items.find((each) => each.getAttribute('aria-selected') === 'true' || each.getAttribute('aria-checked') === 'true');
    if (byKeys && !from && on && on !== event.target) {
      on.focus();
      return;
    }
    for (const each of items) each.tabIndex = each === event.target ? 0 : -1;
  });
  const css = document.createElement('style');
  css.textContent =
    '*{font-synthesis:none}body{-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;text-rendering:optimizeLegibility}' +
    // A theme switch lands in one go: no CSS transition carries the old colours across (lib/theme.ts, holdTransitions).
    'html[data-theme-switching] *,html[data-theme-switching] *::before,html[data-theme-switching] *::after{transition:none!important}' +
    // Something that opens to its natural height (height: auto) can be animated to it, where a browser can.
    ':root{interpolate-size:allow-keywords}' +
    // A button's or chip's label centred by its letters, not its line (Txt's `trim`).
    '[data-trim]{text-box:trim-both cap alphabetic}' +
    // A page's big headline grows with the window (Txt's `fluid`).
    '[data-fluid]{font-size:clamp(2rem,1rem + 5vw,4rem)!important;line-height:1.1!important;text-wrap-style:balance}' +
    // An acronym in a sentence in small capitals (Txt's `acronyms`), made from the capitals if the face has none.
    '[data-acronym]{font-variant-caps:all-small-caps;font-synthesis:small-caps;letter-spacing:0.03em}' +
    // Narrow columns break long words with a hyphen (Txt's `hyphens`; the page says it's in English). A word that
    // still can't fit (a browser without a hyphenation dictionary) breaks where it must rather than running out.
    '[data-hyphens]{-webkit-hyphens:auto;hyphens:auto;hyphenate-limit-chars:6 3 3;overflow-wrap:anywhere}' +
    // On a touch screen, holding a button, tab or switch is a press, as in an app: not a text selection over its
    // name (Safari's handles and magnifier) or the browser's own menu. Links keep the browser's preview.
    '@media (hover:none) and (pointer:coarse){[role=button],[role=tab],[role=switch],[role=checkbox],[role=radio],button{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}}' +
    ':not(input):not(textarea):focus-visible{outline:none}' +
    // Not round a container that only holds focus for what's in it (a sheet as it opens: components/SheetBackground.tsx).
    ':not(input):not(textarea):not([data-quiet-focus]):focus-visible::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:10;' +
    'box-shadow:inset 0 0 0 2px var(--gg-focus),inset 0 0 0 4px var(--gg-focus-inner)}' +
    // With forced colours (Windows High Contrast) the browser drops every shadow, and with it this ring: there
    // was no focus to be seen at all. An outline survives, in the system's own highlight colour.
    '@media (forced-colors: active){:not(input):not(textarea):not([data-quiet-focus]):focus-visible::after{outline:2px solid Highlight;outline-offset:-2px}' +
    // The same mode replaces every fill with the page's colour, and GymGO shows state with fills: a switch's
    // track and knob vanished altogether, and a selected segment, tab, chip or choice looked like the rest.
    // Drawn here from what each says it is (its ARIA state), in the system's colours; outlines take no room.
    '[role=switch]>div{forced-color-adjust:none;background-color:Canvas!important;outline:2px solid CanvasText;outline-offset:-2px}' +
    '[role=switch]>div>div{forced-color-adjust:none;background-color:CanvasText!important}' +
    '[role=switch][aria-checked=true]>div{background-color:Highlight!important;outline-color:Highlight}' +
    '[role=switch][aria-checked=true]>div>div{background-color:HighlightText!important}' +
    '[role=tab],[role=checkbox],[role=radio],[role=button]{outline:1px solid CanvasText;outline-offset:-1px}' +
    '[role=tab][aria-selected=true],[role=checkbox][aria-checked=true],[role=radio][aria-checked=true]{forced-color-adjust:none;background-color:Highlight!important;color:HighlightText!important}' +
    '[role=tab][aria-selected=true] *,[role=checkbox][aria-checked=true] *,[role=radio][aria-checked=true] *{color:HighlightText!important}' +
    // A field drawn as a tinted box with no border of its own (a set's weight, reps or time, the search box) lost its
    // box with the tint and was bare words: every text field gets a border in the text colour, as Windows draws its own.
    // Where the view round it draws the box (FIELD_FRAME in lib/theme.ts: a search pill, sign-in's fields), that view does.
    'input:not([type=checkbox]):not([type=radio]):not([type=range]):not([data-field-frame] *),textarea:not([data-field-frame] *){border:1px solid CanvasText!important}' +
    // Such a view shows focus by its colour, which forced colours take away: a ring in the highlight colour instead.
    '[data-field-frame]{outline:1px solid CanvasText;outline-offset:-1px}[data-field-frame]:focus-within{outline:2px solid Highlight;outline-offset:-2px}' +
    '[data-field-frame] input,[data-field-frame] textarea{outline:none!important}' +
    // Days shown only by their fill (lib/contrastFill.ts: Progress's weeks, the calendar) lost it, and with it which days
    // you trained: trained ones in the highlight colour, the rest outlined in grey, days to come dashed.
    '[data-hc-fill=on]{forced-color-adjust:none;background-color:Highlight!important}[data-hc-fill=on] *{forced-color-adjust:none;color:HighlightText!important}' +
    '[data-hc-fill=off]{outline:1px solid GrayText;outline-offset:-1px}[data-hc-fill=future]{outline:1px dashed GrayText;outline-offset:-1px}' +
    // A field marked wrong (a password that doesn't match) is red; forced colours make every border alike, so it's dashed round as well.
    '*:has(> input[aria-invalid=true]),*:has(> textarea[aria-invalid=true]){outline:2px dashed CanvasText;outline-offset:2px}}' +
    // Headings break into even lines rather than leaving one word on the last; paragraphs avoid ending on a lone word.
    // The longhand text-wrap-style: the text-wrap shorthand also sets text-wrap-mode back to wrap, which undid every
    // one-line text's nowrap (numberOfLines={1}), so names ran onto two lines instead of ending in "…".
    '[role=heading]{text-wrap-style:balance}div[dir=auto]{text-wrap-style:pretty}';
  document.head.appendChild(css);
  // An icon-only button's name under a mouse (components/tooltips.web.ts).
  if (document.body) installTooltips();
  else document.addEventListener('DOMContentLoaded', installTooltips, { once: true });
}

const FACES = NEEDS_BUNDLED_FACES ? BUNDLED_FACES : {};

/**
 * The website's loading screen (public/index.html: the splash picture on the
 * page's colour) goes once the app has drawn something to read, not merely
 * started: a screen's own code may still be on its way. Ten seconds at most,
 * so a screen with no words can't leave it up.
 */
function dropBootScreen() {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  const boot = document.getElementById('boot');
  const root = document.getElementById('root');
  if (!boot) return;
  let watcher: MutationObserver | null = null;
  let waiting = false;
  const drop = () => {
    watcher?.disconnect();
    clearTimeout(limit);
    boot.remove();
  };
  const limit = setTimeout(drop, 10_000);
  const look = () => {
    waiting = false;
    if ((root?.innerText ?? '').trim().length > 0) drop();
  };
  if (!root || typeof MutationObserver === 'undefined') return drop();
  // Once a frame at most: reading the words makes the browser lay the page out.
  watcher = new MutationObserver(() => {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(look);
  });
  watcher.observe(root, { childList: true, subtree: true, characterData: true });
  look();
}

/**
 * Four tabs (Home, Explore, Saved, Profile), with a gym's own page pushed on
 * top of them and Compare as a sheet. Light or dark follows your choice in
 * Settings → Appearance (the phone's, to start).
 */
// A page opened straight from a link (a shared gym, say) sits on top of the
// tabs, so it has a way back rather than being the whole app. (`anchor`:
// Expo Router 58 removed `initialRouteName`.)
export const unstable_settings = { anchor: '(tabs)' };

// If drawing any screen throws, this shows instead of a blank or developer page.
export { CrashScreen as ErrorBoundary } from '@/components/CrashScreen';

export default function RootLayout() {
  // The app's own background (behind sheets, and where a page bounces) follows the theme too.
  useThemeVersion();
  const [loaded, error] = useFonts(FACES);
  const [themeReady, setThemeReady] = useState(Platform.OS === 'web');
  // If the faces fail to load, carry on in the system font rather than
  // leaving someone on a splash screen.
  const ready = (loaded || error !== null) && themeReady;

  useEffect(() => {
    if (!themeReady) void loadThemeChoice().then(() => setThemeReady(true));
  }, [themeReady]);

  // In a browser, Space ticks a checkbox and picks a choice, not only Enter (lib/spaceKey.ts);
  // and a button's icon moves a little when the mouse is on it (lib/iconHover.ts).
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    installSpaceKey();
    installIconHover();
  }, []);

  useEffect(() => {
    if (!ready) return;
    SplashScreen.hideAsync().catch(() => undefined);
    dropBootScreen();
  }, [ready]);

  if (!ready) return null;

  return (
    // In a browser the app is the page's main landmark, so a screen reader finds everything inside one.
    <GestureHandlerRootView style={styles.root} {...(Platform.OS === 'web' ? { role: 'main' as const } : null)}>
      <SafeAreaProvider>
        <AppProvider>
          <ThemedStack />
        </AppProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/** The colours and look your choice comes to now: Pro accents and looks only while you have Pro. */
function useWantedTheme(): { scheme: Scheme; accent: AccentId; look: LookId; glass: number; dark: DarkStyle } {
  const choice = useThemeChoice();
  const { billing } = useApp();
  // The phone's own parts (keyboards, menus, Liquid Glass) are told as soon
  // as you choose (lib/themePrefs.ts), so this reads the phone's real scheme.
  const phone = useSystemScheme(choice.appearance === 'system');
  // A lapsed Pro goes back to Indigo, but only once the server has said so.
  const accent = choice.accent === FREE_ACCENT || billing.isPro || !billing.planKnown ? choice.accent : FREE_ACCENT;
  const kept = isFreeLook(choice.look) || billing.isPro || !billing.planKnown ? choice.look : FREE_LOOK;
  // One being tried out shows on Appearance alone, and is put away on leaving it.
  const tried = useLookTried();
  const there = usePathname() === '/appearance';
  useEffect(() => {
    if (!there) tryLook(null);
  }, [there]);
  const look = there && tried ? tried : kept;
  return { scheme: schemeFor(choice.appearance, phone), accent, look, glass: choice.glass, dark: choice.dark };
}

/** Corners are Pro, like the looks: without it, the look's own, once the server has said so. */
function useProTweaks() {
  const { billing } = useApp();
  const allowed = billing.isPro || !billing.planKnown;
  useEffect(() => allowCorners(allowed), [allowed]);
}

/**
 * The navigator, drawn in the current colours. When they change, a veil in
 * the new background fades in, each screen's content is drawn again
 * underneath it (see Redrawn: the navigator and where you are in it stay
 * put), and it fades out: about a third of a second, and instant with
 * Reduce Motion.
 */
function ThemedStack() {
  useEscapeClosesSheets();
  useProTweaks();
  // GymGO needs an account: without one, only signing in and the legal pages are open.
  const { account, prefs } = useApp();
  const gate = account.gate;
  const signedIn = gate === 'in';
  // Opened already signed in: the link opens as it is, with nothing to come back to later.
  const decided = useRef(false);
  useEffect(() => {
    if (gate === 'wait' || decided.current) return;
    decided.current = true;
    if (gate === 'in') takeWanted();
  }, [gate]);
  const wanted = useWantedTheme();
  // Daylight's sky moves on with the clock.
  const sky = wanted.look === 'sky';
  useEffect(() => {
    if (!sky) return;
    let at = skyHour();
    const timer = setInterval(() => {
      if (skyHour() === at) return;
      at = skyHour();
      moveSkyOn();
    }, 30_000);
    return () => clearInterval(timer);
  }, [sky]);
  const version = useThemeVersion();
  const reduceMotion = useCalm();
  const themeChoice = useThemeChoice();
  const veil = useSharedValue(0);
  const [veilColour, setVeilColour] = useState<string | null>(null);

  const switchNow = useCallback((scheme: Scheme, accent: AccentId, look: LookId, glass: number, dark: DarkStyle) => {
    applyTheme(scheme, accent, look, glass, dark);
  }, []);

  useEffect(() => {
    const { scheme, accent, look, glass, dark } = currentTheme();
    // Dim is the same colours as black wherever it doesn't apply: nothing to redraw.
    const sameDark = dark === wanted.dark || (!dimApplies(scheme, look, dark) && !dimApplies(wanted.scheme, wanted.look, wanted.dark));
    if (scheme === wanted.scheme && accent === wanted.accent && look === wanted.look && sameDark && glass === wanted.glass) return;
    // Only Liquid Glass changed: no veil and no redraw; the glass draws itself again.
    if (scheme === wanted.scheme && accent === wanted.accent && look === wanted.look && sameDark) {
      switchNow(scheme, accent, look, wanted.glass, dark);
      setGlassLevel(wanted.glass);
      return;
    }
    let cancelled = false;
    // A look's own typefaces arrive first, so no text is drawn in a face that isn't loaded.
    void loadLookFonts(wanted.look).then(() => {
      if (cancelled) return;
      if (reduceMotion) {
        switchNow(wanted.scheme, wanted.accent, wanted.look, wanted.glass, wanted.dark);
        return;
      }
      setVeilColour(paletteFor(wanted.scheme, wanted.accent, wanted.look, wanted.glass, wanted.dark).groupedBackground);
      veil.value = withTiming(1, { duration: 150, easing: EASE_IN_OUT }, (finished) => {
        if (finished) runOnJS(switchNow)(wanted.scheme, wanted.accent, wanted.look, wanted.glass, wanted.dark);
      });
    });
    return () => {
      cancelled = true;
    };
  }, [wanted.scheme, wanted.accent, wanted.look, wanted.glass, wanted.dark, reduceMotion, switchNow, veil]);

  // Drawn again: lift the veil.
  useEffect(() => {
    if (version === 0) return;
    veil.value = withDelay(60, withTiming(0, { duration: 300, easing: EASE_OUT }, (finished) => {
      if (finished) runOnJS(setVeilColour)(null);
    }));
    if (Platform.OS === 'web' && typeof document !== 'undefined') paintPage();
  }, [version, veil]);

  const veilStyle = useAnimatedStyle(() => ({ opacity: veil.value }));
  const dark = currentTheme().scheme === 'dark';
  const navTheme = {
    ...(dark ? DarkTheme : DefaultTheme),
    colors: {
      ...(dark ? DarkTheme : DefaultTheme).colors,
      primary: color.brand,
      background: color.groupedBackground,
      card: color.background,
      text: color.label,
      border: color.separator,
      notification: color.danger,
    },
  };

  // The moment it takes to read this device's sign-in: the page's colour, rather than a flash of the sign-in screen.
  if (gate === 'wait') return <View style={styles.root} />;

  return (
    <ThemeProvider value={navTheme}>
      {/* Appearance's own Reduce motion: every shared animation keeps still, as with the phone's setting. */}
      {themeChoice.reduceMotion && <ReducedMotionConfig mode={ReduceMotion.Always} />}
      <StatusBar style={dark ? 'light' : 'dark'} />
      <WebsiteBanner />
      {/* In a browser: says each new page's name, and puts focus back where you left a page (components/RouteFocus.tsx). */}
      <RouteFocus />
      {/* The pages, with the sidebar layout's menu hovering over their left edge on a wide
          screen. The navigator keeps its place in the tree whether it shows or not. */}
      <SidebarFrame signedIn={signedIn || LIMITED}>
          <Stack
            // Each screen's content is drawn again in the new colours; the tabs
            // redraw their own screens (app/(tabs)/_layout.tsx), so the tab
            // you're on stays chosen.
            // Every page's content keeps clear of a docked sidebar (the tabs do it per tab).
        screenLayout={({ route, options, children }) =>
          route.name === '(tabs)' ? (
            children
          ) : (
            <ClearOfSidebar>
              <Redrawn kind={options.animation === 'fade' ? 'tab' : options.presentation === 'modal' || (route.params as { from?: string } | undefined)?.from === 'map' ? 'sheet' : 'page'}>{children}</Redrawn>
            </ClearOfSidebar>
          )
        }
            screenOptions={({ route, navigation }) => ({
              headerShown: false,
              headerTintColor: color.brand,
              headerTitleStyle: { ...face('semibold'), color: color.label },
              headerStyle: { backgroundColor: color.background },
              // In a browser the page runs on under its bar, which has no ground of its own: PageScroll fades the page out beneath it.
              ...(Platform.OS === 'web' ? { headerTransparent: true, headerShadowVisible: false, headerStyle: { backgroundColor: 'transparent' } } : null),
              contentStyle: { backgroundColor: color.groupedBackground },
              // A browser: a capsule naming the page behind (components/WebBack.tsx).
              ...(Platform.OS === 'web'
                ? {
                    headerTitleAlign: 'center' as const,
                    // The page's title as its heading; none at all when a page draws its own big title
                    // (a gym, a workout), which is its heading instead: an empty one read as nothing.
                    headerTitle: ({ children }: { children: string }) =>
                      children ? (
                        <Txt variant="headline" accessibilityRole="header" level={1} numberOfLines={1}>
                          {children}
                        </Txt>
                      ) : null,
                    headerLeft: ({ label }: { label?: string }) => (
                      <WebBack
                        label={backLabel(navigation.getState().routes, route.key, label)}
                        canGoBack={navigation.canGoBack()}
                        onPress={() => navigation.goBack()}
                        home={signedIn || LIMITED ? { label: 'Home', href: '/' } : { label: 'Sign in', href: '/sign-in' }}
                      />
                    ),
                  }
                : { headerBackTitle: 'Back' }),
              // iPhone: swipe back from anywhere on the screen, not just the edge.
              fullScreenGestureEnabled: true,
              // Android: the same slide-over as iPhone, rather than a fade-up.
              animation: Platform.OS === 'android' ? 'ios_from_right' : 'default',
            })}
          >
            <Stack.Protected guard={signedIn}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen
                name="gym/[id]"
                options={{
                  headerShown: true,
                  title: '',
                  // iOS: the header is frosted glass over the photo, as in Maps.
                  headerTransparent: Platform.OS !== 'android',
                  headerBlurEffect: dark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight',
                  headerShadowVisible: false,
                }}
              />
              <Stack.Screen name="compare" options={{ ...MODAL, headerShown: true, title: 'Compare' }} />
              <Stack.Screen name="workout/[id]" options={{ headerShown: true, title: 'Workout' }} />
              <Stack.Screen name="workouts/index" options={{ headerShown: true, title: 'My workouts' }} />
              <Stack.Screen name="workouts/[id]" options={{ headerShown: true, title: 'Workout' }} />
              {/* A workout someone shared as a link (lib/routineLink.ts): signed out, it waits for sign-in (lib/afterSignIn.ts). */}
              <Stack.Screen name="routine" options={{ headerShown: true, title: 'Workout' }} />
              {/* Build with GymPal: as it was, only now behind sign-in like every page (lib/routeGuard.test.ts). */}
              <Stack.Screen name="ai-workout" options={{ headerShown: true, title: '' }} />
              <Stack.Screen name="train" options={{ headerShown: true, title: 'Workout', gestureEnabled: false }} />
              <Stack.Screen name="plates" options={{ ...MODAL, headerShown: true, title: 'Plates' }} />
              <Stack.Screen name="timer" options={{ headerShown: true, title: 'Interval timer' }} />
              <Stack.Screen name="rep-counter" options={{ headerShown: true, title: 'Count my reps' }} />
              <Stack.Screen name="focus" options={{ headerShown: true, title: 'Focus' }} />
              <Stack.Screen name="warm-up" options={{ headerShown: true, title: 'Warm-up' }} />
              <Stack.Screen name="goals" options={{ headerShown: true, title: 'Goals' }} />
              <Stack.Screen name="checkup" options={{ headerShown: true, title: 'Check-up' }} />
              <Stack.Screen name="strength" options={{ headerShown: true, title: '1-rep max' }} />
              <Stack.Screen name="progress/index" options={{ headerShown: true, title: 'Progress' }} />
              <Stack.Screen name="collection" options={{ headerShown: true, title: 'Collection' }} />
              <Stack.Screen name="recap" options={{ headerShown: true, title: 'Your week' }} />
              <Stack.Screen name="lifetime" options={{ headerShown: true, title: 'Lifetime' }} />
              <Stack.Screen name="welcome" options={{ headerShown: false, animation: 'fade', gestureEnabled: false }} />
              <Stack.Screen name="welcome-back" options={{ headerShown: false, animation: 'fade', gestureEnabled: false }} />
              <Stack.Screen name="machines" options={{ headerShown: true, title: 'Find a machine' }} />
              <Stack.Screen name="meet" options={{ headerShown: true, title: 'Meet in the middle' }} />
              <Stack.Screen name="visits/index" options={{ headerShown: true, title: 'Planned visits' }} />
              <Stack.Screen name="visits/[id]" options={{ headerShown: true, title: 'Your visit' }} />
              <Stack.Screen name="trips/index" options={{ headerShown: true, title: 'Trips' }} />
              <Stack.Screen name="trips/[id]" options={{ headerShown: true, title: 'Trip' }} />
              <Stack.Screen name="card/[id]" options={{ ...MODAL, headerShown: true, title: 'Card' }} />
              <Stack.Screen name="gym-tag" options={{ ...MODAL, headerShown: true, title: 'Which gym?' }} />
              <Stack.Screen name="workout-folder" options={{ ...MODAL, headerShown: true, title: 'Folder' }} />
              <Stack.Screen name="share-workout" options={{ ...MODAL, headerShown: true, title: 'Share' }} />
              <Stack.Screen name="feed/index" options={{ headerShown: true, title: 'Feed' }} />
              <Stack.Screen name="feed/[id]" options={{ headerShown: true, title: 'Workout' }} />
              <Stack.Screen name="friends/index" options={{ headerShown: true, title: 'Friends' }} />
              <Stack.Screen name="friends/[id]" options={{ headerShown: true, title: 'Friend' }} />
              <Stack.Screen name="leaderboard" options={{ headerShown: true, title: 'Leaderboard' }} />
              <Stack.Screen name="templates" options={{ headerShown: true, title: 'Templates' }} />
              <Stack.Screen name="programme" options={{ headerShown: true, title: 'Programme' }} />
              <Stack.Screen name="spend" options={{ headerShown: true, title: 'What you pay' }} />
              <Stack.Screen name="photos" options={{ headerShown: true, title: 'Progress photos' }} />
              <Stack.Screen name="month" options={{ headerShown: true, title: 'Monthly report' }} />
              <Stack.Screen name="calendar" options={{ headerShown: true, title: 'Calendar' }} />
              <Stack.Screen name="year-review" options={{ headerShown: true, title: 'Year in review' }} />
              <Stack.Screen name="globe" options={{ headerShown: true, title: 'Around the world' }} />
              <Stack.Screen name="medals" options={{ headerShown: true, title: 'Your medals' }} />
              <Stack.Screen name="muscles" options={{ headerShown: true, title: 'Muscle map' }} />
              <Stack.Screen name="skyline" options={{ headerShown: true, title: 'Your skyline' }} />
              <Stack.Screen name="import" options={{ headerShown: true, title: 'Import workouts' }} />
              <Stack.Screen name="measurements" options={{ headerShown: true, title: 'Body measurements' }} />
              <Stack.Screen name="session-edit" options={{ headerShown: true, title: 'Edit workout' }} />
              <Stack.Screen name="workout-edit" options={{ headerShown: true, title: 'Your own workout' }} />
              <Stack.Screen name="split-edit" options={{ headerShown: true, title: 'Your own split' }} />
              <Stack.Screen name="exercise-edit" options={{ headerShown: true, title: 'Your own exercise' }} />
              <Stack.Screen name="challenges" options={{ headerShown: true, title: 'Monthly challenge' }} />
              <Stack.Screen name="exercises" options={{ headerShown: true, title: 'Exercises' }} />
              <Stack.Screen name="moderation" options={{ headerShown: true, title: 'Moderation' }} />
              <Stack.Screen name="progress/[exercise]" options={{ headerShown: true, title: '' }} />
              <Stack.Screen name="pro" options={{ ...MODAL, headerShown: true, title: 'GymGO Pro' }} />
              {/* Its list isn't a PageScroll, so its bar keeps to its own row. */}
              <Stack.Screen name="country" options={{ ...MODAL, headerShown: true, title: '', headerTransparent: false, headerStyle: { backgroundColor: color.groupedBackground } }} />
              <Stack.Screen name="appearance" options={{ headerShown: true, title: 'Appearance' }} />
              <Stack.Screen name="reminders" options={{ headerShown: true, title: 'Reminders' }} />
              <Stack.Screen name="workout-settings" options={{ headerShown: true, title: 'Workout settings' }} />
              <Stack.Screen name="account" options={{ headerShown: true, title: 'Account' }} />
            </Stack.Protected>
            {/* Open without an account: signing in (signed out, it's the whole app rather than a sheet over it),
                the legal pages, and Report a bug, so someone who can't get in can still say so. */}
            <Stack.Screen name="sign-in" options={signedIn ? { ...MODAL, headerShown: true, title: '' } : { headerShown: false, animation: 'fade' }} />
            <Stack.Screen name="legal/[doc]" options={{ headerShown: true, title: '' }} />
            <Stack.Screen name="report-bug" options={{ ...MODAL, headerShown: true, title: 'Report a bug' }} />
          </Stack>
      </SidebarFrame>
      {/* GymPal, the AI assistant, in the corner of every signed-in screen, and the website's (which waits to be set up). */}
      {/* The workout in progress, to get back to from any other screen (components/WorkoutBar.tsx). */}
      {signedIn && <WorkoutBar />}
      {/* Workouts finished with no signal, sent once there is one (lib/outbox.ts). */}
      {signedIn && !LIMITED && <OutboxSender />}
      {signedIn && prefs.gymPal && <GymPal />}
      {/* Search everything: ⌘K, or Search in the sidebar (components/CommandPalette.tsx). */}
      {(signedIn || LIMITED) && <CommandPalette />}
      {/* A free account's occasional reminder about Pro, on Home (components/ProNudge.tsx). */}
      {signedIn && <ProNudge />}
      {!!veilColour && <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: veilColour }, veilStyle, { pointerEvents: 'none' }]} />}
    </ThemeProvider>
  );
}

/** A sheet from below, on every platform; on iPhone, with Done to close it (a screen's own button there wins). */
const MODAL = { presentation: 'modal', animation: Platform.OS === 'android' ? 'slide_from_bottom' : 'default', ...SHEET_DONE } as const;

/** The screens above that open as a sheet. */
const SHEET_PATHS = new Set(['/compare', '/plates', '/pro', '/country', '/sign-in', '/report-bug']);

/**
 * In a browser, Escape closes a screen that opened as a sheet, as it would a
 * dialog. In a text field with something typed in it, the first press only
 * leaves the field, so a stray one can't throw away a half-written report.
 */
function useEscapeClosesSheets() {
  const pathname = usePathname();
  useEffect(() => {
    if (Platform.OS !== 'web' || !SHEET_PATHS.has(pathname)) return;
    const onKey = (event: KeyboardEvent) => {
      // An Escape for a dialog over the page (GymPal) closes only that.
      if (event.key !== 'Escape' || event.defaultPrevented || inDialog(event.target)) return;
      const field = document.activeElement;
      const typed =
        field instanceof HTMLTextAreaElement || (field instanceof HTMLInputElement && field.type !== 'checkbox' && field.type !== 'radio');
      if (typed && field.value) {
        field.blur();
        return;
      }
      event.preventDefault();
      if (router.canGoBack()) router.back();
      else router.replace('/');
    };
    // On the way down, before a text field sees it: they stop key presses
    // from travelling any further.
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [pathname]);
}

/** The page behind the app in a browser, so overscroll and the address bar match. */
function paintPage() {
  document.documentElement.dataset.ggScheme = currentTheme().scheme;
  document.documentElement.style.colorScheme = currentTheme().scheme;
  document.documentElement.style.setProperty('--gg-focus', color.brand);
  document.documentElement.style.setProperty('--gg-focus-inner', color.card);
  document.body.style.backgroundColor = color.groupedBackground;
  setGlassLevel(glassLevel());
}
if (Platform.OS === 'web' && typeof document !== 'undefined') paintPage();


const styles = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: color.groupedBackground },
}));
