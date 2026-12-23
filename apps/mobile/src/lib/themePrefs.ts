/**
 * Your appearance and accent, kept on this device.
 *
 * Appearance (System, Light or Dark) and Liquid Glass are for everyone. Accents other than
 * Indigo are part of GymGO Pro; the choice is kept either way, and shows
 * whenever you have Pro (see ThemedStack in app/_layout.tsx).
 *
 * In a browser the choice is read synchronously before anything draws, so
 * a dark page never flashes white first. On a phone it's read while the
 * splash screen is still up.
 */

import { watchSystemSolid } from './systemSolid';
import type { NavChoice } from './navLayout';
import { FREE_MAP_STYLE, isMapStyle, type MapStyleId } from './mapStyles';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Appearance, Platform } from 'react-native';
import { setTwentyFourHour } from '@gymgo/domain';
import {
  ACCENT_IDS,
  CORNER_STYLES,
  CUSTOM_HUE_DEFAULT,
  FREE_ACCENT,
  FREE_LOOK,
  GLASS_DEFAULT,
  LOOK_IDS,
  LOOKS,
  TEXT_SIZES,
  applyTheme,
  applyTweaks,
  cleanGlass,
  type AccentId,
  type AppearanceChoice,
  type CornerStyle,
  type DarkStyle,
  type LookId,
  type Scheme,
  type TextSize,
} from './theme';
import { loadLookFonts } from './lookFonts';

const KEY = 'gymgo.theme.v1';

export interface ThemeChoice {
  appearance: AppearanceChoice;
  accent: AccentId;
  /** How the app is drawn (Pro, like the accents): see looks.ts. */
  look: LookId;
  /** Liquid Glass, 0 (solid) to 100 (clearest), for everyone: see GLASS_DEFAULT in theme.ts. */
  glass: number;
  /** Dark in black or Dim's soft grey, for everyone, in the Standard look: see DIM in theme.ts. */
  dark: DarkStyle;
  /** Text size, for everyone, on top of the phone's own. */
  textSize: TextSize;
  /** Every weight one step heavier, for everyone. */
  bold: boolean;
  /** Rounder or sharper corners than the look's (Pro, like the looks). */
  corners: CornerStyle;
  /** Your own accent's hue, 0–359 (Pro, like the accents): accent 'custom'. */
  customHue: number;
  /** Times as 19:00 rather than 7 pm, for everyone. */
  clock24: boolean;
  /** Which side GymPal's button sits on, for everyone. */
  gymPalSide: 'right' | 'left';
  /**
   * How GymPal waits (components/GymPal.tsx): its button in the corner (the
   * default since 28 November 2026), a tab on the screen's edge, or nothing
   * to see. For everyone. Stored as `gymPalLauncher`; read once from the
   * older keys: `verityButton` (its name for a day) as it was, and the first
   * `gymPalButton` only for Hidden, as a stored 'tab' was only ever the old
   * default and becomes the button.
   */
  gymPalLauncher: GymPalButton;
  /**
   * How you get around (lib/navLayout.ts): the floating tab bar or a sidebar
   * menu, or 'auto' until you choose (the sidebar on the website on a wide
   * screen). Stored as `nav`: the older `layout` couldn't tell a chosen tab
   * bar from the old default, so only a chosen sidebar carries over. For everyone.
   */
  nav: NavChoice;
  /** On the map, the docked sidebar folds away to its capsule (lib/navLayout.ts); off, it stays open there too. For everyone. */
  foldOnMap: boolean;
  /** The map's style (lib/mapStyles.ts): Standard for everyone, the rest with Pro. */
  mapStyle: MapStyleId;
  /** Reduce motion in GymGO, as the phone's own setting does, without changing the phone. For everyone. */
  reduceMotion: boolean;
  /**
   * Up and down buttons on each widget while customising Home, besides
   * holding and dragging: for anyone who finds dragging hard (WCAG 2.5.7).
   * Off, editing is as an iPhone's. For everyone.
   */
  moveButtons: boolean;
}

export type GymPalButton = 'tab' | 'corner' | 'hidden';
const isLauncher = (value: unknown): value is GymPalButton => value === 'tab' || value === 'corner' || value === 'hidden';

export const DEFAULT_CHOICE: ThemeChoice = {
  appearance: 'system',
  accent: FREE_ACCENT,
  look: FREE_LOOK,
  glass: GLASS_DEFAULT,
  dark: 'black',
  textSize: 'default',
  bold: false,
  corners: 'standard',
  customHue: CUSTOM_HUE_DEFAULT,
  clock24: false,
  gymPalSide: 'right',
  gymPalLauncher: 'corner',
  nav: 'auto',
  foldOnMap: true,
  mapStyle: FREE_MAP_STYLE,
  reduceMotion: false,
  moveButtons: false,
};

/** What was stored, cleaned: anything unknown falls back to the default. */
export function parseChoice(raw: string | null | undefined): ThemeChoice {
  try {
    const value = raw ? (JSON.parse(raw) as Partial<ThemeChoice> & { layout?: unknown; veritySide?: unknown; verityButton?: unknown; gymPalButton?: unknown }) : {};
    return {
      appearance: value.appearance === 'light' || value.appearance === 'dark' || value.appearance === 'system' ? value.appearance : 'system',
      accent: ACCENT_IDS.includes(value.accent as AccentId) || value.accent === 'custom' ? (value.accent as AccentId) : FREE_ACCENT,
      look: LOOK_IDS.includes(value.look as LookId) ? (value.look as LookId) : FREE_LOOK,
      glass: cleanGlass(value.glass),
      dark: value.dark === 'dim' ? 'dim' : 'black',
      textSize: TEXT_SIZES.some((size) => size.id === value.textSize) ? (value.textSize as TextSize) : 'default',
      bold: value.bold === true,
      corners: CORNER_STYLES.some((style) => style.id === value.corners) ? (value.corners as CornerStyle) : 'standard',
      customHue: typeof value.customHue === 'number' && Number.isFinite(value.customHue) ? Math.round(((value.customHue % 360) + 360) % 360) : CUSTOM_HUE_DEFAULT,
      clock24: value.clock24 === true,
      gymPalSide: (value.gymPalSide ?? value.veritySide) === 'left' ? 'left' : 'right',
      gymPalLauncher: isLauncher(value.gymPalLauncher) ? value.gymPalLauncher : isLauncher(value.verityButton) ? value.verityButton : value.gymPalButton === 'hidden' ? 'hidden' : 'corner',
      nav: value.nav === 'tabs' || value.nav === 'sidebar' || value.nav === 'auto' ? value.nav : value.layout === 'sidebar' ? 'sidebar' : 'auto',
      foldOnMap: value.foldOnMap !== false,
      mapStyle: isMapStyle(value.mapStyle) ? value.mapStyle : FREE_MAP_STYLE,
      reduceMotion: value.reduceMotion === true,
      moveButtons: value.moveButtons === true,
    };
  } catch {
    return DEFAULT_CHOICE;
  }
}

/** Light or dark, from your choice and (for System) the phone's. */
export function schemeFor(appearance: AppearanceChoice, system: string | null | undefined, look: LookId = FREE_LOOK): Scheme {
  // A look that's only one way (Neon and Terminal are always dark).
  const only = LOOKS[look].scheme;
  if (only) return only;
  if (appearance === 'light' || appearance === 'dark') return appearance;
  return system === 'dark' ? 'dark' : 'light';
}

/** The phone's own light or dark, ignoring GymGO's override. */
export function systemScheme(): Scheme {
  if (Platform.OS === 'web') {
    return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return Appearance.getColorScheme() === 'dark' ? 'dark' : 'light';
}

/**
 * Tell the phone, so its own parts (keyboards, menus, Liquid Glass, Apple's
 * map) match. Done the moment the choice is made, before anything reads the
 * phone's scheme: until it's lifted, GymGO's own Light or Dark is what the
 * phone reports, so going back to System read the old choice as the phone's.
 */
function tellPhone(appearance: AppearanceChoice) {
  if (Platform.OS === 'web') return;
  try {
    Appearance.setColorScheme(appearance === 'system' ? 'unspecified' : appearance);
  } catch {
    // An older phone without the override: its own parts follow the system.
  }
}

let choice: ThemeChoice = DEFAULT_CHOICE;

/** Whether your corner style shows: Pro, like the looks (the layout says, once the plan is known). */
let cornersAllowed = true;

/** Text size, bold text, corners, your own accent and the clock: drawn into everything (theme.ts applyTweaks). */
function applyChoiceTweaks(next: ThemeChoice): void {
  setTwentyFourHour(next.clock24);
  // In a browser, CSS that moves (the map's pins) stays still with it on, as with the phone's own setting.
  if (Platform.OS === 'web' && typeof document !== 'undefined') document.documentElement.toggleAttribute('data-gg-calm', next.reduceMotion);
  applyTweaks({ textSize: next.textSize, bold: next.bold, corners: cornersAllowed ? next.corners : 'standard', customHue: next.customHue, clock24: next.clock24 });
}

/** Set by the layout from your plan: without Pro, the look's own corners. */
export function allowCorners(allowed: boolean): void {
  if (allowed === cornersAllowed) return;
  cornersAllowed = allowed;
  applyChoiceTweaks(choice);
}
let loaded = false;
const listeners = new Set<() => void>();

// The device asking for solid surfaces (Reduce Transparency, Increase Contrast), from the start.
watchSystemSolid();

// In a browser, storage can be read now: set the colours before the first frame.
if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
  try {
    choice = parseChoice(localStorage.getItem(KEY));
    loaded = true;
    applyChoiceTweaks(choice);
    // The page falls back to the standard face until the look's own arrives.
    applyTheme(schemeFor(choice.appearance, systemScheme(), choice.look), choice.accent, choice.look, choice.glass, choice.dark);
    void loadLookFonts(choice.look);
  } catch {
    // Storage blocked: the defaults stand.
  }
}

/** Read the stored choice (once), and set the colours from it. */
export async function loadThemeChoice(): Promise<ThemeChoice> {
  if (loaded) return choice;
  try {
    choice = parseChoice(await AsyncStorage.getItem(KEY));
  } catch {
    choice = DEFAULT_CHOICE;
  }
  loaded = true;
  tellPhone(choice.appearance);
  // While the splash screen is up: the look's faces first, so nothing draws in a face that isn't there.
  await loadLookFonts(choice.look);
  applyChoiceTweaks(choice);
  applyTheme(schemeFor(choice.appearance, systemScheme(), choice.look), choice.accent, choice.look, choice.glass, choice.dark);
  for (const listener of listeners) listener();
  return choice;
}

export function setThemeChoice(patch: Partial<ThemeChoice>): void {
  if (patch.appearance && patch.appearance !== choice.appearance) tellPhone(patch.appearance);
  choice = { ...choice, ...patch };
  AsyncStorage.setItem(KEY, JSON.stringify(choice)).catch(() => undefined);
  applyChoiceTweaks(choice);
  for (const listener of listeners) listener();
}

/**
 * A look being tried out in Appearance: drawn there and nowhere else, and
 * never kept. Leaving the page (app/_layout.tsx), or choosing one you have,
 * puts yours back.
 */
let trying: LookId | null = null;
export function tryLook(look: LookId | null): void {
  if (look === trying) return;
  trying = look;
  for (const listener of listeners) listener();
}
export const useLookTried = (): LookId | null =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => trying,
    () => null,
  );

/** Whether you've reduced motion in GymGO itself (on top of the phone's own setting), for code outside React. */
export function motionReducedHere(): boolean {
  return choice.reduceMotion;
}

export function useThemeChoice(): ThemeChoice {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => choice,
    () => choice,
  );
}

/**
 * The phone's (or browser's) own light or dark, kept current while GymGO is
 * open. Listened to directly: in a browser, the prefers-color-scheme media
 * query; on a phone, Appearance. `live` is false while you've picked Light
 * or Dark yourself, when GymGO's override is what Appearance reports.
 */
export function useSystemScheme(live: boolean): Scheme {
  const [scheme, setScheme] = useState<Scheme>(systemScheme);
  useEffect(() => {
    if (!live) return;
    setScheme(systemScheme());
    if (Platform.OS === 'web') {
      const query = typeof window !== 'undefined' ? window.matchMedia?.('(prefers-color-scheme: dark)') : null;
      if (!query) return;
      const onChange = (event: MediaQueryListEvent) => setScheme(event.matches ? 'dark' : 'light');
      query.addEventListener('change', onChange);
      return () => query.removeEventListener('change', onChange);
    }
    const subscription = Appearance.addChangeListener(({ colorScheme }) => setScheme(colorScheme === 'dark' ? 'dark' : 'light'));
    return () => subscription.remove();
  }, [live]);
  return scheme;
}
