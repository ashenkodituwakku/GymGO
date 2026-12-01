/**
 * The material things float on.
 *
 * iOS 26 and later: Apple's own Liquid Glass (UIGlassEffect, through
 * expo-glass-effect). It is rendered by the system, so it bends the map
 * behind it, catches light at its edges and, when `interactive`, flexes
 * under a finger, exactly as system controls do.
 *
 * Everywhere else there is no real glass, so this builds the closest honest
 * imitation from parts:
 *  - a backdrop: the system blur material on older iPhones, the browser's
 *    backdrop blur in the web preview, and a bright wash on Android, where a
 *    live blur over a map costs frames and the map view often can't be
 *    sampled anyway;
 *  - an optional tint, for prominent buttons;
 *  - a sheen, light falling from the top edge;
 *  - a specular rim, the bright hairline edge that makes glass read as glass.
 *
 * `kind` picks what a surface is for:
 *  - `control`: buttons and pills over the map;
 *  - `sheet`: a sheet's surface, which uses a thicker backdrop in imitation;
 *  - `bar`: a frosted strip for content scrolling under a pinned header,
 *    which is always a blur, never glass on glass.
 *
 * Every surface is just as solid on every device: by default a control 80%
 * opaque, a sheet 94%, a bar 98% (the theme's `glassWash*` colours). Real
 * Liquid Glass takes that as its tint; the imitation lays it over its blur.
 * Without it, an iPhone before iOS 26 showed its thinnest blur material,
 * which over the map was almost completely clear, while Android and the
 * browser looked solid.
 *
 * How solid is yours to choose: the Liquid Glass percentage in Appearance
 * (GLASS_DEFAULT in theme.ts) moves all three together, and at 0% every
 * surface is a solid plate, as in the solid looks.
 *
 * One component, so every glass surface changes together.
 */

import { BlurView } from 'expo-blur';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Platform, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewInstance, type ViewStyle } from 'react-native';
import { glassK, glassMark, installLiquidGlass, refractionFor } from './liquidGlass';
import { backgroundImage, color, currentLook, currentTheme, type GlassLayer, glassLevel, glassWash, NO_TOUCH, shadow, solidSurfaces, subscribeGlass, themed } from '@/lib/theme';

/** True when the device draws Apple's real Liquid Glass. */
export const HAS_LIQUID_GLASS =
  Platform.OS === 'ios' && isLiquidGlassAvailable() && isGlassEffectAPIAvailable();

export type GlassKind = 'control' | 'sheet' | 'bar';

/** Your Liquid Glass level, drawing whoever reads it again when it changes (without redrawing the screen). */
export function useGlassLevel(): number {
  return useSyncExternalStore(subscribeGlass, glassLevel, glassLevel);
}

const layerOf = (kind: GlassKind): GlassLayer => (kind === 'bar' ? 'bar' : kind === 'sheet' ? 'thick' : 'thin');

/** How solid a surface of each kind is, the same on every device: at your level, or at one being tried. */
const floor = (kind: GlassKind, level?: number): string =>
  level !== undefined ? glassWash(layerOf(kind), level, currentTheme().scheme) : kind === 'bar' ? color.glassWashBar : kind === 'sheet' ? color.glassWashThick : color.glassWashThin;

export function Glass({
  kind = 'control',
  style,
  children,
  tint,
  interactive = false,
  clear = false,
  level,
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
}) {
  useGlassLevel();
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
        // As solid as everywhere else; Apple's glass still bends and glints at the edges.
        tintColor={tint ?? floor(kind, level)}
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
      <View style={[NO_TOUCH, StyleSheet.absoluteFill, corner, styles.sheen]} />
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
 * glassier you've set it (a sheet a step thicker than a control). It was
 * always the thick material, nearly opaque on its own, so the Liquid Glass
 * level hardly changed anything on an iPhone before iOS 26.
 */
function iosMaterial(thick: boolean, level: number) {
  const steps = ['systemUltraThinMaterial', 'systemThinMaterial', 'systemMaterial', 'systemThickMaterial'] as const;
  const at = level >= 90 ? 0 : level >= 65 ? 1 : level >= 35 ? 2 : 3;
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
const sheen = (level: number) => {
  const k = shine(level);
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
const SHEEN_ON_TINT = 'linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 55%)';

const styles = themed(() => StyleSheet.create({
  clip: { overflow: 'hidden' },
  // Apple's squircle corners, rather than circular arcs. iOS only; ignored
  // elsewhere.
  continuous: { borderCurve: 'continuous' },

  webClear: { opacity: 0.96 },
  washThin: { backgroundColor: color.glassWashThin },

  sheen: backgroundImage(sheen(glassLevel())),
  sheenOnTint: backgroundImage(SHEEN_ON_TINT),

  // The rim, and a hairline all round.
  rim: { borderWidth: StyleSheet.hairlineWidth, borderColor: color.glassEdge, boxShadow: rim(glassLevel()) },
}));
