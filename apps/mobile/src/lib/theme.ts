/**
 * GymGO's native look, in light and dark.
 *
 * Built to sit on top of a real map the way Apple Maps does: light, airy
 * surfaces (or Apple's dark ones), one brand colour, and state colours that
 * mean something. Actions use the brand colour; evidence states never do, so
 * "good to go" can't be confused with "tap here". That's also why no accent
 * theme is green, orange or red.
 *
 * Text colours are Apple's accessible variants, so every label passes WCAG AA
 * on its background in both modes. In dark mode no one colour can be both
 * readable text on near-black and a fill that white text reads on, so the
 * brand has two: `brand` for text, icons and strokes, `brandFill` behind
 * white text.
 *
 * `color` is one object that changes in place when the theme does (see
 * `applyTheme`), and style sheets are made with `themed()`, which remakes
 * them on the next read after a change. The app then redraws its screens
 * (app/_layout.tsx), so nothing needs to import a hook to follow the colours.
 * A change of Liquid Glass alone draws each screen again in place instead,
 * through the one hook every screen calls (useGlassRedraw, Redrawn.tsx).
 */

import { Platform, StyleSheet, type TextStyle, type ViewStyle } from 'react-native';
import { NEEDS_BUNDLED_FACES, SF_DRAWS } from './typeface';
import { FREE_LOOK, LOOKS, STANDARD_RADIUS, alpha, contrast, hexToOklch, mix, oklchToHex, over, readable, type Backdrop, type LookId, type LookSpec, type Radii } from './looks';

export { FREE_LOOK, FREE_LOOKS, LOOK_GROUPS, LOOK_IDS, LOOKS, isFreeLook, type LookId } from './looks';

export type Scheme = 'light' | 'dark';
/** What you picked: follow the phone, or always one. */
export type AppearanceChoice = 'system' | 'light' | 'dark';
/** How dark is drawn in the Standard look: Apple's black, or Dim's softer grey (the other looks have their own). */
export type DarkStyle = 'black' | 'dim';
export type AccentId = 'indigo' | 'ocean' | 'grape' | 'rose' | 'midnight' | 'cobalt' | 'lagoon' | 'fuchsia' | 'slate' | 'graphite' | 'rainbow' | 'camo' | 'custom';

interface AccentColors {
  brand: string;
  brandPressed: string;
  brandFill: string;
  brandTint: string;
  brandBorder: string;
  brandWash: string;
}

const BASE = {
  light: {
    // Labels
    label: '#000000',
    labelSecondary: '#6C6C70',
    labelTertiary: '#8E8E93',
    onBrand: '#FFFFFF',
    onBrandSoft: 'rgba(255, 255, 255, 0.86)',
    onBrandFaint: 'rgba(255, 255, 255, 0.2)',

    // Surfaces
    background: '#FFFFFF',
    groupedBackground: '#F2F2F7',
    card: '#FFFFFF',
    /** A card on the page, see-through to your Liquid Glass level (paletteFor). */
    plate: '#FFFFFF',
    /**
     * The same card as it looks on the page, but opaque: for something on a
     * card that must hide what's under it yet match it (the slider's lens, a
     * ring cut round a picture or a chart's point).
     */
    plateSolid: '#FFFFFF',
    /** A control or card raised above a card (segment thumbs, chips). */
    cardRaised: '#FFFFFF',
    /**
     * A segmented picker's chosen segment: the raised colour, lifted towards
     * white in dark (as the iPhone's is), where it was hardly lighter than
     * its track (paletteFor).
     */
    segmentRaised: '#FFFFFF',
    /** A card laid on glass, so the glass shows a little. */
    cardGlass: 'rgba(255, 255, 255, 0.86)',
    fill: 'rgba(118, 118, 128, 0.12)',
    fillStrong: 'rgba(118, 118, 128, 0.2)',
    separator: 'rgba(60, 60, 67, 0.18)',
    pressed: 'rgba(0, 0, 0, 0.06)',
    scrim: 'rgba(0, 0, 0, 0.45)',
    handle: 'rgba(60, 60, 67, 0.3)',
    /** Behind a brand's logo, which is drawn for white. */
    logoPlate: '#FFFFFF',
    /** The ring round map pins. */
    pinBorder: '#FFFFFF',
    warnBackground: '#FFF4E5',

    // Evidence states: a fill for pins and glyphs, a darker ink for text.
    good: '#34C759',
    goodInk: '#1F7A36',
    goodTint: 'rgba(52, 199, 89, 0.14)',
    maybe: '#FF9500',
    maybeInk: '#B04A00',
    maybeTint: 'rgba(255, 149, 0, 0.14)',
    no: '#8E8E93',
    noInk: '#6C6C70',
    noTint: 'rgba(142, 142, 147, 0.14)',
    danger: '#FF3B30',
    dangerInk: '#D70015',
    dangerTint: 'rgba(255, 59, 48, 0.12)',

    // Glass where the platform has no native material.
    glass: 'rgba(255, 255, 255, 0.78)',
    glassBorder: 'rgba(0, 0, 0, 0.06)',
    glassEdge: 'rgba(255, 255, 255, 0.7)',
    glassThin: 'rgba(255, 255, 255, 0.42)',
    glassThick: 'rgba(250, 250, 253, 0.66)',
    glassWashThin: 'rgba(255, 255, 255, 0.8)',
    glassWashThick: 'rgba(248, 248, 251, 0.94)',
    glassBar: 'rgba(250, 250, 253, 0.93)',
    glassWashBar: 'rgba(248, 248, 251, 0.98)',
    shadow: '#000000',

    // The body diagram.
    bodyIdle: '#D5D5DB',
    bodyInert: '#E1E1E6',
    /** Hair on the female figure: a shade off the head, so it reads as hair. */
    bodyHair: '#C8C8D0',
    bodyBorder: '#BABAC2',
    /** The body under the muscles: the creases between them. */
    bodyBase: '#B9B9C3',
    /** Google's own grey, for its attribution. */
    googleInk: '#5F6368',
  },
  dark: {
    label: '#FFFFFF',
    labelSecondary: '#AEAEB2',
    labelTertiary: '#8E8E93',
    onBrand: '#FFFFFF',
    onBrandSoft: 'rgba(255, 255, 255, 0.86)',
    onBrandFaint: 'rgba(255, 255, 255, 0.2)',

    background: '#000000',
    groupedBackground: '#000000',
    card: '#1C1C1E',
    plate: '#1C1C1E',
    plateSolid: '#1C1C1E',
    cardRaised: '#3A3A3C',
    segmentRaised: '#3A3A3C',
    cardGlass: 'rgba(44, 44, 46, 0.82)',
    fill: 'rgba(118, 118, 128, 0.24)',
    fillStrong: 'rgba(118, 118, 128, 0.36)',
    separator: 'rgba(84, 84, 88, 0.65)',
    pressed: 'rgba(255, 255, 255, 0.08)',
    scrim: 'rgba(0, 0, 0, 0.55)',
    handle: 'rgba(235, 235, 245, 0.3)',
    logoPlate: '#F2F2F7',
    pinBorder: '#FFFFFF',
    warnBackground: '#3A2A12',

    good: '#30D158',
    goodInk: '#30D158',
    goodTint: 'rgba(48, 209, 88, 0.2)',
    maybe: '#FF9F0A',
    maybeInk: '#FFB340',
    maybeTint: 'rgba(255, 159, 10, 0.2)',
    no: '#8E8E93',
    noInk: '#AEAEB2',
    noTint: 'rgba(142, 142, 147, 0.24)',
    danger: '#FF453A',
    dangerInk: '#FF6961',
    dangerTint: 'rgba(255, 69, 58, 0.2)',

    glass: 'rgba(30, 30, 32, 0.78)',
    glassBorder: 'rgba(255, 255, 255, 0.1)',
    glassEdge: 'rgba(255, 255, 255, 0.16)',
    glassThin: 'rgba(40, 40, 44, 0.46)',
    glassThick: 'rgba(28, 28, 30, 0.7)',
    glassWashThin: 'rgba(36, 36, 40, 0.82)',
    glassWashThick: 'rgba(28, 28, 30, 0.95)',
    glassBar: 'rgba(28, 28, 30, 0.93)',
    glassWashBar: 'rgba(22, 22, 24, 0.98)',
    shadow: '#000000',

    bodyIdle: '#48484A',
    bodyInert: '#2C2C2E',
    bodyHair: '#3E3E42',
    bodyBorder: '#636366',
    bodyBase: '#1F1F22',
    googleInk: '#BDC1C6',
  },
} as const;

/**
 * Dim: dark in a soft blue-grey rather than black, easier on the eyes in a
 * lit room. The Standard look's only: the others draw dark their own way.
 * Text is checked against it as against a look's surfaces (paletteFor).
 */
const DIM = {
  background: '#17191F',
  groupedBackground: '#17191F',
  card: '#23262E',
  plate: '#23262E',
  plateSolid: '#23262E',
  cardRaised: '#363B46',
  segmentRaised: '#363B46',
  cardGlass: 'rgba(43, 47, 56, 0.82)',
  fill: 'rgba(130, 136, 150, 0.24)',
  fillStrong: 'rgba(130, 136, 150, 0.36)',
  separator: 'rgba(120, 126, 140, 0.5)',
  bodyInert: '#30343D',
  bodyHair: '#424754',
  bodyBase: '#22252C',
} as const;

/** Whether Dim applies: dark, in a look that doesn't draw dark its own way. */
export const dimApplies = (scheme: Scheme, look: LookId, dark: DarkStyle): boolean => scheme === 'dark' && dark === 'dim' && !LOOKS[look].surfaces;

/**
 * The accents. Indigo is everyone's; the rest are part of GymGO Pro. Each
 * passes AA as text on its mode's cards, and white on its fill passes AA.
 */
/** "#RRGGBB" for a hue (0–360), saturation and lightness (0–100). */
export function hslHex(hue: number, saturation: number, lightness: number): string {
  const s = saturation / 100;
  const l = lightness / 100;
  const k = (n: number) => (n + hue / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return `#${[f(0), f(8), f(4)].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

/**
 * Your own accent (Pro): any hue round the wheel, its shades worked out so
 * text in it stays readable on the page and white text stays readable on
 * its buttons, in light and dark, as the made-up accents keep.
 */
export function customAccent(hue: number): { name: string; light: AccentColors; dark: AccentColors } {
  const h = ((Math.round(hue) % 360) + 360) % 360;
  // The slider's hue is the colour wheel's (where that point's pure colour is); the colour itself is made in
  // OKLCH at one lightness and chroma, so every hue looks as vivid as the next. Made in HSL, yellows came out
  // garish and blues sank, before the contrast fix below pulled them about.
  const wheel = hexToOklch(hslHex(h, 100, 50))?.[2] ?? h;
  const vivid = oklchToHex(0.6, 0.17, wheel);
  // Buttons: dark enough that white on them reads (4.5 : 1).
  const fill = readable(vivid, ['#FFFFFF'], 'light', 4.6);
  const lightBrand = readable(vivid, ['#FFFFFF', '#F2F2F7'], 'light', 4.6);
  const darkBrand = readable(oklchToHex(0.76, 0.15, wheel), ['#1C1C1E', '#000000', '#2C2C2E'], 'dark', 4.6);
  const tones = (brand: string, scheme: Scheme): AccentColors => ({
    brand,
    brandPressed: mix(brand, '#000000', 0.12),
    brandFill: fill,
    brandTint: alpha(brand, scheme === 'dark' ? 0.2 : 0.12),
    brandBorder: alpha(brand, scheme === 'dark' ? 0.4 : 0.28),
    brandWash: alpha(brand, scheme === 'dark' ? 0.1 : 0.06),
  });
  return { name: 'Your own', light: tones(lightBrand, 'light'), dark: tones(darkBrand, 'dark') };
}

/** Where your own accent starts: a teal no preset has. */
export const CUSTOM_HUE_DEFAULT = 168;

export const ACCENTS: Record<AccentId, { name: string; light: AccentColors; dark: AccentColors }> = {
  /** Your own (Pro), made again from your hue by applyTweaks. */
  custom: customAccent(CUSTOM_HUE_DEFAULT),
  indigo: {
    name: 'Indigo',
    light: { brand: '#5856D6', brandPressed: '#4B49C4', brandFill: '#5856D6', brandTint: 'rgba(88, 86, 214, 0.12)', brandBorder: 'rgba(88, 86, 214, 0.28)', brandWash: 'rgba(88, 86, 214, 0.06)' },
    dark: { brand: '#7D7AFF', brandPressed: '#6B68F0', brandFill: '#5856D6', brandTint: 'rgba(125, 122, 255, 0.2)', brandBorder: 'rgba(125, 122, 255, 0.4)', brandWash: 'rgba(125, 122, 255, 0.1)' },
  },
  ocean: {
    name: 'Ocean',
    light: { brand: '#0064D2', brandPressed: '#0056B5', brandFill: '#0064D2', brandTint: 'rgba(0, 100, 210, 0.12)', brandBorder: 'rgba(0, 100, 210, 0.28)', brandWash: 'rgba(0, 100, 210, 0.06)' },
    dark: { brand: '#409CFF', brandPressed: '#2E8AF0', brandFill: '#0062CC', brandTint: 'rgba(64, 156, 255, 0.2)', brandBorder: 'rgba(64, 156, 255, 0.4)', brandWash: 'rgba(64, 156, 255, 0.1)' },
  },
  grape: {
    name: 'Grape',
    light: { brand: '#8E3FD8', brandPressed: '#7B32C0', brandFill: '#8E3FD8', brandTint: 'rgba(142, 63, 216, 0.12)', brandBorder: 'rgba(142, 63, 216, 0.28)', brandWash: 'rgba(142, 63, 216, 0.06)' },
    dark: { brand: '#DA8FFF', brandPressed: '#C77CF0', brandFill: '#8E3FD8', brandTint: 'rgba(218, 143, 255, 0.2)', brandBorder: 'rgba(218, 143, 255, 0.4)', brandWash: 'rgba(218, 143, 255, 0.1)' },
  },
  rose: {
    name: 'Rose',
    light: { brand: '#C2185B', brandPressed: '#A8134E', brandFill: '#C2185B', brandTint: 'rgba(194, 24, 91, 0.12)', brandBorder: 'rgba(194, 24, 91, 0.28)', brandWash: 'rgba(194, 24, 91, 0.06)' },
    dark: { brand: '#FF6B9D', brandPressed: '#F0588B', brandFill: '#C2185B', brandTint: 'rgba(255, 107, 157, 0.2)', brandBorder: 'rgba(255, 107, 157, 0.4)', brandWash: 'rgba(255, 107, 157, 0.1)' },
  },
  midnight: {
    name: 'Midnight',
    light: { brand: '#1F3C88', brandPressed: '#182F6C', brandFill: '#1F3C88', brandTint: 'rgba(31, 60, 136, 0.12)', brandBorder: 'rgba(31, 60, 136, 0.28)', brandWash: 'rgba(31, 60, 136, 0.06)' },
    dark: { brand: '#8EA6FF', brandPressed: '#7B94F0', brandFill: '#2A4AB0', brandTint: 'rgba(142, 166, 255, 0.2)', brandBorder: 'rgba(142, 166, 255, 0.4)', brandWash: 'rgba(142, 166, 255, 0.1)' },
  },
  cobalt: {
    name: 'Cobalt',
    light: { brand: '#2446D6', brandPressed: '#1D39B5', brandFill: '#2446D6', brandTint: 'rgba(36, 70, 214, 0.12)', brandBorder: 'rgba(36, 70, 214, 0.28)', brandWash: 'rgba(36, 70, 214, 0.06)' },
    dark: { brand: '#7C95FF', brandPressed: '#6A83F0', brandFill: '#2446D6', brandTint: 'rgba(124, 149, 255, 0.2)', brandBorder: 'rgba(124, 149, 255, 0.4)', brandWash: 'rgba(124, 149, 255, 0.1)' },
  },
  lagoon: {
    name: 'Lagoon',
    light: { brand: '#00708C', brandPressed: '#005E76', brandFill: '#00708C', brandTint: 'rgba(0, 112, 140, 0.12)', brandBorder: 'rgba(0, 112, 140, 0.28)', brandWash: 'rgba(0, 112, 140, 0.06)' },
    dark: { brand: '#4CC8E8', brandPressed: '#3AB6D6', brandFill: '#00708C', brandTint: 'rgba(76, 200, 232, 0.2)', brandBorder: 'rgba(76, 200, 232, 0.4)', brandWash: 'rgba(76, 200, 232, 0.1)' },
  },
  fuchsia: {
    name: 'Fuchsia',
    light: { brand: '#B01E9C', brandPressed: '#951984', brandFill: '#B01E9C', brandTint: 'rgba(176, 30, 156, 0.12)', brandBorder: 'rgba(176, 30, 156, 0.28)', brandWash: 'rgba(176, 30, 156, 0.06)' },
    dark: { brand: '#F27FE3', brandPressed: '#E26CD2', brandFill: '#A11C8F', brandTint: 'rgba(242, 127, 227, 0.2)', brandBorder: 'rgba(242, 127, 227, 0.4)', brandWash: 'rgba(242, 127, 227, 0.1)' },
  },
  slate: {
    name: 'Slate',
    light: { brand: '#4A5B76', brandPressed: '#3D4C63', brandFill: '#4A5B76', brandTint: 'rgba(74, 91, 118, 0.12)', brandBorder: 'rgba(74, 91, 118, 0.28)', brandWash: 'rgba(74, 91, 118, 0.06)' },
    dark: { brand: '#A8B7D0', brandPressed: '#96A5BE', brandFill: '#4A5B76', brandTint: 'rgba(168, 183, 208, 0.2)', brandBorder: 'rgba(168, 183, 208, 0.4)', brandWash: 'rgba(168, 183, 208, 0.1)' },
  },
  graphite: {
    name: 'Graphite',
    light: { brand: '#3A3A3C', brandPressed: '#2C2C2E', brandFill: '#3A3A3C', brandTint: 'rgba(58, 58, 60, 0.1)', brandBorder: 'rgba(58, 58, 60, 0.28)', brandWash: 'rgba(58, 58, 60, 0.05)' },
    dark: { brand: '#D1D1D6', brandPressed: '#BCBCC0', brandFill: '#48484A', brandTint: 'rgba(209, 209, 214, 0.16)', brandBorder: 'rgba(209, 209, 214, 0.36)', brandWash: 'rgba(209, 209, 214, 0.08)' },
  },
  // Special accents: their buttons and tab bar are painted (see BrandFill);
  // these solids are for text, and wherever a paint can't go.
  rainbow: {
    name: 'Rainbow',
    light: { brand: '#7A2FE0', brandPressed: '#6824C7', brandFill: '#7A2FE0', brandTint: 'rgba(122, 47, 224, 0.12)', brandBorder: 'rgba(122, 47, 224, 0.28)', brandWash: 'rgba(122, 47, 224, 0.06)' },
    dark: { brand: '#C39BFF', brandPressed: '#B088F0', brandFill: '#6D28D9', brandTint: 'rgba(195, 155, 255, 0.2)', brandBorder: 'rgba(195, 155, 255, 0.4)', brandWash: 'rgba(195, 155, 255, 0.1)' },
  },
  camo: {
    name: 'Camo',
    light: { brand: '#5B4A2E', brandPressed: '#4A3C25', brandFill: '#4B5320', brandTint: 'rgba(91, 74, 46, 0.12)', brandBorder: 'rgba(91, 74, 46, 0.3)', brandWash: 'rgba(91, 74, 46, 0.06)' },
    dark: { brand: '#CDBE8E', brandPressed: '#BBAC7C', brandFill: '#4B5320', brandTint: 'rgba(205, 190, 142, 0.18)', brandBorder: 'rgba(205, 190, 142, 0.4)', brandWash: 'rgba(205, 190, 142, 0.08)' },
  },
};

/** In the order the picker shows them: round the colour wheel, then the greys. */
export const ACCENT_IDS: AccentId[] = ['indigo', 'cobalt', 'ocean', 'midnight', 'lagoon', 'grape', 'fuchsia', 'rose', 'slate', 'graphite', 'rainbow', 'camo'];
export const FREE_ACCENT: AccentId = 'indigo';

/**
 * What a special accent paints its buttons and tab bar with. Rainbow and Camo
 * put colours on buttons that elsewhere mean good, maybe and no, so they're
 * kept to those paints: text and icons use the accent's plain brand colour.
 */
export type AccentPaint = { kind: 'gradient'; stops: string[] } | { kind: 'camo'; colors: string[] };
export const ACCENT_PAINTS: Partial<Record<AccentId, AccentPaint>> = {
  rainbow: { kind: 'gradient', stops: ['#E0245E', '#F26B1D', '#D4A106', '#2FA84F', '#1D7FD8', '#7A2FE0'] },
  camo: { kind: 'camo', colors: ['#4B5320', '#5B4A2E', '#23231A', '#6F6845'] },
};

export type Palette = { -readonly [K in keyof (typeof BASE)['light']]: string } & AccentColors & {
    /** The accent as words or an icon on its own tint (a quiet button): the accent, a step stronger where it alone would read under 4.5:1 there. */
    brandOnTint: string;
    /** Secondary words on the grey fill (a tile on the page or on a card): the secondary ink, a step stronger where it alone would read under 4.5:1 there. */
    labelSecondaryOnFill: string;
    /** Secondary words on the accent's tint (a highlighted row, a chosen sample, an earned badge): the same, on that wash. */
    labelSecondaryOnTint: string;
  };

/** Text colours kept readable on whatever surfaces a look paints. */
const TEXT_KEYS = ['label', 'labelSecondary', 'labelTertiary', 'brand', 'goodInk', 'maybeInk', 'noInk', 'dangerInk'] as const;

/**
 * Liquid Glass, as a percentage you choose (Appearance): how see-through the
 * things floating over the map are (controls, sheets, the tab bar). 0 is
 * solid, no glass at all; 50, the default, is GymGO's balance; 100 is the
 * clearest that still keeps text readable. A solid look ignores it.
 */
export const GLASS_DEFAULT = 50;
export const GLASS_STEP = 5;
export type GlassLayer = 'thin' | 'thick' | 'bar';

/** Each layer's colour, in light and dark; the level sets only how solid it is. */
const WASH: Record<Scheme, Record<GlassLayer, string>> = {
  light: { thin: '255, 255, 255', thick: '248, 248, 251', bar: '248, 248, 251' },
  dark: { thin: '36, 36, 40', thick: '28, 28, 30', bar: '22, 22, 24' },
};
/**
 * How solid each layer is at the default, 50%: clear, as Apple's Liquid
 * Glass is, so the map under a control or the tab bar shows through it,
 * bent at its rim, and through a sheet as soft colour under its blur (a
 * sheet's words want more behind them than a button's icon). A bar stays
 * frosted: rows of words scroll under it. Android draws no blur behind
 * (Glass.tsx), so there the glass stays nearly as solid as it was (a
 * button's a little clearer, as it carries an icon, not words): a thin wash
 * with no blur under it is hard to read over the map.
 */
const WASH_BALANCED: Record<'blur' | 'wash', Record<Scheme, Record<GlassLayer, number>>> = {
  blur: { light: { thin: 0.2, thick: 0.6, bar: 0.8 }, dark: { thin: 0.34, thick: 0.68, bar: 0.84 } },
  wash: { light: { thin: 0.72, thick: 0.94, bar: 0.98 }, dark: { thin: 0.76, thick: 0.95, bar: 0.98 } },
};
/**
 * And at 100%. Android draws no blur behind its glass (see Glass.tsx), so
 * there the clearest stops sooner: past it, text over the map is hard to read.
 */
const WASH_CLEAREST: Record<'blur' | 'wash', Record<Scheme, Record<GlassLayer, number>>> = {
  blur: { light: { thin: 0.1, thick: 0.52, bar: 0.66 }, dark: { thin: 0.2, thick: 0.56, bar: 0.7 } },
  wash: { light: { thin: 0.56, thick: 0.84, bar: 0.9 }, dark: { thin: 0.6, thick: 0.86, bar: 0.92 } },
};

/** A level as kept: a whole step from 0 to 100, the default for anything else. */
export function cleanGlass(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return GLASS_DEFAULT;
  return Math.min(100, Math.max(0, Math.round(value / GLASS_STEP) * GLASS_STEP));
}

/** How solid something is at a level: 1 at 0%, `balanced` at 50%, `clearest` at 100%, in straight lines between. */
function levelAlpha(level: number, balanced: number, clearest: number): number {
  const at = cleanGlass(level);
  const value = at <= GLASS_DEFAULT ? 1 - (1 - balanced) * (at / GLASS_DEFAULT) : balanced - (balanced - clearest) * ((at - GLASS_DEFAULT) / (100 - GLASS_DEFAULT));
  return Math.round(value * 1000) / 1000;
}

/** How solid a layer is at a level: 1 at 0%, the balance at 50%, the clearest at 100%. */
export function glassAlpha(layer: GlassLayer, level: number, scheme: Scheme, platform: string = Platform.OS): number {
  const kind = platform === 'android' ? 'wash' : 'blur';
  return levelAlpha(level, WASH_BALANCED[kind][scheme][layer], WASH_CLEAREST[kind][scheme][layer]);
}

/** A layer's colour at a level, in a look's own tint if it has one (Frost's blues). */
export function glassWash(layer: GlassLayer, level: number, scheme: Scheme, look: LookId = current.look): string {
  return `rgba(${(LOOKS[look].wash ?? WASH)[scheme][layer]}, ${glassAlpha(layer, level, scheme)})`;
}

/**
 * How solid a card on the page is at a level: solid at 0%, a little
 * see-through at the default, clearer still at 100%, the page's glow of
 * the accent showing through it. At most: see readablePlateAlpha.
 */
export function plateAlpha(level: number, scheme: Scheme): number {
  return scheme === 'dark' ? levelAlpha(level, 0.76, 0.62) : levelAlpha(level, 0.74, 0.58);
}

/**
 * The text drawn on cards and the contrast each keeps there: WCAG AA, and
 * 3:1 for the faintest grey (chevrons, placeholders), as the looks keep it.
 */
export const PLATE_INKS = [
  ['label', 4.5],
  ['labelSecondary', 4.5],
  ['brand', 4.5],
  ['goodInk', 4.5],
  ['maybeInk', 4.5],
  ['noInk', 4.5],
  ['dangerInk', 4.5],
  ['labelTertiary', 3],
] as const;

/**
 * The most of the accent that shows behind a card at a level: the page's
 * glow and, on Home and Profile, the brighter one behind the title over it.
 */
export function glowPeak(level: number, scheme: Scheme): number {
  const page = Math.max(0, ...glowPools(level, scheme).map((pool) => pool.opacity));
  const title = cleanGlass(level) === 0 ? 0 : heroGlowStops(level, scheme).main;
  return 1 - (1 - page) * (1 - title);
}

/**
 * How solid a card on the page is, as plateAlpha asks but never so clear
 * that its text drops below its contrast over the brightest of the glow
 * behind (a dark accent's, at 100%, took grey text under it).
 */
export function readablePlateAlpha(palette: Palette, level: number, scheme: Scheme): number {
  return clearestReadable(palette, [mix(palette.groupedBackground, palette.brand, glowPeak(level, scheme))], plateAlpha(level, scheme));
}

/**
 * The least solid a card can be, from `from` up, with every ink on it
 * readable over each of the grounds under it (and, on Liquid Glass, under
 * the light its sheen adds: `lift` of white at its brightest).
 */
function clearestReadable(palette: Palette, unders: string[], from: number, lift = 0): number {
  for (let at = from; at < 1; at += 0.02) {
    const fine = unders.every((under) => {
      const behind = mix(mix(under, palette.card, at), '#FFFFFF', lift);
      return PLATE_INKS.every(([ink, least]) => contrast(palette[ink], behind) >= least);
    });
    if (fine) return Math.round(at * 1000) / 1000;
  }
  return 1;
}

/**
 * The brighter glow behind a tab's title (Home, Profile; components/ios.tsx):
 * its main pool's strength at the heart and halfway, and the side pool's.
 * 1× at the default level, 1.5× at 100%.
 */
export function heroGlowStops(level: number, scheme: Scheme): { main: number; mainMid: number; side: number } {
  const k = 0.5 + 0.5 * (cleanGlass(level) / GLASS_DEFAULT);
  const dark = scheme === 'dark';
  const at = (value: number) => Math.round(value * k * 1000) / 1000;
  return { main: at(dark ? 0.15 : 0.075), mainMid: at(dark ? 0.05 : 0.025), side: at(dark ? 0.07 : 0.035) };
}

/** A word for a level, beside its percentage. */
export function glassLevelName(level: number): string {
  const at = cleanGlass(level);
  if (at === 0) return 'Solid';
  if (at < 35) return 'Frosted';
  if (at <= 65) return 'Balanced';
  return at === 100 ? 'Clearest' : 'Clear';
}

/**
 * The inks for words on a wash of colour: the accent on its own tint (a
 * quiet button) or the grey fill (a pill), and secondary words on the grey
 * fill (a tile), each over
 * the page's ground and over a card. A see-through card is skipped:
 * readable() leaves out a ground it can't read. And over the glass of the
 * sidebar, bars and sheets, under the light of its sheen (`lift` of white):
 * in dark that glass is lighter than a card, and the sidebar's chosen place
 * came to 4.1 on its tint.
 */
function inksOnWashes(palette: Palette, scheme: Scheme, more: string[] = [], lift = 0): void {
  const glass = [palette.glassWashThin, palette.glassWashThick, palette.glassWashBar].map((wash) => over(palette.groupedBackground, wash));
  const lit = lift > 0 ? glass.map((bar) => mix(bar, '#FFFFFF', lift)) : [];
  // And on a raised card, and on glass on glass (a button in a gym's sheet
  // over the map), both lighter than a card in dark: measured on the screen.
  const raised = [palette.cardRaised, stackedGlass(palette), sheetCard(palette)];
  const grounds = (wash: string) => [palette.groupedBackground, palette.card, ...more, ...glass, ...lit, ...raised].map((ground) => over(ground, wash));
  // The accent on a wash: its own tint (a quiet button) or the grey fill (a pill).
  palette.brandOnTint = readable(palette.brand, [...grounds(palette.brandTint), ...grounds(palette.fill)], scheme, 4.6);
  palette.labelSecondaryOnFill = readable(palette.labelSecondary, grounds(palette.fill), scheme, 4.6);
  palette.labelSecondaryOnTint = readable(palette.labelSecondary, grounds(palette.brandTint), scheme, 4.6);
}

/** Glass on glass: a thin layer (a button) on a thick one (a sheet), over the page. */
export function stackedGlass(palette: Pick<Palette, 'groupedBackground' | 'glassWashThick' | 'glassWashThin'>): string {
  return over(over(palette.groupedBackground, palette.glassWashThick), palette.glassWashThin);
}

/** A glass card in a sheet (a gym's membership card over the map): #29292A in Standard's dark, as measured on the screen. */
export function sheetCard(palette: Pick<Palette, 'groupedBackground' | 'glassWashThick' | 'cardGlass'>): string {
  return over(over(palette.groupedBackground, palette.glassWashThick), palette.cardGlass);
}

export function paletteFor(scheme: Scheme, accent: AccentId, look: LookId = FREE_LOOK, glass: number = GLASS_DEFAULT, dark: DarkStyle = 'black'): Palette {
  const dim = dimApplies(scheme, look, dark);
  const palette: Palette = { ...BASE[scheme], ...(dim ? DIM : null), ...ACCENTS[accent][scheme], brandOnTint: '', labelSecondaryOnFill: '', labelSecondaryOnTint: '' };
  if (dim) for (const key of TEXT_KEYS) palette[key] = readable(palette[key], [DIM.card, DIM.groupedBackground, DIM.cardRaised], scheme, key === 'labelTertiary' ? 3 : 4.6);
  palette.glassWashThin = glassWash('thin', glass, scheme, look);
  palette.glassWashThick = glassWash('thick', glass, scheme, look);
  palette.glassWashBar = glassWash('bar', glass, scheme, look);
  const surfaces = LOOKS[look].surfaces?.(scheme, palette.brand);
  // Standard's page has a glow of your accent (behind a tab's title, and in
  // two pools). The grey words straight on the page (a date, a section's
  // heading and footnote) are read over the brightest of it too: over the
  // plain page alone they came to 4.3 under the title's glow. Only the grey:
  // your accent and the faint grey stay exactly as they are. The title's glow
  // and the pools sit in different places, so the strongest one is the
  // ground (glowPeak, which adds them, is for a card that may lie under both).
  const strongest = Math.max(0, ...glowPools(glass, scheme).map((pool) => pool.opacity), cleanGlass(glass) === 0 ? 0 : heroGlowStops(glass, scheme).main);
  const glow = surfaces || LOOKS[look].solid || strongest === 0 ? null : mix(palette.groupedBackground, palette.brand, strongest);
  if (glow) palette.labelSecondary = readable(palette.labelSecondary, [glow], scheme, 4.5);
  // Its accent's words on a glass card in a sheet (a gym's sheet over the
  // map: Call, Website, "Membership · 4 options") were 4.3 to 4.4 in dark;
  // Frost's and Liquid's are read over their own surfaces below. In light,
  // and for most accents, no change: dark Indigo is a step lighter.
  if (glow) palette.brand = readable(palette.brand, [sheetCard(palette), stackedGlass(palette)], scheme, 4.5);
  // Cards on the page are glass too, in Standard: solid at 0%, clearer as the level rises (Frost's below).
  const see = LOOKS[look].solid || surfaces || cleanGlass(glass) === 0 ? 1 : readablePlateAlpha(palette, glass, scheme);
  palette.plate = see === 1 ? palette.card : alpha(palette.card, see);
  palette.plateSolid = mix(palette.groupedBackground, palette.card, see);
  const lift = (raised: string) => (scheme === 'dark' ? mix(raised, '#FFFFFF', 0.18) : raised);
  palette.segmentRaised = lift(palette.cardRaised);
  // A tile or a quiet button sits on a card that is glass over that glow.
  inksOnWashes(palette, scheme, glow ? [glow, mix(glow, palette.card, see)] : [], sheenLift(scheme, glass));
  if (!surfaces) return palette;
  Object.assign(palette, surfaces);
  palette.plate = palette.card;
  palette.plateSolid = palette.card;
  palette.segmentRaised = lift(palette.cardRaised);
  // A look with a page of its own (Frost) is read over every colour of it too.
  const tones = LOOKS[look].backdrop?.(scheme, ACCENTS[accent][scheme].brand).tones ?? [];
  // And cards under the light painted across them (Liquid's sheen, Titanium's satin), at its brightest.
  const sheen = LOOKS[look].glassCards ? sheenLift(scheme, glass) : scheme === 'dark' ? (LOOKS[look].face?.(scheme, palette.brand).lift ?? 0) : 0;
  const lifted = sheen > 0 ? [surfaces.card, ...tones].map((ground) => mix(ground, '#FFFFFF', sheen)) : [];
  const behind = [surfaces.card, surfaces.groupedBackground, surfaces.background, ...tones, ...lifted];
  for (const key of TEXT_KEYS) palette[key] = readable(palette[key], behind, scheme, key === 'labelTertiary' ? 3 : 4.6);
  // Its cards are glass over that page: solid at 0%, clearer as the level
  // rises, but never so clear that their text drops below its contrast over
  // the deepest of the page's blues.
  const plates = LOOKS[look].plates?.[scheme];
  if (!plates || cleanGlass(glass) === 0) {
    inksOnWashes(palette, scheme, tones, sheenLift(scheme, glass));
    return palette;
  }
  const at = clearestReadable(palette, tones, levelAlpha(glass, plates.balanced, plates.clearest), sheen);
  palette.plate = at === 1 ? palette.card : alpha(palette.card, at);
  palette.plateSolid = mix(surfaces.groupedBackground, palette.card, at);
  inksOnWashes(palette, scheme, [...tones, ...tones.map((tone) => mix(tone, palette.card, at))], sheenLift(scheme, glass));
  return palette;
}

/** The colours in use now. Changes in place with the theme; read it while drawing, not once at start-up. */
export const color: Palette = paletteFor('light', FREE_ACCENT);

let current: { scheme: Scheme; accent: AccentId; look: LookId; glass: number; dark: DarkStyle } = { scheme: 'light', accent: FREE_ACCENT, look: FREE_LOOK, glass: GLASS_DEFAULT, dark: 'black' };

/**
 * Whether the device asks for solid surfaces: Reduce Transparency, or
 * Increase Contrast (lib/systemSolid.ts). Apple asks that both get an answer;
 * here, while either is on, the glass is drawn solid (0%) whatever level you
 * chose in Appearance, which is kept for when it's off again.
 */
let solidAsked = false;
let drawnSolid = false;
export function setSolidAsked(on: boolean): void {
  if (on === solidAsked) return;
  solidAsked = on;
  applyTheme(current.scheme, current.accent, current.look, current.glass, current.dark);
}
/** Whether the glass is being drawn solid because the device asks (for Appearance to say so). */
export const solidIsAsked = (): boolean => solidAsked;
/** The Liquid Glass level as drawn: yours, or 0 while the device asks for solid surfaces. */
const drawnGlass = (): number => (solidAsked ? 0 : current.glass);

// --- Your adjustments: text size, bold text, corners, your own accent -------------

export type TextSize = 'small' | 'default' | 'large' | 'larger';
export const TEXT_SIZES: Array<{ id: TextSize; label: string; scale: number }> = [
  { id: 'small', label: 'Smaller', scale: 0.9 },
  { id: 'default', label: 'Default', scale: 1 },
  { id: 'large', label: 'Larger', scale: 1.12 },
  { id: 'larger', label: 'Largest', scale: 1.25 },
];

export type CornerStyle = 'round' | 'standard' | 'sharp';
export const CORNER_STYLES: Array<{ id: CornerStyle; label: string; blurb: string; scale: number }> = [
  { id: 'round', label: 'Rounder', blurb: 'Softer, rounder corners', scale: 1.4 },
  { id: 'standard', label: 'Standard', blurb: 'As the look draws them', scale: 1 },
  { id: 'sharp', label: 'Sharper', blurb: 'Tighter corners, more squared off', scale: 0.45 },
];

export interface Tweaks {
  textSize: TextSize;
  bold: boolean;
  corners: CornerStyle;
  customHue: number;
  clock24: boolean;
}

export const DEFAULT_TWEAKS: Tweaks = { textSize: 'default', bold: false, corners: 'standard', customHue: CUSTOM_HUE_DEFAULT, clock24: false };

let tweaks: Tweaks = DEFAULT_TWEAKS;
/** Whether Bold text is on: outline icons are drawn in their bold cut to match the heavier words (PIcon). */
export const boldText = (): boolean => tweaks.bold;
const textScale = () => TEXT_SIZES.find((size) => size.id === tweaks.textSize)?.scale ?? 1;

/**
 * The corner for something inside a rounded box, `gap` in from its edge:
 * the box's corner less the gap, so the two curves run side by side rather
 * than the inner one bulging toward the outer's. Never under `least`, and
 * square in a square look.
 */
export function concentric(outer: number, gap: number, least = 4): number {
  if (outer <= 0) return 0;
  return Math.max(least, outer - gap);
}

/** The look's corners, rounder or sharper; a pill stays a pill, a phone-shaped sheet stays the phone's shape, a square look stays square. */
export function cornersFor(base: Radii, corners: CornerStyle): Radii {
  const scale = CORNER_STYLES.find((style) => style.id === corners)?.scale ?? 1;
  const out = { ...base };
  for (const key of ['sm', 'md', 'lg', 'xl'] as const) out[key] = base[key] === 0 ? 0 : Math.round(Math.min(base[key] * scale, key === 'sm' ? 16 : key === 'md' ? 22 : key === 'lg' ? 28 : 34));
  return out;
}

/**
 * A look's corners as you've set them, with the shape of its buttons and
 * pickers: capsules where things are glass, as Apple's are on Liquid Glass,
 * and the look's own corners where they're plates (or with Sharper corners).
 */
function shapesFor(spec: LookSpec, corners: CornerStyle): Radii & { button: number; segment: number } {
  const base = cornersFor(spec.radius, corners);
  const capsule = spec.capsules ?? !spec.solid;
  return { ...base, button: capsule && corners !== 'sharp' ? base.pill : base.lg, segment: capsule && corners !== 'sharp' ? base.pill : Math.min(9, base.md) };
}

/**
 * Your adjustments, applied over the look: text size and weight, corners,
 * your own accent's hue, and the clock. Everything is drawn again with them.
 * Returns false if nothing changed.
 */
export function applyTweaks(next: Partial<Tweaks>): boolean {
  const merged = { ...tweaks, ...next };
  if (JSON.stringify(merged) === JSON.stringify(tweaks)) return false;
  const hueChanged = merged.customHue !== tweaks.customHue;
  // Only your colour's hue: drawn again in place, as Liquid Glass is, so the slider keeps the keyboard's focus.
  const onlyHue = hueChanged && JSON.stringify({ ...merged, customHue: 0 }) === JSON.stringify({ ...tweaks, customHue: 0 });
  tweaks = merged;
  if (hueChanged) ACCENTS.custom = customAccent(tweaks.customHue);
  Object.assign(color, paletteFor(current.scheme, current.accent, current.look, drawnGlass(), current.dark));
  Object.assign(radius, shapesFor(LOOKS[current.look], tweaks.corners));
  Object.assign(type, typeScale());
  styleVersion += 1;
  if (!onlyHue) {
    version += 1;
    for (const listener of listeners) listener();
  }
  for (const listener of glassListeners) listener();
  return true;
}

/** The look in use now (see looks.ts). */
export const currentLook = (): LookSpec => LOOKS[current.look];
/** Floating things drawn as solid plates: a solid look, or Liquid Glass at 0%. */
export const solidSurfaces = (): boolean => currentLook().solid || drawnGlass() === 0;
/**
 * How strong the glow of the accent behind the pages is: none at 0% Liquid
 * Glass or in a solid look, a faint tint at the default (1), richest at 100%
 * (2). Kept faint: a strong pool of the accent behind every page read as
 * decoration for its own sake.
 * Glass needs something behind it to be seen as glass.
 */
export const glowStrength = (): number => (currentLook().solid ? 0 : cleanGlass(drawnGlass()) / GLASS_DEFAULT);

/**
 * The glow of the accent behind a page, for the glass on it to be seen
 * against: a pool at the top right, a fainter one at the left and, the
 * glassier you go, one at the foot. It stays put as the page scrolls. None in
 * a solid look or at 0% (null). Stronger in dark, where a faint one is lost.
 */
export function ambientGlow(): ViewStyle | null {
  if (currentLook().backdrop) return glow.backdrop;
  return glowStrength() === 0 ? null : glow.style;
}
/** A look's own page as a background, its fine pattern over it in a browser. */
export function pageStyle(page: Backdrop | null): ViewStyle {
  if (!page) return backgroundImage('none');
  if (Platform.OS !== 'web' || !page.pattern) return backgroundImage(page.image);
  return { backgroundImage: `${page.pattern.image}, ${page.image}`, backgroundSize: `${page.pattern.size}, auto` } as ViewStyle;
}

/** The colours a page's rows fade into under the bars at its top and bottom. */
export const pageEdges = themed(() => currentLook().backdrop?.(current.scheme, ACCENTS[current.accent][current.scheme].brand).edges ?? { top: color.groupedBackground, bottom: color.groupedBackground });

/** Made once per change of the theme, not each time a page draws. */
const glow = themed(() => ({
  // A look's own page (Frost's blues), whatever the level: at 0% its cards are solid, but the page is still the look's.
  backdrop: pageStyle(currentLook().backdrop?.(current.scheme, ACCENTS[current.accent][current.scheme].brand) ?? null),
  // Round pools (an ellipse takes the page's shape: a band down a tall phone),
  // eased out over three stops so no ring shows where one ends.
  style: backgroundImage(
    glowPools(drawnGlass(), current.scheme)
      .map(({ at, opacity: o, reach }) => `radial-gradient(circle at ${at}, ${alpha(color.brand, o)} 0%, ${alpha(color.brand, Math.round(o * 450) / 1000)} ${Math.round(reach * 45) / 100}%, ${alpha(color.brand, 0)} ${reach}%)`)
      .join(', '),
  ),
}));

/**
 * The glow's pools at a level (in a look with glass): where each is centred,
 * how strong at its heart and how far it reaches (as % of the page).
 */
export function glowPools(level: number, scheme: Scheme): { at: string; opacity: number; reach: number }[] {
  const strength = cleanGlass(level) / GLASS_DEFAULT;
  if (strength === 0) return [];
  const dark = scheme === 'dark';
  const k = 0.35 + 0.65 * strength;
  const round = (value: number) => Math.round(value * 1000) / 1000;
  const pools = [
    { at: '92% 0%', opacity: round(Math.min(dark ? 0.24 : 0.16, (dark ? 0.13 : 0.08) * k)), reach: 36 },
    { at: '0% 46%', opacity: round(Math.min(dark ? 0.14 : 0.1, (dark ? 0.07 : 0.045) * k)), reach: 40 },
  ];
  if (strength > 1) pools.push({ at: '100% 100%', opacity: round((strength - 1) * (dark ? 0.12 : 0.08)), reach: 38 });
  return pools;
}

/**
 * A CSS gradient (or several) as a background: a browser takes it as
 * `backgroundImage`, React Native's own renderer as `experimental_backgroundImage`.
 */
export function backgroundImage(value: string): ViewStyle {
  return (Platform.OS === 'web' ? { backgroundImage: value } : { experimental_backgroundImage: value }) as ViewStyle;
}
/** The paint the current accent puts on buttons, if it has one. */
export const currentPaint = (): AccentPaint | null => ACCENT_PAINTS[current.accent] ?? null;
/**
 * Daylight's sky moves on with the clock (lib/sky.ts): its colours worked
 * out again, and what's on screen drawn in them in place, as a change of
 * Liquid Glass is.
 */
export function moveSkyOn(): void {
  if (LOOKS[current.look].live !== 'sky') return;
  Object.assign(color, paletteFor(current.scheme, current.accent, current.look, drawnGlass(), current.dark));
  styleVersion += 1;
  skySteps += 1;
  for (const listener of glassListeners) listener();
}
let skySteps = 0;
/** How many times the sky has moved on, for a screen to draw itself again by (Redrawn.tsx). */
export const skyStep = (): number => skySteps;
let version = 0;
/** Bumped by every change, Liquid Glass's included, so style sheets are made again. */
let styleVersion = 0;
const listeners = new Set<() => void>();
const glassListeners = new Set<() => void>();

export const currentTheme = () => current;
export const themeVersion = () => version;
/** Your Liquid Glass level now. */
/** The level as drawn (0 while the device asks for solid surfaces); currentTheme().glass is the one you chose. */
export const glassLevel = () => drawnGlass();

export function subscribeTheme(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Told when Liquid Glass changes (and with every other change): the glass
 * the tab bar and other bars are made of draws itself again, and each
 * screen's cards (useGlassRedraw, in components/Redrawn.tsx).
 */
export function subscribeGlass(listener: () => void): () => void {
  glassListeners.add(listener);
  return () => glassListeners.delete(listener);
}

/**
 * While the colours change, a browser's CSS transitions are switched off
 * (app/_layout.tsx: html[data-theme-switching]), so the new theme lands in
 * one go rather than some things fading across from the old one (a filter,
 * a glow, a map pin) while the rest have already switched. Back on once the
 * screens have drawn in the new colours.
 */
let holdTimer: ReturnType<typeof setTimeout> | null = null;
function holdTransitions() {
  if (typeof document === 'undefined' || !document.documentElement) return;
  document.documentElement.setAttribute('data-theme-switching', '');
  if (holdTimer) clearTimeout(holdTimer);
  holdTimer = setTimeout(() => {
    holdTimer = null;
    document.documentElement.removeAttribute('data-theme-switching');
  }, 300);
}

/** Switch the colours (and the look) everywhere. Returns false if nothing changed. */
export function applyTheme(scheme: Scheme, accent: AccentId, look: LookId = current.look, glass: number = current.glass, dark: DarkStyle = current.dark): boolean {
  const chosen = cleanGlass(glass);
  const sameColours = current.scheme === scheme && current.accent === accent && current.look === look && current.dark === dark;
  if (sameColours && current.glass === chosen && drawnSolid === solidAsked) return false;
  current = { scheme, accent, look, glass: chosen, dark };
  drawnSolid = solidAsked;
  // The glass as drawn: solid while the device asks for less transparency or more contrast (setSolidAsked).
  const level = solidAsked ? 0 : chosen;
  Object.assign(color, paletteFor(scheme, accent, look, level, dark));
  styleVersion += 1;
  const spec = LOOKS[look];
  Object.assign(radius, shapesFor(spec, tweaks.corners));
  const own = spec.shadows?.(scheme, color.brand) ?? standardShadows(scheme, level);
  Object.assign(shadow, own, {
    plate: spec.glassCards ? { ...own.plate, ...liquidFace(scheme, level) } : spec.face ? { ...own.plate, ...backgroundImage(spec.face(scheme, color.brand).image) } : own.plate,
    rim: smallRim(spec, scheme, level) });
  Object.assign(type, typeScale());
  // A change of Liquid Glass alone draws each screen again in place
  // (useGlassRedraw), its cards and the glow behind them following the
  // level, rather than from scratch: what has focus (the slider, from the
  // keyboard), where a tab is scrolled and the gym picked on Explore all
  // stay as they were.
  if (!sameColours) {
    holdTransitions();
    version += 1;
    for (const listener of listeners) listener();
  }
  for (const listener of glassListeners) listener();
  return true;
}

/**
 * An object (usually a style sheet) made from the colours, and made again
 * the first time it's read after the theme changes:
 *
 *     const styles = themed(() => StyleSheet.create({ page: { backgroundColor: color.card } }));
 */
export function themed<T extends object>(make: () => T): T {
  let madeAt = -1;
  let made = {} as T;
  const fresh = () => {
    if (madeAt !== styleVersion) {
      made = make();
      madeAt = styleVersion;
    }
    return made as Record<PropertyKey, unknown>;
  };
  return new Proxy({} as T, {
    get: (_, key) => fresh()[key],
    has: (_, key) => key in fresh(),
    ownKeys: () => Reflect.ownKeys(fresh()),
    getOwnPropertyDescriptor: (_, key) => {
      const descriptor = Object.getOwnPropertyDescriptor(fresh(), key);
      return descriptor ? { ...descriptor, configurable: true } : undefined;
    },
  });
}

export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32 } as const;

/**
 * How far a header's right-hand buttons sit in from the edge of their own
 * box. A phone's navigation bar already spaces them from the screen's edge;
 * a browser's doesn't, so without this they touch the window's edge, while
 * the back arrow on the left sits in from it.
 */
export const HEADER_EDGE = Platform.OS === 'web' ? space[4] : 0;

/**
 * The widest a page's column gets on a tablet or PC, gutters included: the
 * tabs, a gym's page and Compare share it, so opening a gym from Home or
 * Saved doesn't shift its cards in from the edges.
 */
export const PAGE_COLUMN = 760;

/**
 * Corner radii. `sheet` matches the corner radius of recent iPhones, as
 * system sheets do. Changes in place with the look (8-bit is all square).
 */
export const radius = shapesFor(LOOKS[FREE_LOOK], 'standard');

/**
 * SF Pro, Apple's system typeface, set the way Apple sets it.
 *
 * iPhone: the system font, which is SF Pro. iOS switches between its Text
 * and Display optical sizes (at 20 pt) and applies SF's size-specific
 * tracking itself, so no letter-spacing is set there.
 *
 * Browser: SF Pro through the system font on a Mac or iPhone, or by name
 * where someone has installed it; otherwise Inter.
 *
 * Android, and browsers without SF Pro: Inter (SIL Open Font Licence), the
 * closest free match. Apple's licence for SF Pro only covers Apple's own
 * platforms, so it can't be shipped inside the app for anything else. Inter
 * gets the size-based tracking its designer publishes for it, which is
 * what makes it sit like SF: slightly tight at text sizes, tighter still
 * for headings.
 *
 * Sizes, line heights and weights follow Apple's iOS text styles (Large
 * Title 34/41, Body 17/22, Headline 17/22 semibold, and so on). Every
 * weight goes through `face()`: Android picks bundled fonts by name, and a
 * bare `fontWeight` there would give a faux bold instead of the real cut.
 */
export type Weight = 'regular' | 'medium' | 'semibold' | 'bold';

/** Names the bundled faces are registered under (see app/_layout.tsx and lib/fonts.ts). */
export { BUNDLED_FACES } from './fonts';


const NUMERIC = { regular: '400', medium: '500', semibold: '600', bold: '700' } as const;
const INTER: Record<Weight, string> = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
};

// Where SF Pro draws, and so whether Inter has to be loaded: lib/typeface.ts.
export { NEEDS_BUNDLED_FACES };

/** Bold text: each weight one step heavier. */
const BOLDER: Record<Weight, Weight> = { regular: 'medium', medium: 'semibold', semibold: 'bold', bold: 'bold' };

export function face(asked: Weight = 'regular'): { fontFamily: string; fontWeight: '400' | '500' | '600' | '700' | 'normal' } {
  const weight = tweaks.bold ? BOLDER[asked] : asked;
  // A look with its own typeface (8-bit, Material): each weight is its own file.
  const fonts = LOOKS[current.look].fonts;
  if (fonts?.body) return { fontFamily: fonts.body[weight], fontWeight: 'normal' };
  if (Platform.OS === 'ios') return { fontFamily: 'System', fontWeight: NUMERIC[weight] };
  if (Platform.OS === 'web') {
    // The system font first (SF Pro on Apple devices), then SF Pro by name, then Inter.
    return { fontFamily: `-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro", ${INTER[weight]}, system-ui, sans-serif`, fontWeight: NUMERIC[weight] };
  }
  return { fontFamily: INTER[weight], fontWeight: 'normal' };
}

/**
 * Letter-spacing for a size, in points. None where SF Pro draws: the system
 * applies SF's own tracking table. For Inter, its designer's formula
 * (rsms.me/inter/dynmetrics): tracking = -0.0223 + 0.185 × e^(-0.1745 × size) em.
 */
export function tracking(size: number): number {
  if (SF_DRAWS || LOOKS[current.look].fonts?.body) return 0;
  return Math.round((-0.0223 + 0.185 * Math.exp(-0.1745 * size)) * size * 100) / 100;
}

/**
 * Android puts the font's own padding above and below each line as well as
 * the line height; Inter's is deep, so text sat low in its pills, chips and
 * badges. Off: the line height alone places it, as on iPhone and the web.
 */
const ANDROID_TEXT = Platform.OS === 'android' ? { includeFontPadding: false } : {};

const style = (base: number, baseLine: number, weight: Weight) => {
  // Your text size, on top of the phone's own.
  const fontSize = Math.round(base * textScale() * 2) / 2;
  const lineHeight = Math.round(baseLine * textScale());
  return { fontSize, lineHeight, letterSpacing: tracking(fontSize), ...face(weight), ...ANDROID_TEXT };
};

/** A title or big figure: in the look's display face, if it has one (8-bit's arcade type runs large, so it's set smaller). */
const display = (fontSize: number, lineHeight: number, weight: Weight) => {
  const fonts = LOOKS[current.look].fonts;
  if (!fonts?.display) return style(fontSize, lineHeight, weight);
  const scale = (fonts.displayScale ?? 1) * textScale();
  const size = Math.round(fontSize * scale);
  return { fontSize: size, lineHeight: Math.round(size * (fonts.displayLeading ?? 1.5)), letterSpacing: 0, fontFamily: fonts.display, fontWeight: 'normal' as const, ...ANDROID_TEXT };
};

/** Apple's iOS text styles, at the default text size, in the look's faces. */
function typeScale() {
  return {
    /** Large Title, emphasized, as on a screen's opening heading. */
    largeTitle: display(34, 41, 'bold'),
    /** Title 1, emphasized. */
    title: display(28, 34, 'bold'),
    /** Title 2, emphasized. */
    title2: display(22, 28, 'bold'),
    headline: style(17, 22, 'semibold'),
    body: style(17, 22, 'regular'),
    callout: style(16, 21, 'regular'),
    subhead: style(15, 20, 'regular'),
    footnote: style(13, 18, 'regular'),
    /** Caption 1. */
    caption: style(12, 16, 'regular'),
    /** A card's own small heading, in sentence case (Footnote size, semibold): what a widget is, an exercise's place in a plan. */
    label: style(13, 18, 'semibold'),
    /** A section's name over its cards: a word or two, a step quieter than what's in them. */
    section: style(15, 20, 'semibold'),
    /** Small capitals over figures, as in Maps (Caption 2 size, opened up because it's set in capitals). */
    eyebrow: { ...style(11, 13, 'semibold'), letterSpacing: 0.6 },
    /** Big numbers: prices, ratings (Title 3 size). */
    figure: { ...display(20, 25, 'bold'), fontVariant: ['tabular-nums'] as TextStyle['fontVariant'] },
  };
}

/** The text styles in use now. Change in place with the look. */
export const type = typeScale();

/**
 * A black drop shadow, `radius` blurred and `y` points down. Phones get React
 * Native's shadow props (and Android's elevation); a browser gets the same
 * shadow as CSS box-shadow, which is what react-native-web wants now.
 */
export function dropShadow(opacity: number, radius: number, y: number, elevation: number): ViewStyle {
  if (Platform.OS === 'web') return { boxShadow: `0px ${y}px ${radius}px rgba(0, 0, 0, ${opacity})` };
  return { shadowColor: '#000000', shadowOpacity: opacity, shadowRadius: radius, shadowOffset: { width: 0, height: y }, elevation };
}

const STANDARD_SHADOW = {
  /** Floating controls over the map. */
  float: dropShadow(0.14, 14, 4, 6),
  /** Cards inside sheets. */
  card: dropShadow(0.05, 6, 1, 1),
  /** Flat cards on the page: nothing in the standard look. */
  plate: {} as ViewStyle,
};

/**
 * The standard look's shadows for a scheme. In light, cards sit on the page
 * on a soft two-layer shadow, a tight one at the edge and a wide faint one
 * under it, so they lift without a visible outline. In dark, where a shadow
 * can't show against black, a faint light hairline inside the edge does the
 * same. Both drawn as box shadows, so they take no room and never replace a
 * card's own border.
 */
function standardShadows(scheme: Scheme, level: number = GLASS_DEFAULT): typeof STANDARD_SHADOW {
  // Glass catches light along its top edge: a brighter rim the glassier it is.
  // (No blur behind: a card on the page has only the smooth glow behind it,
  // which a blur leaves as it was, at the cost of a layer per card to draw.)
  const at = cleanGlass(level) / 100;
  // The light falls from the top left and leaves at the bottom right, as on Apple's glass: bright on those two
  // sides, nearly gone on the others. A line the same all round read as an outline drawn on the card.
  const n = (value: number) => value.toFixed(3);
  if (scheme === 'dark') {
    const edge = `inset 0px 0px 0px 0.5px rgba(255, 255, 255, ${n(0.07 + at * 0.05)}), inset 1px 1px 0.5px -0.5px rgba(255, 255, 255, ${n(0.06 + at * 0.2)}), inset -1px -1px 0.5px -0.5px rgba(255, 255, 255, ${n(at * 0.12)})`;
    return { float: { boxShadow: `0px 6px 20px rgba(0, 0, 0, 0.5), ${edge}` }, card: { boxShadow: edge }, plate: { boxShadow: edge } };
  }
  const rim = `inset 1px 1px 0.5px -0.5px rgba(255, 255, 255, ${n(at * 1.8 > 1 ? 1 : at * 1.8)}), inset -1px -1px 0.5px -0.5px rgba(255, 255, 255, ${n(at)})`;
  return {
    float: STANDARD_SHADOW.float,
    card: { boxShadow: `0px 0px 0px 0.5px rgba(16, 16, 50, 0.035), 0px 1px 2px rgba(16, 16, 50, 0.03), 0px 6px 16px -6px rgba(16, 16, 60, 0.08), ${rim}` },
    plate: { boxShadow: `0px 0px 0px 0.5px rgba(16, 16, 50, 0.035), 0px 1px 2px rgba(16, 16, 50, 0.03), 0px 14px 34px -12px rgba(16, 16, 70, ${n(0.1 + at * 0.05)}), ${rim}` },
  };
}

/**
 * The glass edge of a small surface on a page (a chip, a search box, a
 * segmented control, a text box) in a glass look: light at its top left and
 * bottom right, as on a card, brighter the glassier it is and brightest on Liquid
 * Glass. None in a solid look or at 0%.
 */
function smallRim(look: LookSpec, scheme: Scheme, level: number): ViewStyle {
  const at = cleanGlass(level) / 100;
  if (look.solid || at === 0) return {};
  const k = look.glassCards ? 1.5 : 1;
  const a = (value: number) => Math.min(1, value * k).toFixed(3);
  return scheme === 'dark'
    ? { boxShadow: `inset 1px 1px 0.5px -0.5px rgba(255, 255, 255, ${a(0.08 + at * 0.16)}), inset -1px -1px 0.5px -0.5px rgba(255, 255, 255, ${a(0.02 + at * 0.08)})` }
    : { boxShadow: `inset 1px 1px 0.5px -0.5px rgba(255, 255, 255, ${a(0.5 + at * 0.5)}), inset -1px -1px 0.5px -0.5px rgba(255, 255, 255, ${a(0.2 + at * 0.4)})` };
}

/**
 * The most white a Liquid Glass card's sheen lays over it, at its brightest
 * corner: only counted in dark, where it is lighter behind light text (in
 * light it only makes dark text stand out more).
 */
export function sheenLift(scheme: Scheme, level: number): number {
  return scheme === 'dark' ? Math.round(0.07 * (0.6 + 0.8 * (cleanGlass(level) / 100)) * 1000) / 1000 : 0;
}

/**
 * Liquid Glass on a card's face: light across it from the top corner and a
 * glint at the far one, and in a browser a blur under it that also deepens
 * the colours behind, as thick glass does. None at 0%, where cards are solid.
 */
function liquidFace(scheme: Scheme, level: number): ViewStyle {
  const at = cleanGlass(level) / 100;
  if (at === 0) return {};
  const k = 0.6 + 0.8 * at;
  const top = scheme === 'dark' ? sheenLift(scheme, level) : Math.round(0.5 * k * 1000) / 1000;
  const glint = Math.round((scheme === 'dark' ? 0.04 : 0.2) * k * 1000) / 1000;
  const sheen = `linear-gradient(160deg, rgba(255, 255, 255, ${top}) 0%, rgba(255, 255, 255, 0) 42%, rgba(255, 255, 255, 0) 78%, rgba(255, 255, 255, ${glint}) 100%)`;
  return { ...backgroundImage(sheen), ...(Platform.OS === 'web' ? ({ backdropFilter: `blur(${Math.round(8 + at * 10)}px) saturate(180%)` } as ViewStyle) : null) };
}

/** Shadows in use now. Change in place with the look (hard pixel shadows, bevels, glows), and the glass edge of small surfaces. */
export const shadow: { float: ViewStyle; card: ViewStyle; plate: ViewStyle; rim: ViewStyle } = { ...standardShadows('light'), rim: smallRim(LOOKS[FREE_LOOK], 'light', GLASS_DEFAULT) };

/**
 * Only the shadow a surface casts, without what a look paints on its face:
 * on Liquid, shadow.plate is a clear card's sheen, inner light and blur as
 * well. For a surface filled with the accent (Home's Build a workout), where
 * that face washed the white words on it down to under 3 to 1.
 */
export function shadowUnder(style: ViewStyle): ViewStyle {
  const box = style.boxShadow;
  if (typeof box !== 'string') return {};
  const outer = box
    .split(/,(?![^(]*\))/)
    .map((part) => part.trim())
    .filter((part) => part && !part.startsWith('inset'));
  return outer.length ? { boxShadow: outer.join(', ') } : {};
}

/**
 * What a button filled with the accent casts, in a browser: a little of its own colour, close under it. None in a solid
 * look, or in dark, where it would glow.
 */
export function accentShadow(): ViewStyle {
  if (Platform.OS !== 'web' || solidSurfaces() || current.scheme === 'dark') return {};
  return { boxShadow: `0px 1px 2px rgba(10, 0, 50, 0.12), 0px 10px 22px -10px ${alpha(color.brandFill, 0.6)}` };
}

/**
 * Where touches go. Made with StyleSheet.create: in a browser only compiled
 * styles understand 'box-none' (an inline one would swallow every click).
 * Not for an Animated.View: in a browser Reanimated writes its styles inline
 * and these are lost, so a moving layer would swallow every click under it.
 * Give one the pointerEvents prop instead.
 */
const touches = StyleSheet.create({
  /** Touches pass through this view (decoration over something tappable). */
  none: { pointerEvents: 'none' },
  /** Touches pass through this view itself, but reach its children. */
  childrenOnly: { pointerEvents: 'box-none' },
});
export const NO_TOUCH = touches.none;
export const CHILD_TOUCH = touches.childrenOnly;

/**
 * For a text field whose box shows focus itself (an accent border): the
 * browser's own focus box would be drawn inside it as well, so it's left out.
 */
export const NO_WEB_OUTLINE = (Platform.OS === 'web' ? { outlineStyle: 'none' } : {}) as unknown as TextStyle;

/**
 * For a bare text field in a browser: focus drawn as a ring in the app's
 * accent, not the browser's own (orange on Linux, blue elsewhere). Phones
 * show focus with the caret and keyboard, so nothing changes there.
 */
export function webFocusRing(focused: boolean): TextStyle {
  if (Platform.OS !== 'web') return {};
  return (focused ? { outlineStyle: 'solid', outlineWidth: 2, outlineColor: color.brand, outlineOffset: 1 } : { outlineStyle: 'none' }) as unknown as TextStyle;
}

/**
 * For the view round a text field that draws the field's box itself (a search pill with its icon, sign-in's
 * framed fields). In forced colours (Windows High Contrast) the box is drawn round this view, not round the
 * field inside it as well (app/_layout.tsx). A browser only; phones ignore it.
 */
export const FIELD_FRAME = { dataSet: { fieldFrame: '' } } as object;

/** Minimum touch target, per Apple's Human Interface Guidelines. */
export const HIT = 44;
