/**
 * The material things float on.
 *
 * iOS 26 and later: Apple's own Liquid Glass (UIGlassEffect, through
 * expo-glass-effect). It is rendered by the system, so it bends the map
 * behind it, catches light at its edges and, when `interactive`, flexes
 * under a finger, exactly as system controls do.
 *
 * In a browser, the browser's own glass (liquidGlass.web.ts): a light blur
 * that bends the map along the rim (Chrome and Edge), with a bright edge:
 * WebGlassControl for buttons, WebGlassSheet for sheets, a strip for bars.
 *
 * Everywhere else there is no real glass, so this builds the closest honest
 * imitation from parts:
 *  - a backdrop: the system blur material on older iPhones, and a bright
 *    wash on Android, where a live blur over a map costs frames and the map
 *    view often can't be sampled anyway;
 *  - an optional tint, for prominent buttons;
 *  - a sheen, light falling from the top edge;
 *  - a specular rim, the bright hairline edge that makes glass read as glass.
 *
 * `kind` picks what a surface is for:
 *  - `control`: buttons and pills over the map;
 *  - `sheet`: a sheet's surface, or a card of words over the map or a page,
 *    with a thicker wash and more blur than a button's, so small grey words
 *    on it stay readable;
 *  - `bar`: a frosted strip for content scrolling under a pinned header,
 *    which is always a blur, never glass on glass (with `fade`, in a
 *    browser, it melts away at one end: a scroll edge).
 *
 * While a dark map shows in light mode (Deep blue), buttons and sheets keep
 * more of their white wash, for the words on them (`floor`).
 *
 * How solid each surface is comes from the theme's `glassWash*` colours:
 * by default clear, as Apple's glass is (a control's wash 20% white, a
 * sheet's 60%, a bar's 80%; Android, with no blur under it, more). The
 * imitation lays it over its blur; real Liquid Glass, which keeps its own
 * words readable, takes under a third of it as its tint (`appleTint`):
 * with all of it, Apple's glass was a milky plate that barely showed the map.
 *
 * How solid is yours to choose: the Liquid Glass percentage in Appearance
 * (GLASS_DEFAULT in theme.ts) moves all three together, and at 0% every
 * surface is a solid plate, as in the solid looks.
 *
 * One component, so every glass surface changes together.
 */

import { BlurView } from 'expo-blur';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Platform, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewInstance, type ViewStyle } from 'react-native';
import { glassK, glassMark, installLiquidGlass, refractionFor, sheetBlur, sheetRefraction } from './liquidGlass';
import { ScreenShownContext } from '@/lib/screenShown';
import { backgroundImage, color, currentLook, currentTheme, type GlassLayer, glassLevel, glassWash, NO_TOUCH, shadow, solidSurfaces, subscribeGlass, themed } from '@/lib/theme';
import { darkMapInLight, darkMapShown, mapStyle, subscribeDarkMap, type MapStyleId } from '@/lib/mapStyles';
import { mix, over, readable } from '@/lib/looks';

/** True when the device draws Apple's real Liquid Glass. */
export const HAS_LIQUID_GLASS =
  Platform.OS === 'ios' && isLiquidGlassAvailable() && isGlassEffectAPIAvailable();

export type GlassKind = 'control' | 'sheet' | 'bar';

/** How far a fading strip (`fade`) reaches past its bottom, in a browser, fading out over it. */
export const GLASS_FADE = 16;

/**
 * Your Liquid Glass level, drawing whoever reads it again when it changes (without redrawing the screen). In a tab
 * out of sight it stays at the level it was drawn at until the tab's shown (lib/screenShown.ts): a change of level
 * drew all four tabs again, three of them unseen.
 */
export function useGlassLevel(): number {
  const shown = useContext(ScreenShownContext);
  const drawnAt = useRef<number | null>(null);
  const subscribe = useCallback(
    (onChange: () => void) => {
      const stop = subscribeGlass(onChange);
      if (!shown) return stop;
      shown.listeners.add(onChange);
      return () => {
        stop();
        shown.listeners.delete(onChange);
      };
    },
    [shown],
  );
  const read = () => {
    if (!shown || shown.now || drawnAt.current === null) drawnAt.current = glassLevel();
    return drawnAt.current;
  };
  return useSyncExternalStore(subscribe, read, read);
}

const layerOf = (kind: GlassKind): GlassLayer => (kind === 'bar' ? 'bar' : kind === 'sheet' ? 'thick' : 'thin');

/** How solid a surface of each kind is, the same on every device: at your level, or at one being tried. */
const floor = (kind: GlassKind, level?: number): string => {
  const wash = level !== undefined ? glassWash(layerOf(kind), level, currentTheme().scheme) : kind === 'bar' ? color.glassWashBar : kind === 'sheet' ? color.glassWashThick : color.glassWashThin;
  // Over a dark map in light mode, on a phone, as solid as the browser keeps it there (liquidGlass.web.ts does it with CSS).
  if (Platform.OS === 'web' || kind === 'bar' || !darkMapShown() || currentTheme().scheme === 'dark') return wash;
  return atLeast(wash, kind === 'sheet' ? 0.9 : 0.82);
};

/** A wash colour made at least this solid, keeping its colour. */
function atLeast(wash: string, alpha: number): string {
  return wash.replace(/,\s*([\d.]+)\)$/, (whole, now: string) => (Number(now) >= alpha ? whole : `, ${alpha})`));
}

/**
 * An ink for words on a button's glass over the map ("Search this area"),
 * readable over every colour of the map you're on: the accent on clear glass
 * over the bay came to 3.6:1. Each of the map's colours (its land, water,
 * parks and roads, a little brighter, as the glass's filter makes them)
 * under the button's wash, or the wash a dark map keeps (liquidGlass.web.ts).
 * In dark mode the dark map's colours; Deep blue's are its own either way.
 */
export function inkOnMapGlass(ink: string, map: MapStyleId): string {
  const scheme = currentTheme().scheme;
  const style = mapStyle(map);
  const colours = scheme === 'dark' && !style.appleDark ? ['#17171A', '#1C1C1F', '#37373C'] : Object.values(style.preview);
  const wash = darkMapInLight(map, scheme) ? 'rgba(248, 248, 251, 0.82)' : color.glassWashThin;
  const grounds = colours.map((ground) => over(mix(ground, '#FFFFFF', 0.06), wash));
  return readable(ink, grounds, scheme, 4.6);
}

/** Real Liquid Glass's tint: 30% of the wash, so the glass is clear and bends what's behind, as Apple's own is, and your level still counts. */
const appleTint = (kind: GlassKind, level?: number): string =>
  floor(kind, level).replace(/,\s*([\d.]+)\)$/, (_, alpha: string) => `, ${Math.round(Number(alpha) * 30) / 100})`);

/** Whether a dark map is on screen under light glass, drawing whoever reads it again when that changes. */
function useDarkMap(): boolean {
  return useSyncExternalStore(subscribeDarkMap, darkMapShown, darkMapShown);
}

export function Glass({
  kind = 'control',
  style,
  children,
  tint,
  interactive = false,
  clear = false,
  level,
  fade = false,
}: {
  kind?: GlassKind;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  /** Tinted glass, for a prominent button. */
  tint?: string;
  /** Let the glass flex and glint under a finger (iOS 26). */
  interactive?: boolean;
  /** The more transparent Liquid Glass variant, for controls over busy imagery. */
  clear?: boolean;
  /** A Liquid Glass level to draw instead of yours, for a preview while you choose. */
  level?: number;
  /**
   * A bar as a scroll edge (iOS 26's): in a browser the strip fades out over
   * its last `GLASS_FADE` points instead of ending in a line (give it that
   * much room below what it covers), and takes a button's thin wash, its
   * blur hiding the rows under it, so it doesn't stand out whiter than the
   * glass or page it lies on. Phones draw it as before.
   */
  fade?: boolean;
}) {
  useGlassLevel();
  useDarkMap();
  // A look drawn in solid plates (every look but Standard and Frost), or Liquid
  // Glass at 0%: no glass at all, just the card colour, the look's shadow
  // and, for a tinted button, its tint.
  if (level === undefined ? solidSurfaces() : currentLook().solid || level === 0) {
    // A solid sheet in the glass look is the page's grey, like Filters', so the white cards on it still stand out.
    const plate = kind === 'bar' ? color.background : kind === 'sheet' && !currentLook().solid ? color.groupedBackground : color.card;
    return (
      <View
        style={[
          styles.continuous,
          { backgroundColor: tint ?? plate },
          kind === 'control' ? shadow.float : kind === 'sheet' ? shadow.card : null,
          style,
        ]}
      >
        {children}
      </View>
    );
  }
  if (HAS_LIQUID_GLASS && kind !== 'bar') {
    return (
      <GlassView
        style={[styles.continuous, style]}
        glassEffectStyle={clear ? 'clear' : 'regular'}
        // Clear, bending and glinting at the edges, with a touch of the wash so the level still counts.
        tintColor={tint ?? appleTint(kind, level)}
        isInteractive={interactive}
        // GymGO's own light or dark, not the phone's: it was fixed to light,
        // which left pale glass under white text in dark mode.
        colorScheme={dark() ? 'dark' : 'light'}
      >
        {children}
      </GlassView>
    );
  }

  // In the browser, controls get the tab bar's own glass: a blur that also
  // bends the map near the edges (Chrome and Edge), sized to each control.
  // A preview at a level being chosen (Appearance) gets it too, at that level.
  if (Platform.OS === 'web' && kind === 'control' && !tint) {
    return (
      <WebGlassControl style={style} clear={clear} level={level}>
        {children}
      </WebGlassControl>
    );
  }

  // A bar in a browser: its own blur, with the mask for `fade` on the same
  // view (a mask on a view round a blur stops the blur seeing past it).
  if (Platform.OS === 'web' && kind === 'bar' && !tint) {
    installLiquidGlass();
    return (
      <View {...{ dataSet: fade ? { glass: 'strip', fade: '' } : { glass: 'strip' } }} style={[styles.clip, styles.continuous, style]}>
        <View style={[NO_TOUCH, StyleSheet.absoluteFill, { backgroundColor: floor(fade ? 'control' : kind, level) }]} />
        {children}
      </View>
    );
  }

  // And sheets: their own blur, bent along the rim once they're still.
  if (Platform.OS === 'web' && kind === 'sheet' && !tint) {
    return (
      <WebGlassSheet style={style} level={level}>
        {children}
      </WebGlassSheet>
    );
  }

  const shape = cornerShape(style);
  const thick = kind !== 'control';

  return (
    <View style={[styles.clip, styles.continuous, style]}>
      <Backdrop thick={thick} wash={floor(kind, level)} level={level ?? glassLevel()} />
      {tint ? <View style={[NO_TOUCH, StyleSheet.absoluteFill, { backgroundColor: tint, opacity: 0.92 }]} /> : null}
      {kind !== 'bar' ? <View style={[NO_TOUCH, StyleSheet.absoluteFill, shape, tint ? styles.sheenOnTint : level === undefined ? styles.sheen : backgroundImage(sheen(level))]} /> : null}
      {kind !== 'bar' ? <View style={[NO_TOUCH, StyleSheet.absoluteFill, shape, styles.rim, level === undefined ? null : { boxShadow: rim(level) }]} /> : null}
      {children}
    </View>
  );
}

function WebGlassControl({ style, clear, level, children }: { style?: StyleProp<ViewStyle>; clear: boolean; level?: number; children?: ReactNode }) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  installLiquidGlass();
  // At a level being tried: its frost (the CSS reads --gg-glass-k, set here for this glass alone) and its wash.
  const node = useRef<ViewInstance>(null);
  useLayoutEffect(() => {
    const element = node.current as unknown as HTMLElement | null;
    if (level === undefined) element?.style.removeProperty('--gg-glass-k');
    else element?.style.setProperty('--gg-glass-k', glassK(level).toFixed(3));
  }, [level]);
  const wash = level === undefined ? styles.washThin : { backgroundColor: glassWash('thin', level, currentTheme().scheme) };
  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (!size || Math.round(size.width) !== Math.round(width) || Math.round(size.height) !== Math.round(height)) setSize({ width, height });
  };
  // Too small to bend (measured inside something hidden): still the plain glass, not a bare box.
  const plain = { dataSet: { glass: 'control' } };
  const corner = cornerShape(style);
  const bent = size ? refractionFor(size.width, size.height, cornerRadius(corner)) : null;
  const mark = bent && Object.keys(bent).length > 0 ? bent : plain;
  return (
    <View ref={node} {...mark} onLayout={onLayout} style={[styles.clip, style, clear && styles.webClear]}>
      <View {...glassMark('wash')} style={[NO_TOUCH, StyleSheet.absoluteFill, corner, wash]} />
      <View style={[NO_TOUCH, StyleSheet.absoluteFill, corner, level === undefined ? styles.sheenWeb : backgroundImage(sheen(level, WEB_SHEEN))]} />
      {children}
    </View>
  );
}

/**
 * A sheet's glass in a browser: a blur (more the clearer your level) under
 * the sheet's wash, a bright edge, and, in Chrome and Edge, the map bent
 * along its rim. A lens fits one size, so while the sheet is moving (dragged,
 * or easing to a stop) it's the plain blur, and it bends again a moment
 * after it stops.
 */
function WebGlassSheet({ style, level, children }: { style?: StyleProp<ViewStyle>; level?: number; children?: ReactNode }) {
  installLiquidGlass();
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  // Being dragged or easing to a stop: on a touch screen its blur rests meanwhile (liquidGlass.web.ts).
  const [moving, setMoving] = useState(false);
  const latest = useRef<{ width: number; height: number } | null>(null);
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (settle.current) clearTimeout(settle.current);
  }, []);
  const node = useRef<ViewInstance>(null);
  useLayoutEffect(() => {
    const element = node.current as unknown as HTMLElement | null;
    if (level === undefined) element?.style.removeProperty('--gg-glass-blur');
    else element?.style.setProperty('--gg-glass-blur', `${sheetBlur(level)}px`);
  }, [level]);
  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    const was = latest.current;
    latest.current = { width, height };
    if (was && Math.round(was.width) === Math.round(width) && Math.round(was.height) === Math.round(height)) return;
    if (!was) {
      setSize({ width, height });
      return;
    }
    // Moving: no lens until it stops.
    setSize(null);
    setMoving(true);
    if (settle.current) clearTimeout(settle.current);
    settle.current = setTimeout(() => {
      settle.current = null;
      setSize(latest.current);
      setMoving(false);
    }, 180);
  };
  const corner = cornerShape(style);
  const mark = size ? sheetRefraction(size.width, size.height, cornerRadius(corner)) : null;
  const wash = { backgroundColor: floor('sheet', level) };
  return (
    <View ref={node} {...(mark && Object.keys(mark).length > 0 ? mark : { dataSet: moving ? { glass: 'sheet', moving: '' } : { glass: 'sheet' } })} onLayout={onLayout} style={[styles.clip, style]}>
      <View {...glassMark('wash')} style={[NO_TOUCH, StyleSheet.absoluteFill, corner, wash]} />
      {/* The page's colour, shown in place of the blur while it or the map moves, on a touch screen. */}
      <View {...glassMark('hold')} style={[NO_TOUCH, StyleSheet.absoluteFill, corner, styles.hold]} />
      <View style={[NO_TOUCH, StyleSheet.absoluteFill, corner, level === undefined ? styles.sheenWeb : backgroundImage(sheen(level, WEB_SHEEN))]} />
      {children}
    </View>
  );
}

/** The imitation's backdrop: a blur where it's cheap (iPhone, browser), always under the same solid wash. */
function Backdrop({ thick, wash: colour, level }: { thick: boolean; wash: string; level: number }) {
  const wash = <View style={[NO_TOUCH, StyleSheet.absoluteFill, { backgroundColor: colour }]} />;
  if (Platform.OS === 'ios') {
    return (
      <>
        <BlurView intensity={100} tint={iosMaterial(thick, level)} style={[NO_TOUCH, StyleSheet.absoluteFill]} />
        {wash}
      </>
    );
  }
  if (Platform.OS === 'web') {
    return (
      // The glassier, the more it blurs (as the wash over it thins).
      <BlurView intensity={Math.round((thick ? 50 : 30) + level * (thick ? 0.4 : 0.35))} tint={dark() ? 'dark' : 'light'} style={[NO_TOUCH, StyleSheet.absoluteFill]}>
        {wash}
      </BlurView>
    );
  }
  return wash;
}

/**
 * The system material under an older iPhone's imitation glass, thinner the
 * glassier you've set it (a sheet a step thicker than a control): at the
 * default a control's is thin, a sheet's the regular one. It was always the
 * thick material, nearly opaque on its own, so the Liquid Glass level hardly
 * changed anything on an iPhone before iOS 26.
 */
function iosMaterial(thick: boolean, level: number) {
  const steps = ['systemUltraThinMaterial', 'systemThinMaterial', 'systemMaterial', 'systemThickMaterial'] as const;
  const at = level >= 80 ? 0 : level >= 50 ? 1 : level >= 25 ? 2 : 3;
  const material = steps[Math.min(3, at + (thick ? 1 : 0))]!;
  return `${material}${dark() ? 'Dark' : 'Light'}` as const;
}

/** The corner radii of the surface, so the overlays follow its shape. */
function cornerShape(style: StyleProp<ViewStyle>): ViewStyle {
  const flat = StyleSheet.flatten(style) ?? {};
  return {
    borderRadius: flat.borderRadius,
    borderTopLeftRadius: flat.borderTopLeftRadius,
    borderTopRightRadius: flat.borderTopRightRadius,
    borderBottomLeftRadius: flat.borderBottomLeftRadius,
    borderBottomRightRadius: flat.borderBottomRightRadius,
  };
}

/** One radius for the lens: the surface's own, or its roundest corner (square if it has none). */
function cornerRadius(shape: ViewStyle): number {
  const corners = [shape.borderRadius, shape.borderTopLeftRadius, shape.borderTopRightRadius, shape.borderBottomLeftRadius, shape.borderBottomRightRadius];
  return Math.max(0, ...corners.map((value) => (typeof value === 'number' ? value : 0)));
}

const dark = () => currentTheme().scheme === 'dark';
/** How much the light catches the glass: more the glassier it is (1 at the default level). */
const shine = (level: number) => 0.55 + 0.9 * (level / 100);
const a = (value: number) => Math.min(1, value).toFixed(3);
// Light catches the top edge; on dark glass it's a fainter glint.
const sheen = (level: number, strength = 1) => {
  const k = shine(level) * strength;
  return dark()
    ? `linear-gradient(180deg, rgba(255,255,255,${a(0.16 * k)}) 0%, rgba(255,255,255,${a(0.04 * k)}) 38%, rgba(255,255,255,0) 60%)`
    : `linear-gradient(180deg, rgba(255,255,255,${a(0.55 * k)}) 0%, rgba(255,255,255,${a(0.12 * k)}) 38%, rgba(255,255,255,0) 60%)`;
};
// The specular rim: a bright inner edge along the top, a faint one below.
const rim = (level: number) => {
  const k = shine(level);
  return dark()
    ? `inset 0 1px 1px rgba(255, 255, 255, ${a(0.18 * k)}), inset 0 -1px 1px rgba(0, 0, 0, 0.3)`
    : `inset 0 1px 1px rgba(255, 255, 255, ${a(0.9 * k)}), inset 0 -1px 1px rgba(0, 0, 0, 0.05)`;
};
/** A browser's glass has its bright edge (liquidGlass.web.ts) to catch the light, so only a little sheen: all of it whitened the top half of the glass. */
const WEB_SHEEN = 0.35;
const SHEEN_ON_TINT = 'linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 55%)';

const styles = themed(() => StyleSheet.create({
  clip: { overflow: 'hidden' },
  // Apple's squircle corners, rather than circular arcs. iOS only; ignored
  // elsewhere.
  continuous: { borderCurve: 'continuous' },

  webClear: { opacity: 0.96 },
  washThin: { backgroundColor: color.glassWashThin },
  hold: { backgroundColor: color.groupedBackground },

  sheen: backgroundImage(sheen(glassLevel())),
  sheenWeb: backgroundImage(sheen(glassLevel(), WEB_SHEEN)),
  sheenOnTint: backgroundImage(SHEEN_ON_TINT),

  // The rim, and a hairline all round.
  rim: { borderWidth: StyleSheet.hairlineWidth, borderColor: color.glassEdge, boxShadow: rim(glassLevel()) },
}));
