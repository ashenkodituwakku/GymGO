/**
 * The iOS building blocks the Home, Saved and Profile tabs are made of: a
 * large-title screen, inset grouped sections, and Settings-style rows with a
 * coloured icon tile, a value and a chevron.
 */

import { Children, createContext, isValidElement, startTransition, useContext, useEffect, useId, useOptimistic, useRef, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Pressable } from './motion';
import { useLineReveal } from './craft';
import Animated, { interpolate, runOnJS, useAnimatedReaction, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, type AnimatedRef, type SharedValue } from 'react-native-reanimated';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptic } from '@/lib/haptics';
import { TabBarInset, useBottomClearance, useOverhang } from '@/lib/layout';
import { useActiveSessionName } from '@/lib/activeSession';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { PAGE_COLUMN, ambientGlow, backgroundImage, color, currentLook, currentTheme, face, heroGlowStops, NO_TOUCH, radius, shadow, solidSurfaces, space, themed } from '@/lib/theme';
import { GLASS_FADE, Glass, useGlassLevel } from './Glass';
import { Icon, type IconName } from './Icon';
import { usePageGroundDrawn } from './pageGround';
import { contrast } from '@/lib/looks';
import { useClearOfFloaters } from '@/lib/clearOfFloaters';
import { ScrollMemory, startingY } from './Redrawn';
import { Toggle } from './Toggle';
import { Txt } from './ui';


/**
 * The tab's scrolling page, for what's on it to move it: Home's edit mode
 * scrolls it while a widget is dragged near an edge (components/HomeEditor.tsx).
 */
export interface TabScroll {
  scroller: AnimatedRef<Animated.ScrollView>;
  /** How far it's scrolled, on the UI thread. */
  scrollY: SharedValue<number>;
  /** The room at the top (status bar) and the bottom (tab bar), where dragging scrolls it. */
  insetTop: number;
  insetBottom: number;
}
export const TabScrollContext = createContext<TabScroll | null>(null);
/** Room the workout bar needs under a tab's last card, past the usual gap. */
const WORKOUT_BAR_ROOM = 44;
export const useTabScroll = () => useContext(TabScrollContext);

/**
 * A tab's screen: its own safe area (so the tab bar counts), a scrolling
 * page on the grouped background, and a large title at the top. `overlay`
 * floats over it (Home's + and Done while editing); `scrollEnabled` false
 * holds it still under a finger that's dragging something.
 */
export function TabScreen(props: {
  title: string;
  eyebrow?: string;
  right?: ReactNode;
  /** A soft glow of the accent behind the title (Home), fading as the page scrolls. */
  glow?: boolean;
  /** The date and the title arriving one after the other, the title trailing (Home's greeting): once a visit. */
  reveal?: boolean;
  /** Room between the page's blocks, when they're groups of their own (Home). */
  gap?: number;
  /** How wide the page's column goes, when not PAGE_COLUMN (two columns side by side, components/Columns.tsx). */
  maxWidth?: number;
  overlay?: ReactNode;
  /** Room under the page for the overlay (Home's editing bar). */
  bottomExtra?: number;
  scrollEnabled?: boolean;
  children: ReactNode;
}) {
  return (
    <SafeAreaProvider>
      <TabScreenInner {...props} />
    </SafeAreaProvider>
  );
}

/** Whether Home's greeting has arrived yet this visit. */
let greeted = false;

/** A line of a title arriving after the one before it (craft.tsx), or simply there. */
function RevealLine({ place, on, children }: { place: number; on: boolean; children: ReactNode }) {
  const line = useLineReveal(place, on);
  return (
    <Animated.View ref={line.ref} style={line.style}>
      {children}
    </Animated.View>
  );
}

/** How tall the compact bar is, below the status bar. */
const BAR = 44;
/** Where the large title ends, before it's laid out: far enough down that the bar stays hidden. */
const UNMEASURED = 100000;
/**
 * How far the bar's ground fades in before its compact title starts to:
 * about the large title's line, so the large title rises under it.
 */
const GROUND_RISE = 40;
const WEB = Platform.OS === 'web';

function TabScreenInner({
  title,
  eyebrow,
  right,
  glow = false,
  reveal: revealAsked = false,
  gap,
  maxWidth,
  overlay,
  bottomExtra = 0,
  scrollEnabled = true,
  children,
}: {
  title: string;
  eyebrow?: string;
  right?: ReactNode;
  glow?: boolean;
  reveal?: boolean;
  gap?: number;
  maxWidth?: number;
  overlay?: ReactNode;
  bottomExtra?: number;
  scrollEnabled?: boolean;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const clearance = useBottomClearance();
  // The greeting arrives once a visit: not again when the tab is drawn afresh (a change of colours).
  const [reveal] = useState(() => revealAsked && !greeted);
  useEffect(() => {
    if (reveal) greeted = true;
  }, [reveal]);
  // Something floats at the foot (the tab bar, or a phone's Menu button), not just the screen's edge beside a docked sidebar;
  // and its scroll edge is drawn again when your Liquid Glass level changes.
  const tabBar = useContext(TabBarInset) > insets.bottom + 8;
  useGlassLevel();
  // Past the tab bar, plus any of the tab the phone has laid out below the screen.
  const { measureRef, onLayout, overhang } = useOverhang();
  const bottom = clearance + overhang;
  // While a workout's going, its bar floats at the foot too (components/WorkoutBar.tsx): the last card scrolls clear of it.
  const barRoom = useActiveSessionName() !== null ? WORKOUT_BAR_ROOM : 0;
  const top = insets.top + (Platform.OS === 'web' ? space[6] : space[3]);
  // Where the large title ends: once it has scrolled under the bar, the
  // compact title fades in on a strip of glass, as in iOS. Unknown until
  // the title is laid out, and the bar stays hidden till then (a guess of
  // 96 showed it over the large title on a phone with a tall status bar).
  const [titleBottom, setTitleBottom] = useState(UNMEASURED);
  const scrollY = useSharedValue(0);
  // Where the tab was scrolled, kept across a change of colours (Redrawn
  // draws the tab again from scratch; it used to land back at the top).
  const memory = useContext(ScrollMemory);
  const scroller = useAnimatedRef<Animated.ScrollView>();
  const placed = useRef(false);
  const remember = (y: number) => {
    if (memory) memory.y = y;
  };
  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
      // A browser's wheel never ends a drag: keep its place as it goes (this runs on its one thread anyway).
      if (WEB) runOnJS(remember)(event.contentOffset.y);
    },
    // Where it comes to rest is enough to come back to.
    onEndDrag: (event) => runOnJS(remember)(event.contentOffset.y),
    onMomentumEnd: (event) => runOnJS(remember)(event.contentOffset.y),
  });
  // The bar comes in two steps, as iOS's does: first its ground (the page's colour in a browser, glass on
  // a phone) while the large title rises under it, then the compact title, once the large one has gone.
  // Faded in as one, its title was drawn over the large one, which showed through the half-faded ground.
  // Never before the page has scrolled at all: a title with nothing above it (Saved) starts partly under the bar.
  const groundFrom = Math.max(0, titleBottom - insets.top - BAR - GROUND_RISE);
  const groundTo = Math.max(groundFrom + 1, titleBottom - insets.top - BAR - 8);
  const groundStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [groundFrom, groundTo], [0, 1], 'clamp'),
  }));
  const barStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [titleBottom - insets.top - BAR - 8, titleBottom - insets.top - BAR + 12], [0, 1], 'clamp'),
  }));
  // Shown, the bar takes its own taps, as iOS's does: they went through to
  // the row hidden under it.
  const [barShown, setBarShown] = useState(false);
  useAnimatedReaction(
    () => scrollY.value > titleBottom - insets.top - BAR,
    (shown, before) => {
      if (shown !== before) runOnJS(setBarShown)(shown);
    },
    [titleBottom, insets.top],
  );
  // From the moment the bar's ground starts to fade in: its glass only exists then. A blur kept under a
  // see-through bar still cost the phone its work on every frame of scrolling (a quarter of
  // Home's drawing, measured), even with nothing to show.
  const [barVisible, setBarVisible] = useState(false);
  useAnimatedReaction(
    () => scrollY.value > groundFrom,
    (visible, before) => {
      if (visible !== before) runOnJS(setBarVisible)(visible);
    },
    [groundFrom],
  );
  // Only the glass looks have something behind the page (ambientGlow is null
  // in the others, which have grounds of their own: pixels, bevels, tones).
  // In Standard, behind every tab, a glow that stays put, as strong as your
  // Liquid Glass level, and behind the title (Home, Profile) a brighter one
  // that fades as the page scrolls; in Frost, its blue-and-white page, with
  // no glow of the accent over it.
  // With the sidebar docked the ground is drawn behind the page already, under the sidebar too (pageGround.ts).
  const groundDrawn = usePageGroundDrawn();
  const ambient = groundDrawn ? null : ambientGlow();
  const clear = groundDrawn || ambient !== null;
  const glowing = glow && clear && ambientGlow() !== null && !currentLook().backdrop;
  const glowStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, 280], [1, 0], 'clamp'),
    transform: [{ translateY: interpolate(scrollY.value, [0, 280], [0, -70], 'clamp') }],
  }));
  useClearOfFloaters(scroller, clearance + space[2] + bottomExtra);
  return (
    <View ref={measureRef} onLayout={onLayout} style={[styles.flex, ambient && styles.ground, ambient]}>
      {glowing && (
        <Animated.View style={[styles.glow, { height: insets.top + 440 }, glowStyle, { pointerEvents: 'none' }]} aria-hidden>
          <HeroGlow />
        </Animated.View>
      )}
      <Animated.ScrollView
        ref={scroller}
        // In a browser, what the keyboard moves to is scrolled clear of the frosted bar above and the tab bar below
        // (it came to rest under the tab bar, hidden: Home's Map link, at a phone's width), and of an overlay over the
        // bottom too (Customise Home's editing bar: a widget took focus behind it).
        // The bottom's depth is measured, GymPal's button included (lib/clearOfFloaters.ts).
        style={[styles.screen, clear && styles.clear, Platform.OS === 'web' && ({ scrollPaddingTop: insets.top + BAR } as object)]}
        onScroll={onScroll}
        scrollEventThrottle={16}
        scrollEnabled={scrollEnabled}
        onContentSizeChange={(_width: number, height: number) => {
          // Once there's a page to scroll (a tab drawn again out of sight has none at first).
          if (placed.current || height <= 0) return;
          placed.current = true;
          const y = startingY(memory);
          if (y > 0) scroller.current?.scrollTo({ y, animated: false });
        }}
        // The page scrolls under the floating tab bar, so it makes its own room
        // for it rather than letting iOS guess at insets.
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={[styles.content, gap !== undefined && { gap }, maxWidth !== undefined && { maxWidth }, { paddingTop: top, paddingBottom: bottom + space[8] + bottomExtra + barRoom }]}
        // The scroll bar stops above the tab bar too (the clearance already counts the home indicator).
        scrollIndicatorInsets={{ bottom }}
        automaticallyAdjustsScrollIndicatorInsets={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.titleRow} onLayout={(event) => setTitleBottom(event.nativeEvent.layout.y + event.nativeEvent.layout.height)}>
          <View style={styles.flex}>
            {eyebrow ? (
              <RevealLine place={0} on={reveal}>
                <Txt variant="eyebrow" color={color.labelSecondary}>
                  {eyebrow}
                </Txt>
              </RevealLine>
            ) : null}
            <RevealLine place={eyebrow ? 1 : 0} on={reveal}>
              <Txt variant="largeTitle" accessibilityRole="header">
                {title}
              </Txt>
            </RevealLine>
          </View>
          {right}
        </View>
        <TabScrollContext.Provider value={{ scroller, scrollY, insetTop: insets.top + BAR, insetBottom: bottom }}>{children}</TabScrollContext.Provider>
      </Animated.ScrollView>
      <View style={[styles.bar, { height: insets.top + BAR }, { pointerEvents: barShown ? 'auto' : 'none' }]}>
        {/* A scroll edge. In a browser, the page's colour fading out below the bar, so a row passing under
            isn't cut in two: not a blur, which was re-drawn on every frame of scrolling (a third of what
            was left of Home's drawing, measured) and made an iPhone lag. A phone draws its own blur. */}
        {barVisible && (
          <Animated.View style={[NO_TOUCH, StyleSheet.absoluteFill, groundStyle]}>
            {WEB ? (
              solidSurfaces() ? <Glass kind="bar" style={[NO_TOUCH, StyleSheet.absoluteFill]} /> : <View style={[NO_TOUCH, StyleSheet.absoluteFill, styles.barFade, styles.topFade]} />
            ) : (
              <Glass kind="bar" style={[NO_TOUCH, StyleSheet.absoluteFill]} />
            )}
          </Animated.View>
        )}
        {/* The large title is the heading; this is the same words, for the eye only. */}
        <Animated.View
          style={[styles.barTitle, { paddingTop: insets.top }, barStyle]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          aria-hidden
        >
          <Txt variant="headline" numberOfLines={1}>
            {title}
          </Txt>
        </Animated.View>
      </View>
      {/* And at the bottom, behind the floating tab bar (a browser's): the rows passing under it fade into
          the page, so its names don't sit on the words of a row. A fade of the page's colour, not a blur:
          a blur there was re-drawn on every frame of scrolling, the most costly thing on Home (a third of its
          drawing, measured), and on an iPhone it made scrolling lag. Not on a plate. */}
      {WEB && tabBar && !solidSurfaces() ? <View style={[NO_TOUCH, styles.bottomEdge, styles.bottomFade, { height: bottom + GLASS_FADE }]} /> : null}
      {overlay}
    </View>
  );
}

/**
 * Two soft pools of the accent, one at the top right and a fainter one at
 * the left, fading to nothing well inside their box so no edge ever shows.
 * Stronger in dark, where a faint one would be lost, and the glassier your
 * Liquid Glass level.
 */
function HeroGlow() {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  // Its strengths live in the theme, which keeps the cards over it readable (glowPeak).
  const { scheme, glass } = currentTheme();
  const stops = heroGlowStops(glass, scheme);
  return (
    <Svg width="100%" height="100%">
      <Defs>
        <RadialGradient id={`gm${id}`} cx="82%" cy="6%" r="62%">
          <Stop offset="0" stopColor={color.brand} stopOpacity={stops.main} />
          <Stop offset="0.55" stopColor={color.brand} stopOpacity={stops.mainMid} />
          <Stop offset="1" stopColor={color.brand} stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id={`gs${id}`} cx="8%" cy="30%" r="48%">
          <Stop offset="0" stopColor={color.brand} stopOpacity={stops.side} />
          <Stop offset="1" stopColor={color.brand} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#gm${id})`} />
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#gs${id})`} />
    </Svg>
  );
}

/** A section heading with an optional action on the right ("See all"). */
export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionHeader}>
      {/* A heading, as a Group's is: a screen reader's headings list (VoiceOver's rotor) went from Home's title
          straight past Near you, Saved, Recently viewed and the rest. */}
      <Txt variant="title2" style={styles.flex} accessibilityRole="header" level={2}>
        {title}
      </Txt>
      {/* A full 44 points to tap, in a browser too (where hitSlop does nothing), without moving the words. */}
      {action && onAction ? (
        // Named with its section: "Clear" alone, heard on its own, didn't say what it clears.
        <Pressable onPress={onAction} accessibilityRole="button" accessibilityLabel={`${action}: ${title}`} style={styles.sectionAction}>
          <Txt variant="body" color={color.brand}>
            {action}
          </Txt>
        </Pressable>
      ) : null}
    </View>
  );
}

/** An inset grouped list section, as in Settings. */
export function Group({ header, footer, children }: { header?: string; footer?: string; children: ReactNode }) {
  // Each row keeps the key of where it's written, so one coming or going
  // (Offline gyms, an explainer) doesn't start the rows after it again: the
  // switches below flickered and lost focus when Demo mode was turned on.
  const rows = Children.toArray(children);
  return (
    <View style={styles.group}>
      {header ? (
        // Shown in capitals, read as written (VoiceOver spelt out "GYMGO"), and a heading to jump between.
        <Txt variant="footnote" color={color.labelSecondary} style={styles.groupHeader} accessibilityRole="header" level={2}>
          {header}
        </Txt>
      ) : null}
      <View style={styles.groupBody}>
        {rows.map((row, index) => (
          <View key={isValidElement(row) && row.key != null ? row.key : index}>
            {index > 0 && <View style={styles.separator} />}
            {row}
          </View>
        ))}
      </View>
      {footer ? (
        <Txt variant="footnote" color={color.labelSecondary} style={styles.groupFooter}>
          {footer}
        </Txt>
      ) : null}
    </View>
  );
}

/** Settings-style icon tile colours. */
export const TILE = themed(() => ({
  indigo: color.brandFill,
  green: '#34C759',
  orange: '#FF9500',
  red: '#FF3B30',
  blue: '#007AFF',
  teal: '#30B0C7',
  grey: '#8E8E93',
  pink: '#FF2D55',
}));

/**
 * A settings row's icon on its coloured tile. In the glass looks (Standard,
 * Frost) the tile is lit from the top and rimmed, like the iPhone's own; the
 * solid looks keep it flat. `children` in place of the icon: a brand's own mark.
 */
export function SettingsTile({ icon, tile, children }: { icon?: IconName; tile: string; children?: ReactNode }) {
  const lit = !currentLook().solid;
  // A tile about the card's own colour (Google's white one on a white card) needs an edge to be a tile at all.
  const white = contrast(tile, color.plateSolid) < 1.3;
  return (
    <View style={[styles.tile, { backgroundColor: tile }, lit && styles.tileLit, white && styles.tileEdge]}>
      {children ?? (icon ? <Icon name={icon} size={16} color={color.onBrand} /> : null)}
    </View>
  );
}

/** A settings row's measures, shared by Profile's rows and Account's own. */
export const ROW = { gap: 12, paddingHorizontal: 16, paddingVertical: 8, minHeight: 50, tile: 29 };
/** Where the rule between rows starts: at the text, past the tile. */
export const ROW_RULE_INSET = ROW.paddingHorizontal + ROW.tile + ROW.gap;

/** The chevron at a row's end: pointing on, or down while what it opens is open. */
export function RowChevron({ expanded }: { expanded?: boolean }) {
  return (
    <View style={expanded ? styles.chevronOpen : undefined}>
      <Icon name="chevron" size={13} color={color.labelTertiary} />
    </View>
  );
}

export function Row({
  icon,
  leading,
  tile = TILE.indigo,
  title,
  subtitle,
  value,
  onPress,
  chevron = Boolean(onPress),
  destructive = false,
  toggle,
  expanded,
}: {
  icon?: IconName;
  /** In place of the icon's tile: GymPal's face, say, at the tile's size (ROW.tile). */
  leading?: ReactNode;
  tile?: string;
  title: string;
  subtitle?: string;
  value?: string;
  onPress?: () => void;
  chevron?: boolean;
  destructive?: boolean;
  /** A switch on the right instead of a value. */
  /** `now`: the change goes at once, not as a transition: one kept outside React (useSyncExternalStore), which React
   *  makes at once anyway, so drawing the switch first would only add a redraw. */
  toggle?: { value: boolean; onChange: (value: boolean) => void; now?: boolean };
  /** For a row that opens something under it: whether it's open (its chevron turns down). */
  expanded?: boolean;
}) {
  const body = (
    <View style={styles.row}>
      {leading ?? (icon ? <SettingsTile icon={icon} tile={tile} /> : null)}
      <View style={styles.rowText}>
        {/* Two lines before it shortens: on a narrow phone a one-line title lost its last word. */}
        <Txt variant="body" color={destructive ? color.dangerInk : color.label} numberOfLines={2}>
          {title}
        </Txt>
        {/* Wraps as far as it needs: cut short, an explanation loses its point. */}
        {subtitle ? (
          <Txt variant="footnote" color={color.labelSecondary}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      {value ? (
        <Txt variant="body" color={color.labelSecondary} numberOfLines={2} style={styles.value}>
          {value}
        </Txt>
      ) : null}
      {toggle ? <RowToggle value={toggle.value} onChange={toggle.onChange} now={toggle.now} label={title} /> : null}
      {chevron ? <RowChevron expanded={expanded} /> : null}
    </View>
  );
  // Always the same kind of view, pressable or not: a row whose press came
  // and went (Offline gyms, as it starts saving) was rebuilt and lost focus.
  // With nothing to press it is neither disabled nor one element to a screen
  // reader: marked disabled, it made its own switch read as disabled in a
  // browser, and on a phone it would have taken the switch into itself, out
  // of VoiceOver's and TalkBack's reach.
  return (
    <Pressable
      onPress={
        onPress
          ? () => {
              haptic.tap();
              onPress();
            }
          : undefined
      }
      accessible={!!onPress}
      // Not a keyboard stop of its own then: in a browser a Pressable is a stop unless told otherwise (React
      // Native Web reads tabIndex, not focusable), so a switch's row was a stop that did nothing, with the
      // switch a second Tab after it. Android reads focusable.
      focusable={!!onPress}
      {...(Platform.OS === 'web' ? ({ tabIndex: onPress ? 0 : -1 } as object) : null)}
      accessibilityRole={onPress ? 'button' : undefined}
      aria-expanded={onPress ? expanded : undefined}
      style={({ pressed }) => pressed && onPress && { backgroundColor: color.fill }}
    >
      {body}
    </Pressable>
  );
}

/** A search field that is really a button: it takes you to the search. */
export function SearchButton({ placeholder, onPress }: { placeholder: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      // It takes you to the search: a button, not a search field to type in.
      accessibilityRole="button"
      accessibilityLabel={placeholder || 'Search'}
      style={({ pressed }) => [styles.search, pressed && { opacity: 0.75 }]}
    >
      {/* On the grey fill, so the grey made for it. */}
      <Icon name="search" size={17} color={color.labelSecondaryOnFill} />
      <Txt variant="body" color={color.labelSecondaryOnFill} style={styles.flex}>
        {placeholder}
      </Txt>
    </Pressable>
  );
}

/**
 * A row's switch. In a browser it moves under your finger at once (useOptimistic) and the change follows as a
 * transition React can pause: most switches change the whole app's settings, which redraws most of it (GymPal's
 * took up to a fifth of a second with the CPU slowed). A phone's switch is the system's own and moves at once anyway,
 * and there the change stays immediate, so the haptic after it (below) knows Haptics has just come on.
 */
function RowToggle({ value, onChange, now = false, label }: { value: boolean; onChange: (value: boolean) => void; now?: boolean; label: string }) {
  const [on, show] = useOptimistic(value);
  const deferred = Platform.OS === 'web' && !now;
  return (
    <Toggle
      value={deferred ? on : value}
      onValueChange={(next) => {
        if (deferred)
          startTransition(() => {
            show(next);
            onChange(next);
          });
        else onChange(next);
        // After the change: the Haptics switch buzzed going off and was silent coming on.
        haptic.select();
      }}
      accessibilityLabel={label}
    />
  );
}

const styles = themed(() => StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: color.groupedBackground },
  ground: { backgroundColor: color.groupedBackground },
  clear: { backgroundColor: 'transparent' },
  glow: { position: 'absolute', top: 0, left: 0, right: 0 },
  content: { paddingHorizontal: space[4], gap: space[5], width: '100%', maxWidth: PAGE_COLUMN, alignSelf: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space[3] },
  bar: { position: 'absolute', top: 0, left: 0, right: 0, overflow: Platform.OS === 'web' ? 'visible' : 'hidden' },
  // Its glass reaches past it to fade out (Glass's `fade`), without taking the taps there.
  barFade: { bottom: -GLASS_FADE },
  bottomEdge: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  // The page's colour, solid under the tab bar (whose top is GLASS_FADE and the bar's 8-point gap below this's top), gone above it.
  bottomFade: backgroundImage(`linear-gradient(0deg, ${color.groupedBackground} 0%, ${color.groupedBackground} calc(100% - ${GLASS_FADE + 8}px), transparent 100%)`),
  // The page's colour behind the title, fading out over the last few points below the bar.
  topFade: backgroundImage(`linear-gradient(180deg, ${color.groupedBackground} 0%, ${color.groupedBackground} calc(100% - ${GLASS_FADE}px), transparent 100%)`),
  barTitle: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space[8] + space[6] },

  sectionHeader: { flexDirection: 'row', alignItems: 'baseline', gap: space[2], marginBottom: -space[2] },
  sectionAction: { paddingVertical: 11, paddingHorizontal: space[2], marginVertical: -11, marginHorizontal: -space[2] },

  group: { gap: 6 },
  // Semibold and opened up a little, so a section's name reads as a heading over its card.
  groupHeader: { paddingHorizontal: space[4], letterSpacing: 0.5, textTransform: 'uppercase', ...face('semibold') },
  groupFooter: { paddingHorizontal: space[4] },
  // The same corners as the app's other cards, so a list sits flush with the card above it.
  groupBody: { backgroundColor: color.plate, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden', ...shadow.plate },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: color.separator, marginLeft: ROW_RULE_INSET },

  row: { flexDirection: 'row', alignItems: 'center', gap: ROW.gap, paddingHorizontal: ROW.paddingHorizontal, minHeight: ROW.minHeight, paddingVertical: ROW.paddingVertical },
  tile: { width: ROW.tile, height: ROW.tile, borderRadius: 7, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  // Lit from the top (the gradient paints over the tile's colour) and rimmed.
  tileLit: {
    boxShadow: 'inset 0px 0.5px 0px rgba(255, 255, 255, 0.4), inset 0px -0.5px 0px rgba(0, 0, 0, 0.12), 0px 1px 2px rgba(0, 0, 0, 0.12)',
    ...backgroundImage('linear-gradient(180deg, rgba(255, 255, 255, 0.28) 0%, rgba(255, 255, 255, 0) 60%, rgba(0, 0, 0, 0.08) 100%)'),
  },
  tileEdge: { borderWidth: StyleSheet.hairlineWidth, borderColor: color.separator },
  chevronOpen: { transform: [{ rotate: '90deg' }] },
  // Never squeezed below 45% by a value: with the largest text, a value took the room and "Compare" broke mid-word.
  rowText: { flex: 1, gap: 1, minWidth: '45%' },
  value: { maxWidth: '45%' },

  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    height: 44,
    paddingHorizontal: space[3],
    borderRadius: radius.pill,
    backgroundColor: color.fill,
    // Glass's edge in a glass look.
    ...shadow.rim,
  },
}));
