/**
 * Draws a screen again from scratch when the colours change (dark mode, an
 * accent), so every style and colour on it is read afresh. (Liquid Glass
 * alone draws it again in place: see useGlassRedraw.)
 *
 * Only a screen's own content is drawn again, never the navigator: the
 * native screens, the stack you're in and the tab you're on stay exactly as
 * they were. (Rebuilding the whole navigator, as GymGO first did, threw the
 * native screens away and had to put the navigation back afterwards, which a
 * phone didn't always manage.)
 *
 * The page keeps its place: where it was scrolled to is held here, outside
 * what's drawn again, and PageScroll goes back there. (Choosing an accent at
 * the foot of Appearance used to land you back at its top.)
 *
 * Every screen also comes in smoothly (see ScreenIn): a tab fades up as it
 * lifts a little into place when you switch to it; in a browser, whose stack
 * has no slide of its own, a page rises into place as it opens and comes back
 * up from a little dimmed when you return to it. A phone's pages already
 * slide in, natively, so there they're left be. Outside what's drawn again,
 * so a change of colours doesn't replay it.
 */

import { useFocusEffect } from 'expo-router';
import { Fragment, createContext, useCallback, useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { Platform, StyleSheet, View, type ViewInstance } from 'react-native';
import Animated, { ReduceMotion, interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { skyStep, subscribeGlass, subscribeTheme, themeVersion } from '@/lib/theme';
import { motionReducedHere } from '@/lib/themePrefs';
import { useGlassLevel } from './Glass';
import { SLIDE_MS, slideOver, slides, swipedBack } from './stackSlide';
import { EASE_SCREEN, EASE_SCREEN_CSS } from './motion';

/** The theme's version, redrawing whoever reads it when the colours change. */
export function useThemeVersion(): number {
  return useSyncExternalStore(subscribeTheme, themeVersion, themeVersion);
}

/**
 * Draws the calling screen again in place when Liquid Glass alone changes:
 * its cards' fill and rims and the glow behind them follow the level. Every
 * screen calls it (a test checks). Unlike a change of colours, nothing is
 * thrown away, so focus, scroll and whatever was picked all stay.
 */
export function useGlassRedraw(): void {
  useGlassLevel();
  // And as Daylight's sky moves on with the clock, its cards' colours with it.
  useSyncExternalStore(subscribeGlass, skyStep, skyStep);
}

/**
 * How far a screen's page is scrolled, kept across a redraw. `restore` is
 * set only by a redraw: a page that's new to the screen (a workout's summary
 * in place of the workout, a programme in place of its choices) starts at
 * its top, not at the old page's place.
 */
export interface ScrollPlace {
  y: number;
  restore: boolean;
}
export const ScrollMemory = createContext<ScrollPlace | null>(null);

/** Where a scroll view drawn just now starts: the page's place after a redraw, else the top (remembered from now on). */
export function startingY(memory: ScrollPlace | null): number {
  if (!memory) return 0;
  const y = memory.restore ? memory.y : 0;
  memory.restore = false;
  memory.y = y;
  return y;
}

/** How a screen comes in: a tab, or a page of the stack. */
export type ScreenKind = 'tab' | 'page' | 'sheet';

/** What had focus as a screen was drawn again, by its role and name, to find what replaces it. A browser only. */
type FocusMark = { role: string | null; label: string | null; placeholder: string | null; text: string };

function markFocus(): FocusMark | null {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return null;
  const element = document.activeElement as HTMLElement | null;
  if (!element || element === document.body) return null;
  const mark = {
    role: element.getAttribute('role'),
    label: element.getAttribute('aria-label'),
    placeholder: element.getAttribute('placeholder'),
    text: (element.innerText ?? '').trim().slice(0, 80),
  };
  // Nothing to know it again by: better left than put on the wrong control.
  return mark.label === null && mark.placeholder === null && mark.text === '' ? null : mark;
}

/** Focus the control drawn in the marked one's place, if focus was lost with it (a frame or two later at most). */
function refocus(mark: FocusMark, frames = 0): void {
  if (typeof document === 'undefined') return;
  if (document.activeElement && document.activeElement !== document.body) return;
  const candidates = [...document.querySelectorAll<HTMLElement>(mark.role ? `[role="${CSS.escape(mark.role)}"]` : 'button, a[href], input, textarea, [tabindex]')];
  const found = candidates.find((candidate) =>
    mark.label !== null
      ? candidate.getAttribute('aria-label') === mark.label
      : mark.placeholder !== null
        ? candidate.getAttribute('placeholder') === mark.placeholder
        : (candidate.innerText ?? '').trim().slice(0, 80) === mark.text,
  );
  if (found) found.focus({ preventScroll: true });
  else if (frames < 3) requestAnimationFrame(() => refocus(mark, frames + 1));
}

export function Redrawn({ children, kind = 'page', focused, inView = true }: { children: ReactNode; kind?: ScreenKind; focused?: boolean; inView?: boolean }) {
  const themeNow = useThemeVersion();
  // A tab out of sight (or under a page opened over the tabs) takes new colours when it's next shown: a change of
  // colours drew all four tabs from scratch at once, three of them unseen, and the page froze for half a second.
  const shownVersion = useRef(themeNow);
  if (inView) shownVersion.current = themeNow;
  const version = shownVersion.current;
  const memory = useRef<ScrollPlace>({ y: 0, restore: false }).current;
  // Drawn again for new colours: the page that comes back goes back to its place.
  const drawn = useRef(version);
  // And what had focus gets it back: drawn from scratch, the control you'd just used (Dark, a text size, on
  // Appearance) went, and focus with it, to the page itself, so a screen reader said nothing and Tab began again.
  const focusMark = useRef<FocusMark | null>(null);
  if (drawn.current !== version) {
    drawn.current = version;
    memory.restore = true;
    focusMark.current = markFocus();
  }
  useLayoutEffect(() => {
    const mark = focusMark.current;
    focusMark.current = null;
    if (mark) refocus(mark);
  }, [version]);
  return (
    <ScrollMemory.Provider value={memory}>
      <ScreenIn kind={kind} focused={focused !== false}>
        <Fragment key={version}>{children}</Fragment>
      </ScreenIn>
    </ScrollMemory.Provider>
  );
}

/**
 * How a screen comes in: from how faded and how far below its place (in
 * points), over how long. Small distances: the screen glides into place, it
 * doesn't fly in.
 */
type Motion = { opacity: number; y: number; x?: number; scale?: number; duration: number };
/**
 * A tab you switch to: the most frequent move in the app, so the least
 * motion, a quick fade and no lift (the more often something's done, the
 * less it should animate).
 */
const TAB: Motion = { opacity: 0.2, y: 0, duration: 200 };
/**
 * A page opening, in a browser: from the side you're heading to, as a phone's
 * does, gliding the last of the way in; and from the other side, the page you
 * come back to, so which way you went can be felt. A wide window, where a
 * page is a column in the middle, rises instead. Long and soft at the end:
 * most of the way there in the first 150ms, so it never feels waited for.
 */
const PAGE: Motion = { opacity: 0, y: 0, x: 44, duration: 420 };
const BACK: Motion = { opacity: 0.35, y: 0, x: -28, duration: 380 };
const PAGE_WIDE: Motion = { opacity: 0, y: 16, duration: 380 };
const BACK_WIDE: Motion = { opacity: 0.5, y: 0, scale: 0.992, duration: 300 };
/** A sheet's page (Pro, Compare, a card): up from below, coming to its full size. */
const SHEET: Motion = { opacity: 0, y: 56, scale: 0.975, duration: 440 };
const phoneWide = () => typeof window !== 'undefined' && window.innerWidth < 600;
const GLIDE_IN = 'cubic-bezier(0.16, 1, 0.3, 1)';

function ScreenIn({ kind, focused, children }: { kind: ScreenKind; focused: boolean; children: ReactNode }) {
  if (Platform.OS === 'web') return <ScreenInBrowser kind={kind} focused={focused}>{children}</ScreenInBrowser>;
  // A phone's stack slides its pages in itself.
  if (kind !== 'tab') return <>{children}</>;
  return <TabIn focused={focused}>{children}</TabIn>;
}

/**
 * In a browser, the browser itself runs the fade and the lift (the Web
 * Animations API), off the page's own work: a screen that takes a moment to
 * draw the first time can't stall it halfway, and it starts from the
 * beginning on the first frame anyone sees. Nothing is left on the screen
 * afterwards (no lasting transform under its fixed parts).
 */
function ScreenInBrowser({ kind, focused, children }: { kind: ScreenKind; focused: boolean; children: ReactNode }) {
  const ref = useRef<ViewInstance>(null);
  /** Waiting to dim, once the page opened over it has slid across (`data-gg-waiting`, which finish.web.ts dims). */
  const dimming = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** The arrival this started, to stop if another starts: not asked of the page (getAnimations made the browser work out every style on it, at each tab switched to). */
  const arriving = useRef<Animation | null>(null);

  const play = useCallback((motion: Motion) => {
    const element = ref.current as unknown as HTMLElement | null;
    if (!element || typeof element.animate !== 'function') return;
    arriving.current?.cancel();
    arriving.current = null;
    clearTimeout(dimming.current);
    element.removeAttribute('data-gg-waiting');
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || motionReducedHere()) return;
    arriving.current = element.animate(
      [
        { opacity: motion.opacity, transform: `translate(${motion.x ?? 0}px, ${motion.y}px) scale(${motion.scale ?? 1})` },
        { opacity: 1, transform: 'translate(0, 0) scale(1)' },
      ],
      { duration: motion.duration, easing: motion === TAB ? EASE_SCREEN_CSS : GLIDE_IN },
    );
  }, []);

  // Opening, and a tab switched to: before the first frame is painted, so it never flashes up first.
  useLayoutEffect(() => {
    // A phone's page slides in over the one before it, whole (stackSlide.web.ts).
    if (kind !== 'tab' && slideOver(ref.current, kind === 'sheet')) return;
    if (kind === 'sheet') play(SHEET);
    else if (kind === 'page') play(phoneWide() ? PAGE : PAGE_WIDE);
    else if (focused) play(TAB);
  }, [kind, focused, play]);

  // Coming back from a page opened over this screen (a tab or a page): up from a little dimmed.
  // A tab switched to has just played its own arrival, which cleared the dimming.
  useFocusEffect(
    useCallback(() => {
      const back = ref.current as unknown as HTMLElement | null;
      clearTimeout(dimming.current);
      // Back by the browser's own button: it comes up from a little dimmed. Slid back to, it's there already.
      if (back?.hasAttribute?.('data-gg-waiting') && swipedBack()) back.removeAttribute('data-gg-waiting');
      else if (back?.hasAttribute?.('data-gg-waiting')) play(phoneWide() ? BACK : BACK_WIDE);
      // Left for a page over it, or another tab: it waits dimmed, out of sight, so it doesn't flash bright on the way back.
      return () => {
        const element = ref.current as unknown as HTMLElement | null;
        if (!element?.setAttribute) return;
        const wait = () => element.setAttribute('data-gg-waiting', '');
        if (slides()) dimming.current = setTimeout(wait, SLIDE_MS + 60);
        else wait();
      };
    }, [play]),
  );

  return (
    <View ref={ref} style={styles.fill}>
      {children}
    </View>
  );
}

/** A tab on a phone: faded up and lifted into place on the UI thread; out of sight, it waits at nothing. */
function TabIn({ focused, children }: { focused: boolean; children: ReactNode }) {
  const shown = useSharedValue(0);
  useLayoutEffect(() => {
    shown.value = focused ? withTiming(1, { duration: TAB.duration, easing: EASE_SCREEN, reduceMotion: ReduceMotion.System }) : 0;
  }, [focused, shown]);
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(shown.value, [0, 1], [TAB.opacity, 1]),
    transform: [{ translateY: (1 - shown.value) * TAB.y }],
  }));
  return <Animated.View style={[styles.fill, style]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
