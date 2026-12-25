/**
 * Appearance: light, dark or the phone's, and dark in black or Dim's soft
 * grey, for everyone; a look (how the
 * whole app is drawn: lib/looks.ts) and an accent, where Standard, Minimal
 * and Indigo are everyone's and the rest are part of GymGO Pro (a Pro look
 * can be tried on here without it); and Liquid Glass, how see-through the things
 * over the map are, for everyone. With Pro, too, how a record is celebrated,
 * how the sounds are voiced (Marimba, or Arcade's chip tunes) and the map's
 * style (Standard for everyone; Muted, Classic and Deep blue: lib/mapStyles.ts).
 * For everyone as well: the layout (tab bar or sidebar, drawn as tiles, and
 * whether the sidebar folds away on the map), text size, bold text and
 * Reduce motion, which keeps GymGO still without changing the phone.
 */

import { startTransition, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions, type ScrollViewInstance, type ViewStyle } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { HeaderHeightContext } from 'expo-router/react-navigation';
import type { Measurable } from '@/lib/layout';
import { BrandFill } from '@/components/BrandFill';
import { useGlassRedraw } from '@/components/Redrawn';
import { loadAllLookFonts } from '@/lib/lookFonts';
import Animated from 'react-native-reanimated';
import { FADE_IN, Pressable } from '@/components/motion';
import { Glass } from '@/components/Glass';
import { GYMPAL_KEYS, GymPalMark } from '@/components/GymPal';
import { Icon } from '@/components/Icon';
import { DrawnCheck } from '@/components/craft';
import { PercentSlider } from '@/components/PercentSlider';
import { PrimaryButton, Segmented, SteadyTxt, Txt } from '@/components/ui';
import { Toggle } from '@/components/Toggle';
import { timeLabel } from '@/lib/copy';
import { Celebration } from '@/components/Celebration';
import { CELEBRATIONS, FREE_CELEBRATION, celebrationFor, type CelebrationStyle } from '@/lib/celebrations';
import { playSound } from '@/lib/sounds';
import { FREE_SOUND_PACK, SOUND_PACKS, soundPackFor, type SoundPack } from '@/lib/soundPacks';
import { useApp } from '@/lib/app-state';
import { haptic } from '@/lib/haptics';
import {
  ACCENTS,
  ACCENT_IDS,
  ACCENT_PAINTS,
  CORNER_STYLES,
  FREE_ACCENT,
  FREE_LOOK,
  GLASS_DEFAULT,
  isFreeLook,
  GLASS_STEP,
  LOOKS,
  LOOK_GROUPS,
  TEXT_SIZES,
  backgroundImage,
  color,
  cornersFor,
  customAccent,
  currentTheme,
  dimApplies,
  face,
  glassLevelName,
  pageStyle,
  paletteFor,
  radius,
  concentric,
  shadow,
  space,
  themed,
  type AccentId,
  type AppearanceChoice,
  type CornerStyle,
  type DarkStyle,
  type LookId,
  solidIsAsked,
  type TextSize,
} from '@/lib/theme';
import { setThemeChoice, tryLook, useLookTried, useThemeChoice, type GymPalButton } from '@/lib/themePrefs';
import { GYMPAL_REACH } from '@/lib/gymPalSize';
import { layoutFor, type NavLayout } from '@/lib/navLayout';
import { FREE_MAP_STYLE, MAP_STYLES, mapStyle, mapStyleFor, type MapPalette, type MapStyleId } from '@/lib/mapStyles';
import { useReducedMotion } from 'react-native-reanimated';
import { usePageTitle } from '@/lib/pageTitle';
import { TAP } from '@/lib/pointer';
import { PageScroll } from '@/components/PageScroll';
import { ScreenOptions } from '@/components/ScreenOptions';

const MODES: Array<{ id: AppearanceChoice; label: string }> = [
  { id: 'system', label: 'Automatic' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
];

const DARK_STYLES: Array<{ id: DarkStyle; label: string; blurb: string }> = [
  { id: 'black', label: 'Black', blurb: 'True black, darkest at night' },
  { id: 'dim', label: 'Dim', blurb: 'A soft blue-grey, easier in a lit room' },
];

const LAYOUTS: Array<{ id: NavLayout; label: string; blurb: string }> = [
  { id: 'tabs', label: 'Tab bar', blurb: 'Four tabs floating at the foot' },
  { id: 'sidebar', label: 'Sidebar', blurb: 'A menu down the left, with your training' },
];

/** The clock, as the app writes a time in each: a close at 7 pm, a later one at 9:30 pm (lib/copy.ts timeLabel). */
const CLOCKS: Array<{ id: '12' | '24'; label: string; time: string; later: string }> = [
  { id: '12', label: '12-hour', time: '7\u00a0pm', later: 'until 9:30\u00a0pm' },
  { id: '24', label: '24-hour', time: '19:00', later: 'until 21:30' },
];

const GYMPAL_BUTTONS: Array<{ id: GymPalButton; label: string; blurb: string }> = [
  { id: 'corner', label: 'Button', blurb: 'A button in the corner' },
  { id: 'tab', label: 'Edge tab', blurb: 'A small tab on the edge' },
  { id: 'hidden', label: 'Hidden', blurb: 'Nothing on screen' },
];

const GYMPAL_SIDES: Array<{ id: 'left' | 'right'; label: string }> = [
  { id: 'left', label: 'Left side' },
  { id: 'right', label: 'Right side' },
];

/** A tiny screen in each mode, drawn from the real palettes. */
const PREVIEW = {
  light: { page: '#F2F2F7', card: '#FFFFFF', line: '#D1D1D6', text: '#000000' },
  dark: { page: '#000000', card: '#1C1C1E', line: '#3A3A3C', text: '#FFFFFF' },
  dim: { page: '#17191F', card: '#23262E', line: '#363B46', text: '#FFFFFF' },
} as const;

export default function AppearanceScreen() {
  useGlassRedraw();
  usePageTitle('Appearance');
  const choice = useThemeChoice();
  const { billing, openPro, prefs, setPref } = useApp();

  const pickMode = (appearance: AppearanceChoice) => {
    if (appearance === choice.appearance) return;
    haptic.select();
    setThemeChoice({ appearance });
  };
  const pickDark = (dark: DarkStyle) => {
    if (dark === choice.dark) return;
    haptic.select();
    setThemeChoice({ dark });
  };
  const pickLook = (look: LookId) => {
    // A Pro look without Pro: tried on here, to see it before paying for it.
    if (!isFreeLook(look) && !billing.isPro) {
      if (look === tried) return;
      haptic.select();
      tryLook(look);
      return;
    }
    tryLook(null);
    if (look === choice.look) return;
    haptic.select();
    setThemeChoice({ look });
  };
  // The previews draw each look in its own typefaces.
  const [, setFontsReady] = useState(false);
  useEffect(() => {
    void loadAllLookFonts().then(() => setFontsReady(true));
  }, []);
  const tried = useLookTried();
  const lookKept = billing.isPro || isFreeLook(choice.look) ? choice.look : FREE_LOOK;
  const lookInUse = tried ?? lookKept;
  // Rows of four where there's room for them, else threes.
  const [looksWide, setLooksWide] = useState(false);
  // The mode previews draw dark the way it'll look: Dim's grey where it applies.
  const darkTone = dimApplies('dark', lookInUse, choice.dark) ? 'dim' : 'dark';
  const accentInUse = billing.isPro || choice.accent === FREE_ACCENT ? choice.accent : FREE_ACCENT;

  const solidLook = LOOKS[lookInUse].solid;

  // Celebrations: yours with Pro, confetti without. Picking one plays it.
  const celebrationInUse = celebrationFor(prefs.celebration, billing.isPro);
  const [playing, setPlaying] = useState(0);
  const pickCelebration = (style: CelebrationStyle) => {
    if (style !== FREE_CELEBRATION && !billing.isPro) {
      haptic.tap();
      openPro('celebrations');
      return;
    }
    haptic.select();
    if (style !== prefs.celebration) setPref('celebration', style);
    setPlaying((count) => count + 1);
  };

  // Sounds: Arcade with Pro, Marimba without. Picking one plays a record in it.
  const packInUse = soundPackFor(prefs.soundPack, billing.isPro);
  const pickSoundPack = (soundPack: SoundPack) => {
    if (soundPack !== FREE_SOUND_PACK && !billing.isPro) {
      haptic.tap();
      openPro('sounds');
      return;
    }
    haptic.select();
    if (soundPack !== prefs.soundPack) setPref('soundPack', soundPack);
    playSound('record', 0, soundPack);
  };

  // Corners: rounder or sharper than the look's, with Pro (like the looks).
  const cornersInUse = billing.isPro ? choice.corners : 'standard';
  const squareLook = LOOKS[lookInUse].radius.md === 0;
  const pickCorners = (corners: CornerStyle) => {
    if (corners !== 'standard' && !billing.isPro) {
      haptic.tap();
      openPro('themes');
      return;
    }
    haptic.select();
    if (corners !== choice.corners) setThemeChoice({ corners });
  };


  // The layout in use: yours once chosen, else automatic (the sidebar on the website on a wide screen).
  const { width } = useWindowDimensions();
  const layout = layoutFor(choice.nav, width, Platform.OS === 'web');
  const pickLayout = (next: NavLayout) => {
    if (next === choice.nav) return;
    haptic.select();
    setThemeChoice({ nav: next });
  };

  // The map's style: Standard for everyone, the rest with Pro (like the looks).
  const mapStyleInUse = mapStyleFor(choice.mapStyle, billing.isPro);
  const pickMapStyle = (id: MapStyleId) => {
    if (id !== FREE_MAP_STYLE && !billing.isPro) {
      haptic.tap();
      openPro('themes');
      return;
    }
    if (id === choice.mapStyle) return;
    haptic.select();
    setThemeChoice({ mapStyle: id });
  };
  const scheme = color.label === '#FFFFFF' ? 'dark' : 'light';
  // The phone's own Reduce Motion: with it on, Appearance's switch has nothing left to do.
  const phoneCalm = useReducedMotion();

  const pickAccent = (accent: AccentId) => {
    if (accent !== FREE_ACCENT && !billing.isPro) {
      haptic.tap();
      openPro('themes');
      return;
    }
    if (accent === choice.accent) return;
    haptic.select();
    setThemeChoice({ accent });
  };

  // Opened at one part of the page (Profile's search: "accent", "text size"): each part's heading is measured
  // once it's drawn, and the page scrolls to it.
  const params = useLocalSearchParams<{ section?: string }>();
  const scroller = useRef<ScrollViewInstance | null>(null);
  const scrolledY = useRef(0);
  const heads = useRef(new Map<string, Measurable | null>());
  const headFns = useRef(new Map<string, (node: unknown) => void>());
  const headRef = (id: string) => {
    let keep = headFns.current.get(id);
    if (!keep) {
      keep = (node: unknown) => void heads.current.set(id, node as Measurable | null);
      headFns.current.set(id, keep);
    }
    return keep;
  };
  const stillMotion = useReducedMotion();
  // In a browser the page's bar lies over its top: a part jumped to comes to rest under it.
  const barHeight = useContext(HeaderHeightContext) ?? 0;
  const under = Platform.OS === 'web' ? barHeight : 0;
  const section = typeof params.section === 'string' ? params.section : null;
  // The page past its first sections (Mode and dark), a frame after them: their previews are most of what it
  // draws, and opening it took 1.2 to 1.8 s with the CPU slowed four times (0.7 to 0.9 s without them). Opened at a
  // section (Profile's search), all at once, so the jump finds it.
  const [rest, setRest] = useState(() => section !== null && section !== 'mode');
  useEffect(() => {
    if (rest) return;
    const frame = requestAnimationFrame(() => startTransition(() => setRest(true)));
    return () => cancelAnimationFrame(frame);
  }, [rest]);
  useEffect(() => {
    if (!section || section === 'mode') return;
    const timer = setTimeout(() => {
      const head = heads.current.get(section);
      const view = scroller.current as unknown as Measurable | null;
      if (!head?.measureInWindow || !view?.measureInWindow) return;
      view.measureInWindow((_x, viewTop) =>
        head.measureInWindow((_hx, headTop) => scroller.current?.scrollTo({ y: Math.max(0, scrolledY.current + headTop - viewTop - under - space[3]), animated: !stillMotion })),
      );
    }, 300);
    return () => clearTimeout(timer);
    // Once, as the page arrives with its part named.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section]);

  return (
    <View style={styles.flex}>
      <PageScroll ref={scroller} onScroll={(event) => void (scrolledY.current = event.nativeEvent.contentOffset.y)} style={styles.page} contentContainerStyle={styles.content}>
        <ScreenOptions options={{ title: 'Appearance' }} />

        <Txt variant="section" color={color.labelSecondary} accessibilityRole="header" level={2} style={styles.section}>
          Mode
        </Txt>
        <View style={styles.modes} accessibilityRole="radiogroup" accessibilityLabel="Mode">
          {MODES.map((mode) => {
            const on = choice.appearance === mode.id;
            return (
              <Pressable
                key={mode.id}
                onPress={() => pickMode(mode.id)}
                accessibilityRole="radio"
                aria-checked={on}
                accessibilityLabel={mode.id === 'system' ? 'Automatic, matches your phone' : mode.label}
                style={styles.mode}
              >
                <View style={[styles.preview, on && styles.previewOn]}>
                  {mode.id === 'system' ? (
                    <View style={styles.split}>
                      <MiniScreen tone="light" />
                      <MiniScreen tone={darkTone} />
                    </View>
                  ) : (
                    <MiniScreen tone={mode.id === 'dark' ? darkTone : mode.id} />
                  )}
                </View>
                <SteadyTxt on={on} variant="subhead">
                  {mode.label}
                </SteadyTxt>
                <Icon name={on ? 'done' : 'todo'} size={22} color={on ? color.brand : color.labelTertiary} />
              </Pressable>
            );
          })}
        </View>
        <Txt variant="footnote" color={color.labelSecondary} style={styles.note}>
          Automatic matches your phone’s light or dark setting.
        </Txt>

        <View ref={headRef('dark')}>
          <Txt variant="section" color={color.labelSecondary} accessibilityRole="header" level={2} style={[styles.section, styles.sectionGap]}>
            Dark mode
          </Txt>
        </View>
        <View style={styles.modes} accessibilityRole="radiogroup">
          {DARK_STYLES.map((style) => {
            const on = choice.dark === style.id;
            return (
              <Pressable
                key={style.id}
                onPress={() => pickDark(style.id)}
                accessibilityRole="radio"
                aria-checked={on}
                accessibilityLabel={`${style.label}: ${style.blurb}`}
                style={styles.darkStyle}
              >
                <View style={[styles.preview, styles.previewWide, on && styles.previewOn]}>
                  <MiniScreen tone={style.id === 'dim' ? 'dim' : 'dark'} />
                </View>
                <View style={styles.darkText}>
                  <SteadyTxt on={on} variant="subhead">
                    {style.label}
                  </SteadyTxt>
                  <Txt variant="caption" color={color.labelSecondary} style={styles.centred}>
                    {style.blurb}
                  </Txt>
                </View>
                <Icon name={on ? 'done' : 'todo'} size={22} color={on ? color.brand : color.labelTertiary} />
              </Pressable>
            );
          })}
        </View>
        <Txt variant="footnote" color={color.labelSecondary} style={styles.note}>
          {lookInUse === FREE_LOOK ? 'How GymGO looks whenever it’s dark.' : `${LOOKS[lookInUse].name} draws dark its own way. Dim is for the Standard look.`}
        </Txt>

        {rest && (
          <>
            {/* How you get around: the floating tab bar or a sidebar menu, automatic until chosen (lib/navLayout.ts). */}
            <View ref={headRef('layout')} style={styles.accentHead}>
              <Txt variant="section" color={color.labelSecondary} accessibilityRole="header" level={2}>
                Layout
              </Txt>
            </View>
            <View style={styles.modes} accessibilityRole="radiogroup">
              {LAYOUTS.map((item) => {
                const on = layout === item.id;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => pickLayout(item.id)}
                    accessibilityRole="radio"
                    aria-checked={on}
                    accessibilityLabel={`${item.label}: ${item.blurb}`}
                    style={styles.darkStyle}
                  >
                    <View style={[styles.preview, styles.previewWide, on && styles.previewOn]}>
                      <LayoutPreview layout={item.id} tone={scheme === 'dark' ? darkTone : 'light'} />
                    </View>
                    <View style={styles.darkText}>
                      <SteadyTxt on={on} variant="subhead">
                        {item.label}
                      </SteadyTxt>
                      <Txt variant="caption" color={color.labelSecondary} style={styles.centred}>
                        {item.blurb}
                      </Txt>
                    </View>
                    <Icon name={on ? 'done' : 'todo'} size={22} color={on ? color.brand : color.labelTertiary} />
                  </Pressable>
                );
              })}
            </View>
            {layout === 'sidebar' && (
              <Animated.View entering={FADE_IN} style={[styles.glassCard, styles.layoutOptions]}>
                <View style={styles.toggleRow}>
                  <View style={styles.flex}>
                    <Txt variant="body">Fold away on the map</Txt>
                    <Txt variant="footnote" color={color.labelSecondary}>
                      A small capsule on Explore. Its arrow opens the sidebar
                    </Txt>
                  </View>
                  <Toggle
                    value={choice.foldOnMap}
                    onValueChange={(foldOnMap) => {
                      haptic.select();
                      setThemeChoice({ foldOnMap });
                    }}
                    accessibilityLabel="Fold the sidebar away on the map"
                  />
                </View>
              </Animated.View>
            )}
            <Txt variant="footnote" color={color.labelSecondary} style={styles.note}>
              {choice.nav === 'auto'
                ? 'Automatic: the sidebar on a computer, the tab bar on a phone. Choose one to use it everywhere.'
                : layout === 'sidebar'
                  ? `A menu down the left with the tabs and your training. On a wide screen it stays open beside the page${choice.foldOnMap ? ' and folds away on the map' : ', including the map'}. On a phone, tap Menu at the bottom to open it.`
                  : 'The four tabs float at the bottom of the screen.'}
            </Txt>
            {choice.nav !== 'auto' && (
              <Pressable
                onPress={() => {
                  haptic.select();
                  setThemeChoice({ nav: 'auto' });
                }}
                accessibilityRole="button"
                accessibilityLabel="Use the automatic layout: the sidebar on a computer, the tab bar on a phone"
                hitSlop={8}
                style={styles.autoLayout}
              >
                <Txt variant="footnote" color={color.brand} style={face('semibold')}>
                  Use automatic
                </Txt>
              </Pressable>
            )}

            <View ref={headRef('text')} style={styles.accentHead}>
              <Txt variant="section" color={color.labelSecondary} accessibilityRole="header" level={2}>
                Text
              </Txt>
            </View>
            <View style={styles.glassCard}>
              <View style={styles.textSample} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
                <Txt variant="headline">Doherty’s Gym</Txt>
                <Txt variant="subhead" color={color.labelSecondary}>
                  {`Visitors welcome until ${timeLabel(21 * 60)} · Casual visit A$20`}
                </Txt>
              </View>
              {/* Each size as "Aa" at that size, so the steps show at a glance. */}
              <View style={styles.sizes} accessibilityRole="radiogroup">
                {TEXT_SIZES.map((size) => {
                  const on = choice.textSize === size.id;
                  return (
                    <Pressable
                      key={size.id}
                      onPress={() => {
                        if (on) return;
                        haptic.select();
                        setThemeChoice({ textSize: size.id as TextSize });
                      }}
                      accessibilityRole="radio"
                      aria-checked={on}
                      accessibilityLabel={`${size.label} text, ${Math.round(size.scale * 100)}%`}
                      style={({ pressed }) => [styles.sizeTile, pressed && { opacity: 0.75 }]}
                    >
                      <View style={[styles.sizeFace, on && styles.sampleOn]}>
                        <Txt style={[face('semibold'), { fontSize: Math.round(22 * size.scale), lineHeight: Math.round(28 * size.scale) }]} color={on ? color.brandOnTint : color.label} maxFontSizeMultiplier={1}>
                          Aa
                        </Txt>
                      </View>
                      <SteadyTxt on={on} variant="footnote" color={on ? color.label : color.labelSecondary} numberOfLines={2} hyphens>
                        {size.label}
                      </SteadyTxt>
                    </Pressable>
                  );
                })}
              </View>
              <View style={styles.toggleRow}>
                <View style={styles.flex}>
                  <Txt variant="body">Bold text</Txt>
                  <Txt variant="footnote" color={color.labelSecondary}>
                    Every word a step heavier
                  </Txt>
                </View>
                <Toggle
                  value={choice.bold}
                  onValueChange={(bold) => {
                    haptic.select();
                    setThemeChoice({ bold });
                  }}
                  accessibilityLabel="Bold text"
                />
              </View>
            </View>
            <Txt variant="footnote" color={color.labelSecondary} style={styles.note}>
              Adds to your phone’s text size setting. Free for everyone.
            </Txt>

            <View ref={headRef('motion')} style={styles.accentHead}>
              <Txt variant="section" color={color.labelSecondary} accessibilityRole="header" level={2}>
                Motion
              </Txt>
            </View>
            <View style={styles.glassCard}>
              <View style={styles.toggleRow}>
                <View style={styles.flex}>
                  <Txt variant="body">Reduce motion</Txt>
                  <Txt variant="footnote" color={color.labelSecondary}>
                    Things appear in place instead of sliding, gliding and popping
                  </Txt>
                </View>
                <Toggle
                  value={choice.reduceMotion || phoneCalm}
                  disabled={phoneCalm}
                  onValueChange={(reduceMotion) => {
                    haptic.select();
                    setThemeChoice({ reduceMotion });
                  }}
                  accessibilityLabel="Reduce motion"
                />
              </View>
              <View style={styles.toggleRule} />
              <View style={styles.toggleRow}>
                <View style={styles.flex}>
                  <Txt variant="body">Move widgets with buttons</Txt>
                  <Txt variant="footnote" color={color.labelSecondary}>
                    Show up and down buttons on widgets when customising Home, instead of dragging
                  </Txt>
                </View>
                <Toggle
                  value={choice.moveButtons}
                  onValueChange={(moveButtons) => {
                    haptic.select();
                    setThemeChoice({ moveButtons });
                  }}
                  accessibilityLabel="Move widgets with buttons"
                />
              </View>
            </View>
            <Txt variant="footnote" color={color.labelSecondary} style={styles.note}>
              {phoneCalm
                ? 'Reduce Motion is on in your phone’s settings.'
                : 'Reduces motion in GymGO only, including celebrations.'}
            </Txt>

            <View ref={headRef('look')} style={styles.accentHead}>
              <Txt variant="section" color={color.labelSecondary} accessibilityRole="header" level={2}>
                Look
              </Txt>
              {/* Standard and Minimal are everyone's; each Pro look carries its own crown. */}
            </View>
            {/* The same choice as Mode, at hand here: every look comes in both, and the samples follow it. */}
            <View style={styles.lookMode}>
              <Segmented options={MODES.map((mode) => ({ value: mode.id, label: mode.label }))} value={choice.appearance} onChange={pickMode} />
            </View>
            <View style={styles.looks} accessibilityRole="radiogroup" accessibilityLabel="Look" onLayout={(event) => setLooksWide(event.nativeEvent.layout.width >= LOOKS_FIVE_ACROSS)}>
              {LOOK_GROUPS.map((group, at) => (
                <View key={group.name} style={[styles.lookGroup, at > 0 && styles.lookGroupNext]}>
                  <Txt variant="footnote" color={color.labelSecondary} style={styles.lookGroupName}>
                    {group.name}
                  </Txt>
                  <View style={styles.lookRow}>
                    {group.looks.map((id) => {
                      const on = lookInUse === id;
                      const locked = !isFreeLook(id) && !billing.isPro;
                      return (
                        <Pressable
                          key={id}
                          onPress={() => pickLook(id)}
                          accessibilityRole="radio"
                          aria-checked={on}
                          accessibilityLabel={`${LOOKS[id].name}: ${LOOKS[id].blurb}${locked ? '. Part of GymGO Pro, to try here' : ''}`}
                          style={({ pressed }) => [styles.lookTile, looksWide && styles.lookTileFive, pressed && { opacity: 0.75 }]}
                        >
                          <LookPreview look={id} accent={accentInUse} dark={choice.dark} on={on} />
                          <View style={styles.lookName}>
                            {locked && <Icon name="crown" size={12} color={color.labelTertiary} />}
                            <SteadyTxt on={on} variant="footnote" color={on ? color.label : color.labelSecondary} numberOfLines={2} hyphens>
                              {LOOKS[id].name}
                            </SteadyTxt>
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ))}
            </View>
            <Txt variant="footnote" color={color.labelSecondary} style={styles.note}>
              {LOOKS[lookInUse].blurb}. Green, orange and grey mean the same in every look.
            </Txt>

            <View ref={headRef('corners')} style={styles.accentHead}>
              <Txt variant="section" color={color.labelSecondary} accessibilityRole="header" level={2}>
                Corners
              </Txt>
              {!billing.isPro && (
                <View style={styles.proTag}>
                  <Icon name="crown" size={11} color={color.brandOnTint} />
                  <Txt variant="caption" color={color.brandOnTint} style={face('semibold')}>
                    PRO
                  </Txt>
                </View>
              )}
            </View>
            <View style={styles.modes} accessibilityRole="radiogroup">
              {CORNER_STYLES.map((style) => {
                const on = cornersInUse === style.id;
                const locked = style.id !== 'standard' && !billing.isPro;
                const corner = cornersFor(LOOKS[lookInUse].radius, style.id).lg;
                return (
                  <Pressable
                    key={style.id}
                    onPress={() => pickCorners(style.id)}
                    accessibilityRole="radio"
                    aria-checked={on}
                    accessibilityLabel={`${style.label}: ${style.blurb}${locked ? '. Part of GymGO Pro' : ''}`}
                    style={styles.darkStyle}
                  >
                    <View style={[styles.cornerPreview, { borderRadius: corner }, on && styles.cornerOn]}>
                      <View style={[styles.cornerButton, { borderRadius: Math.min(corner, 14) }]} />
                    </View>
                    <View style={styles.lookName}>
                      {locked && <Icon name="crown" size={12} color={color.labelTertiary} />}
                      <SteadyTxt on={on} variant="subhead">
                        {style.label}
                      </SteadyTxt>
                    </View>
                    <Icon name={on ? 'done' : 'todo'} size={22} color={on ? color.brand : color.labelTertiary} />
                  </Pressable>
                );
              })}
            </View>
            <Txt variant="footnote" color={color.labelSecondary} style={styles.note}>
              {squareLook
                ? `${LOOKS[lookInUse].name} is square by design, so its corners stay square.`
                : `${CORNER_STYLES.find((style) => style.id === cornersInUse)!.blurb}, on cards, buttons and sheets. Round buttons and pills stay round.`}
            </Txt>

            <View ref={headRef('glass')} style={styles.accentHead}>
              <Txt variant="section" color={color.labelSecondary} accessibilityRole="header" level={2}>
                Liquid Glass
              </Txt>
            </View>
            <GlassChooser committed={choice.glass} solidLook={solidLook} lookName={LOOKS[lookInUse].name} />
            <Txt variant="footnote" color={color.labelSecondary} style={styles.note}>
              {solidLook
                ? `${LOOKS[lookInUse].name} doesn’t use glass effects. Choose Standard, Frost or Liquid to use Liquid Glass.`
                : solidIsAsked()
                  ? `Your device is set to reduce transparency, increase contrast or use a high-contrast theme, so GymGO is solid for now. Your choice here comes back when that setting is off.`
                  : `How glassy GymGO is: the controls, sheets and bars over the map, and the cards on every page, with ${LOOKS[lookInUse].backdrop ? 'the page’s colours showing' : 'your accent glowing'} through from behind. 0% makes it all solid; 100% is the clearest that keeps text readable.`}
            </Txt>

            <View ref={headRef('accent')} style={styles.accentHead}>
              <Txt variant="section" color={color.labelSecondary} accessibilityRole="header" level={2}>
                Accent
              </Txt>
              {!billing.isPro && (
                <View style={styles.proTag}>
                  <Icon name="crown" size={11} color={color.brandOnTint} />
                  <Txt variant="caption" color={color.brandOnTint} style={face('semibold')}>
                    PRO
                  </Txt>
                </View>
              )}
            </View>
            {/* A grid of swatches, round the colour wheel. */}
            <View style={styles.grid} accessibilityRole="radiogroup">
              {ACCENT_IDS.map((id) => {
                const accent = ACCENTS[id];
                // The accent in use: a Pro accent kept from before shows as Indigo without Pro.
                const on = (billing.isPro || choice.accent === FREE_ACCENT ? choice.accent : FREE_ACCENT) === id;
                const locked = id !== FREE_ACCENT && !billing.isPro;
                const scheme = color.label === '#FFFFFF' ? 'dark' : 'light';
                return (
                  <Pressable
                    key={id}
                    onPress={() => pickAccent(id)}
                    accessibilityRole="radio"
                    aria-checked={on}
                    accessibilityLabel={`${accent.name}${locked ? ', part of GymGO Pro' : ''}`}
                    style={({ pressed }) => [styles.tile, pressed && { opacity: 0.7 }]}
                  >
                    <View style={[styles.ring, on && { borderColor: accent[scheme].brand }]}>
                      <View style={[styles.swatch, { backgroundColor: accent[scheme].brandFill }]}>
                        {ACCENT_PAINTS[id] && <BrandFill paint={ACCENT_PAINTS[id]} />}
                        {on ? (
                          <Animated.View entering={FADE_IN}>
                            <DrawnCheck size={18} color={color.onBrand} />
                          </Animated.View>
                        ) : locked ? (
                          <Icon name="crown" size={14} color={color.onBrandSoft} />
                        ) : null}
                      </View>
                    </View>
                    <SteadyTxt on={on} variant="footnote" color={on ? color.label : color.labelSecondary} numberOfLines={2} hyphens>
                      {accent.name}
                    </SteadyTxt>
                  </Pressable>
                );
              })}
              <CustomTile committed={choice.customHue} on={accentInUse === 'custom'} locked={!billing.isPro} onPress={() => pickAccent('custom')} />
            </View>
            {accentInUse === 'custom' && <HueChooser committed={choice.customHue} />}
            <Txt variant="footnote" color={color.labelSecondary} style={styles.note}>
              {billing.isPro
                ? 'The accent colour is used for buttons, links and selections. Status colours (green, orange and grey) stay the same.'
                : 'Indigo is free. Other accents and styles come with GymGO Pro. Dark mode is free.'}
            </Txt>

            <View ref={headRef('map')} style={styles.accentHead}>
              <Txt variant="section" color={color.labelSecondary} accessibilityRole="header" level={2}>
                Map
              </Txt>
              {!billing.isPro && (
                <View style={styles.proTag}>
                  <Icon name="crown" size={11} color={color.brandOnTint} />
                  <Txt variant="caption" color={color.brandOnTint} style={face('semibold')}>
                    PRO
                  </Txt>
                </View>
              )}
            </View>
            <View style={styles.celebrations} accessibilityRole="radiogroup">
              {MAP_STYLES.map((item) => {
                const on = mapStyleInUse === item.id;
                const locked = item.id !== FREE_MAP_STYLE && !billing.isPro;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => pickMapStyle(item.id)}
                    accessibilityRole="radio"
                    aria-checked={on}
                    accessibilityLabel={`${item.name}: ${item.blurb}${locked ? '. Part of GymGO Pro' : ''}`}
                    style={({ pressed }) => [styles.celebration, pressed && { opacity: 0.75 }]}
                  >
                    <View style={[styles.mapFrame, on && styles.mapFrameOn]}>
                      <MiniMap palette={item.preview} />
                    </View>
                    <View style={styles.lookName}>
                      {locked && <Icon name="crown" size={12} color={color.labelTertiary} />}
                      <SteadyTxt on={on} variant="footnote" color={on ? color.label : color.labelSecondary} numberOfLines={2} hyphens>
                        {item.name}
                      </SteadyTxt>
                    </View>
                  </Pressable>
                );
              })}
            </View>
            <Txt variant="footnote" color={color.labelSecondary} style={styles.note}>
              {mapNote(mapStyleInUse, scheme, billing.isPro)}
            </Txt>

            <View ref={headRef('celebrations')} style={styles.accentHead}>
              <Txt variant="section" color={color.labelSecondary} accessibilityRole="header" level={2}>
                Celebrations
              </Txt>
              {!billing.isPro && (
                <View style={styles.proTag}>
                  <Icon name="crown" size={11} color={color.brandOnTint} />
                  <Txt variant="caption" color={color.brandOnTint} style={face('semibold')}>
                    PRO
                  </Txt>
                </View>
              )}
            </View>
            <View style={styles.celebrations} accessibilityRole="radiogroup">
              {CELEBRATIONS.map((item) => {
                const on = celebrationInUse === item.id;
                const locked = item.id !== FREE_CELEBRATION && !billing.isPro;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => pickCelebration(item.id)}
                    accessibilityRole="radio"
                    aria-checked={on}
                    accessibilityLabel={`${item.name}: ${item.blurb}${locked ? '. Part of GymGO Pro' : ''}`}
                    style={({ pressed }) => [styles.celebration, pressed && { opacity: 0.75 }]}
                  >
                    <View style={[styles.sampleTile, on && styles.sampleOn]}>
                      <Icon name={item.icon} size={26} color={on ? color.brand : color.labelSecondary} weight="regular" />
                    </View>
                    <View style={styles.lookName}>
                      {locked && <Icon name="crown" size={12} color={color.labelTertiary} />}
                      <SteadyTxt on={on} variant="footnote" color={on ? color.label : color.labelSecondary} numberOfLines={2} hyphens>
                        {item.name}
                      </SteadyTxt>
                    </View>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.playRow}>
              <PrimaryButton label="Play it" icon="play" tone="quiet" onPress={() => setPlaying((count) => count + 1)} />
            </View>
            <Txt variant="footnote" color={color.labelSecondary} style={styles.note}>
              {`${CELEBRATIONS.find((item) => item.id === celebrationInUse)!.blurb}. Plays on the workout summary when you set a record or meet your weekly goal${billing.isPro ? '' : '. Fireworks, stars and emoji come with GymGO Pro'}. Off when Reduce Motion is on.`}
            </Txt>

            <View ref={headRef('sounds')} style={styles.accentHead}>
              <Txt variant="section" color={color.labelSecondary} accessibilityRole="header" level={2}>
                Sounds
              </Txt>
              {!billing.isPro && (
                <View style={styles.proTag}>
                  <Icon name="crown" size={11} color={color.brandOnTint} />
                  <Txt variant="caption" color={color.brandOnTint} style={face('semibold')}>
                    PRO
                  </Txt>
                </View>
              )}
            </View>
            <View style={styles.celebrations} accessibilityRole="radiogroup">
              {SOUND_PACKS.map((item) => {
                const on = packInUse === item.id;
                const locked = item.id !== FREE_SOUND_PACK && !billing.isPro;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => pickSoundPack(item.id)}
                    accessibilityRole="radio"
                    aria-checked={on}
                    accessibilityLabel={`${item.name}: ${item.blurb}${locked ? '. Part of GymGO Pro' : ''}`}
                    style={({ pressed }) => [styles.soundPack, pressed && { opacity: 0.75 }]}
                  >
                    <View style={[styles.sampleTile, on && styles.sampleOn]}>
                      <Icon name={item.icon} size={26} color={on ? color.brand : color.labelSecondary} weight="regular" />
                    </View>
                    <View style={styles.lookName}>
                      {locked && <Icon name="crown" size={12} color={color.labelTertiary} />}
                      <SteadyTxt on={on} variant="footnote" color={on ? color.label : color.labelSecondary} numberOfLines={2} hyphens>
                        {item.name}
                      </SteadyTxt>
                    </View>
                    <Txt variant="caption" color={color.labelSecondary} style={styles.centred}>
                      {item.blurb}
                    </Txt>
                  </Pressable>
                );
              })}
            </View>
            <Txt variant="footnote" color={color.labelSecondary} style={styles.note}>
              {prefs.sounds
                ? `${TAP} one to hear a new record in it. It voices check-ins, records, sets and the timers; the cards keep their own sounds${billing.isPro ? '' : '. Arcade comes with GymGO Pro'}.`
                : 'Sounds are off. Turn them on in Profile → Settings.'}
            </Txt>

            <View ref={headRef('clock')} style={styles.accentHead}>
              <Txt variant="section" color={color.labelSecondary} accessibilityRole="header" level={2}>
                Clock
              </Txt>
            </View>
            <View style={styles.modes} accessibilityRole="radiogroup">
              {CLOCKS.map((clock) => {
                const on = (choice.clock24 ? '24' : '12') === clock.id;
                return (
                  <Pressable
                    key={clock.id}
                    onPress={() => {
                      if (on) return;
                      haptic.select();
                      setThemeChoice({ clock24: clock.id === '24' });
                    }}
                    accessibilityRole="radio"
                    aria-checked={on}
                    accessibilityLabel={`${clock.label}: ${clock.time.replace('\u00a0', ' ')}`}
                    style={({ pressed }) => [styles.darkStyle, pressed && { opacity: 0.75 }]}
                  >
                    <View style={[styles.clockFace, on && styles.sampleOn]}>
                      <Txt variant="title2" color={on ? color.brandOnTint : color.label} style={face('bold')}>
                        {clock.time}
                      </Txt>
                      <Txt variant="caption" color={on ? color.labelSecondaryOnTint : color.labelSecondary}>
                        {clock.later}
                      </Txt>
                    </View>
                    <SteadyTxt on={on} variant="subhead">
                      {clock.label}
                    </SteadyTxt>
                  </Pressable>
                );
              })}
            </View>
            <Txt variant="footnote" color={color.labelSecondary} style={styles.note}>
              {`Times read like ${timeLabel(19 * 60)}, for opening hours, visit times and reminders.`}
            </Txt>

            {prefs.gymPal && (
              <>
                <View ref={headRef('gympal')} style={styles.accentHead}>
                  <Txt variant="section" color={color.labelSecondary} accessibilityRole="header" level={2}>
                    GymPal’s button
                  </Txt>
                </View>
                {/* How he waits: each drawn on the side you've chosen. */}
                <View style={styles.modes} accessibilityRole="radiogroup">
                  {GYMPAL_BUTTONS.map((item) => {
                    const on = choice.gymPalLauncher === item.id;
                    return (
                      <Pressable
                        key={item.id}
                        onPress={() => {
                          if (on) return;
                          haptic.select();
                          setThemeChoice({ gymPalLauncher: item.id });
                        }}
                        accessibilityRole="radio"
                        aria-checked={on}
                        accessibilityLabel={`${item.label}: ${item.blurb}`}
                        style={styles.darkStyle}
                      >
                        <View style={[styles.preview, styles.previewWide, on && styles.previewOn]}>
                          <GymPalPreview button={item.id} side={choice.gymPalSide} tone={scheme === 'dark' ? darkTone : 'light'} />
                        </View>
                        <View style={styles.darkText}>
                          <SteadyTxt on={on} variant="subhead">
                            {item.label}
                          </SteadyTxt>
                          <Txt variant="caption" color={color.labelSecondary} style={styles.centred}>
                            {item.blurb}
                          </Txt>
                        </View>
                        <Icon name={on ? 'done' : 'todo'} size={22} color={on ? color.brand : color.labelTertiary} />
                      </Pressable>
                    );
                  })}
                </View>
                {/* Which side: each drawn with the way he waits. */}
                <View style={[styles.modes, styles.sideRow]} accessibilityRole="radiogroup">
                  {GYMPAL_SIDES.map((item) => {
                    const on = choice.gymPalSide === item.id;
                    return (
                      <Pressable
                        key={item.id}
                        onPress={() => {
                          if (on) return;
                          haptic.select();
                          setThemeChoice({ gymPalSide: item.id });
                        }}
                        accessibilityRole="radio"
                        aria-checked={on}
                        accessibilityLabel={`GymPal on the ${item.id} side`}
                        style={styles.sideTile}
                      >
                        <View style={[styles.preview, styles.previewSide, on && styles.previewOn]}>
                          <GymPalPreview button={choice.gymPalLauncher} side={item.id} tone={scheme === 'dark' ? darkTone : 'light'} />
                        </View>
                        <View style={styles.sideLabel}>
                          <Icon name={on ? 'done' : 'todo'} size={20} color={on ? color.brand : color.labelTertiary} />
                          <SteadyTxt on={on} variant="subhead">
                            {item.label}
                          </SteadyTxt>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
                <Txt variant="footnote" color={color.labelSecondary} style={styles.note}>
                  {gymPalHow(choice.gymPalLauncher, choice.gymPalSide)}
                </Txt>
              </>
            )}
          </>
        )}
      </PageScroll>
      {tried && (
        <Animated.View entering={FADE_IN} style={styles.tryBar} aria-live="polite">
          <Glass kind="sheet" style={styles.tryGlass}>
            <View style={styles.flex}>
              <Txt variant="headline">{`Trying ${LOOKS[tried].name}`}</Txt>
              <Txt variant="footnote" color={color.labelSecondary}>
                On this page only. Pro keeps it everywhere.
              </Txt>
            </View>
            <View style={styles.tryButtons}>
              <View style={styles.flex}>
                <PrimaryButton label="Put it back" tone="quiet" onPress={() => tryLook(null)} />
              </View>
              <View style={styles.flex}>
                <PrimaryButton label="Get Pro" tone="quiet" onPress={() => openPro('themes')} />
              </View>
            </View>
          </Glass>
        </Animated.View>
      )}
      {playing > 0 && <Celebration key={playing} style={celebrationInUse} />}
    </View>
  );
}

/** What each way of keeping GymPal does, and the other ways in. */
function gymPalHow(button: GymPalButton, side: 'left' | 'right'): string {
  const keys = Platform.OS === 'web' ? ` On a computer, ${GYMPAL_KEYS} also opens it.` : '';
  const off = ' To turn GymPal off completely, go to Profile → Settings.';
  if (button === 'tab') return `A small tab on the ${side} edge of the screen. ${TAP} it or pull it in.${keys}${off}`;
  if (button === 'corner') return `A button in the bottom ${side} corner.${keys}${off}`;
  return `Nothing on screen.${Platform.OS === 'web' ? ` ${GYMPAL_KEYS} opens it` : ` Swipe in from the ${side} edge, near the bottom, to open it`}, or use Profile → Ask GymPal.${off}`;
}

/** "Your own" among the accents: the colour you picked, or a rainbow ring before you have. */
/** What the map style in use looks like, and where it differs. */
function mapNote(id: MapStyleId, scheme: 'light' | 'dark', isPro: boolean): string {
  const style = mapStyle(id);
  const dark = scheme === 'dark' && id !== 'deep' ? ' In dark mode every style but Deep blue shows the dark map.' : '';
  // An iPhone draws Apple's map, which has nothing like Classic.
  const apple = Platform.OS === 'ios' ? ' On iPhone, these use Apple Maps styles.' : '';
  const pro = isPro ? '' : ' Muted, Classic and Deep blue come with GymGO Pro.';
  return `${style.blurb}, on Explore’s map.${dark}${apple}${pro}`;
}

/** A tiny screen in each layout: the tab bar floating at its foot, or the sidebar down its left. */
function LayoutPreview({ layout, tone }: { layout: NavLayout; tone: keyof typeof PREVIEW }) {
  const p = PREVIEW[tone];
  return (
    <View style={[styles.layoutScreen, { backgroundColor: p.page }]}>
      {layout === 'sidebar' && (
        <View style={[styles.layoutSide, { backgroundColor: p.card }]}>
          <View style={[styles.layoutRow, { backgroundColor: color.brandTint }]}>
            <View style={[styles.layoutDot, { backgroundColor: color.brand }]} />
            <View style={[styles.miniLine, styles.layoutLine, { backgroundColor: color.brand }]} />
          </View>
          {[0.7, 0.55, 0.65, 0.5].map((width, index) => (
            <View key={index} style={styles.layoutRow}>
              <View style={[styles.layoutDot, { backgroundColor: p.line }]} />
              <View style={[styles.miniLine, { backgroundColor: p.line, width: `${width * 100}%` }]} />
            </View>
          ))}
        </View>
      )}
      <View style={styles.layoutBody}>
        <View style={[styles.miniCard, { backgroundColor: p.card }]}>
          <View style={[styles.miniLine, { backgroundColor: p.text, width: '70%' }]} />
          <View style={[styles.miniLine, { backgroundColor: p.line, width: '50%' }]} />
        </View>
        <View style={[styles.miniCard, { backgroundColor: p.card }]}>
          <View style={[styles.miniLine, { backgroundColor: p.text, width: '60%' }]} />
          <View style={[styles.miniLine, { backgroundColor: p.line, width: '40%' }]} />
        </View>
      </View>
      {layout === 'tabs' && (
        <View style={[styles.layoutTabs, { backgroundColor: p.card }]}>
          {[0, 1, 2, 3].map((index) => (
            <View key={index} style={[styles.layoutDot, { backgroundColor: index === 0 ? color.brand : p.line }]} />
          ))}
        </View>
      )}
    </View>
  );
}

/** A tiny screen with GymPal waiting on it: its tab on the edge, its button in the corner, or (hidden) only the strip you swipe in from. */
function GymPalPreview({ button, side, tone }: { button: GymPalButton; side: 'left' | 'right'; tone: keyof typeof PREVIEW }) {
  const p = PREVIEW[tone];
  const left = side === 'left';
  return (
    <View style={[styles.mini, { backgroundColor: p.page }]}>
      <View style={[styles.miniCard, { backgroundColor: p.card }]}>
        <View style={[styles.miniLine, { backgroundColor: p.text, width: '70%' }]} />
        <View style={[styles.miniLine, { backgroundColor: p.line, width: '50%' }]} />
      </View>
      <View style={[styles.miniCard, { backgroundColor: p.card }]}>
        <View style={[styles.miniLine, { backgroundColor: p.text, width: '60%' }]} />
        <View style={[styles.miniLine, { backgroundColor: p.line, width: '40%' }]} />
      </View>
      {/* As the app draws them: a light tab flush with the edge, holding its mark; in the corner, its mark itself. */}
      {button === 'tab' && (
        <View style={[styles.palTab, left ? styles.palTabLeft : styles.palTabRight, { backgroundColor: p.card }]}>
          <GymPalMark size={11} still />
        </View>
      )}
      {button === 'corner' && (
        <View style={[styles.palCorner, left ? { left: 7 } : { right: 7 }]}>
          <GymPalMark size={20} still />
        </View>
      )}
      {button === 'hidden' && <View style={[styles.palStrip, left ? { left: 0 } : { right: 0 }, { backgroundColor: color.brand }]} />}
    </View>
  );
}

/** A tiny map in a style's own colours: land, a lake, a park, a main road and a side street. */
function MiniMap({ palette }: { palette: MapPalette }) {
  return (
    <View style={[styles.miniMap, { backgroundColor: palette.land }]}>
      <View style={[styles.miniWater, { backgroundColor: palette.water }]} />
      <View style={[styles.miniPark, { backgroundColor: palette.park }]} />
      <View style={[styles.miniMinor, { backgroundColor: palette.minor }]} />
      <View style={[styles.miniMajor, { backgroundColor: palette.major }]} />
    </View>
  );
}

/**
 * Your own accent, while its slider's being dragged: the tile in the grid and the slider's card show it as the finger
 * moves, and only they draw again (a drag drew all of Appearance each step, as the glass slider's did). The app
 * takes it once the slider's let go; null when nothing's being dragged.
 */
let draggedHue: number | null = null;
const hueListeners = new Set<() => void>();
function setDraggedHue(next: number | null) {
  draggedHue = next;
  for (const listener of hueListeners) listener();
}
function useShownHue(committed: number): number {
  const dragged = useSyncExternalStore(
    (onChange) => {
      hueListeners.add(onChange);
      return () => hueListeners.delete(onChange);
    },
    () => draggedHue,
    () => draggedHue,
  );
  return dragged ?? committed;
}

/** The slider for your own accent, with the dot showing it. */
function HueChooser({ committed }: { committed: number }) {
  const hue = useShownHue(committed);
  // Let go: the app takes it, and the preview hands back to what's chosen once it is (not a frame before, showing
  // the old colour for a moment).
  const keepHue = (next: number) => {
    setDraggedHue(next);
    if (next !== committed) setThemeChoice({ customHue: next });
    else setDraggedHue(null);
  };
  useEffect(() => {
    if (draggedHue === committed) setDraggedHue(null);
  }, [committed]);
  useEffect(() => () => setDraggedHue(null), []);
  // The rainbow under the slider never changes: worked out once, not for every step of a drag.
  const track = useMemo(
    () => (
      <View style={styles.hueTrack} aria-hidden>
        {Array.from({ length: 24 }, (_, index) => (
          <View key={index} style={[styles.hueStop, { backgroundColor: customAccent(index * 15).light.brandFill }]} />
        ))}
      </View>
    ),
    [],
  );
  return (
    <View style={[styles.glassCard, styles.hueCard]}>
      <View style={styles.glassHead}>
        <View style={[styles.hueDot, { backgroundColor: customAccent(hue)[color.label === '#FFFFFF' ? 'dark' : 'light'].brand }]} />
        <Txt variant="subhead" color={color.labelSecondary} style={styles.flex}>
          Slide to pick your colour
        </Txt>
      </View>
      {track}
      {/* In a row, as the glass slider is: its flex: 1 would leave it no height in a column. */}
      <View style={styles.sliderRow}>
        <PercentSlider
          value={Math.round((hue / 359) * 100)}
          step={1}
          onChange={(percent) => setDraggedHue(Math.round((percent / 100) * 359))}
          onCommit={(percent) => keepHue(Math.round((percent / 100) * 359))}
          label="Your own accent colour"
          valueText={`Hue ${hue} degrees`}
        />
      </View>
      <Txt variant="footnote" color={color.labelSecondary}>
        GymGO shades it so text in it, and on its buttons, stays easy to read in light and dark.
      </Txt>
    </View>
  );
}

function CustomTile({ committed, on, locked, onPress }: { committed: number; on: boolean; locked: boolean; onPress: () => void }) {
  const hue = useShownHue(committed);
  const scheme = color.label === '#FFFFFF' ? 'dark' : 'light';
  const mine = customAccent(hue);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      aria-checked={on}
      accessibilityLabel={`Your own colour${locked ? ', part of GymGO Pro' : ''}`}
      style={({ pressed }) => [styles.tile, pressed && { opacity: 0.7 }]}
    >
      <View style={[styles.ring, on && { borderColor: mine[scheme].brand }]}>
        <View style={[styles.swatch, { backgroundColor: mine[scheme].brandFill }]}>
          {on ? <Icon name="check" size={18} color={color.onBrand} /> : locked ? <Icon name="crown" size={14} color={color.onBrandSoft} /> : <Icon name="plus" size={16} color={color.onBrand} />}
        </View>
      </View>
      <SteadyTxt on={on} variant="footnote" color={on ? color.label : color.labelSecondary} numberOfLines={2} hyphens>
        Your own
      </SteadyTxt>
    </Pressable>
  );
}

/** A step of the Liquid Glass slider, for a finger that wants one exact step. */
function StepButton({ icon, label, onPress }: { icon: 'minus' | 'plus'; label: string; onPress?: () => void }) {
  return (
    <Pressable
      onPress={() => {
        if (!onPress) return;
        haptic.select();
        onPress();
      }}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-disabled={!onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.step, !onPress && { opacity: 0.35 }, pressed && { opacity: 0.6 }]}
    >
      <Icon name={icon} size={16} color={color.brandOnTint} />
    </Pressable>
  );
}

/** Map colours for the preview: land, a park, water and roads, in light and dark. */
const MAP = {
  light: { land: '#ECE7DE', park: '#C5E3B4', water: '#A9D0F0', road: '#FFFFFF', minor: '#F8F5EF' },
  dark: { land: '#26282B', park: '#1E3526', water: '#1A2B3D', road: '#46484D', minor: '#323438' },
} as const;

/**
 * Liquid Glass's card: the preview, the level and the slider. The preview follows the finger and the app redraws
 * once it's let go; the level being dragged lives here, so a drag draws this card again, not all of Appearance
 * (a long page: dragging the slider stalled on a phone).
 */
function GlassChooser({ committed, solidLook, lookName }: { committed: number; solidLook: boolean; lookName: string }) {
  const [glass, setGlass] = useState(committed);
  useEffect(() => setGlass(committed), [committed]);
  const keepGlass = (level: number) => {
    setGlass(level);
    if (level !== committed) setThemeChoice({ glass: level });
  };
  const glassWords = solidLook ? 'Solid' : `${glass}%, ${glassLevelName(glass)}${glass === GLASS_DEFAULT ? ', the default' : ''}`;
  return (
    <View style={styles.glassCard}>
      <GlassPreview level={solidLook ? 0 : glass} />
      <View style={styles.glassHead}>
        <Txt variant="title2" style={face('bold')}>
          {solidLook ? 'Solid' : `${glass}%`}
        </Txt>
        <Txt variant="subhead" color={color.labelSecondary} style={styles.flex} numberOfLines={1}>
          {solidLook ? `in ${lookName}` : `${glassLevelName(glass)}${glass === GLASS_DEFAULT ? ' · default' : ''}`}
        </Txt>
        {!solidLook && glass !== GLASS_DEFAULT && (
          <Pressable onPress={() => keepGlass(GLASS_DEFAULT)} accessibilityRole="button" accessibilityLabel={`Back to the default, ${GLASS_DEFAULT}%`} hitSlop={8}>
            <Txt variant="subhead" color={color.brand} style={face('semibold')}>
              Default
            </Txt>
          </Pressable>
        )}
      </View>
      <View style={styles.sliderRow}>
        <StepButton icon="minus" label="Less glass" onPress={!solidLook && glass > 0 ? () => keepGlass(Math.max(0, glass - GLASS_STEP)) : undefined} />
        <PercentSlider
          value={solidLook ? 0 : glass}
          step={GLASS_STEP}
          onChange={setGlass}
          onCommit={keepGlass}
          disabled={solidLook}
          label="Liquid Glass"
          valueText={glassWords}
        />
        <StepButton icon="plus" label="More glass" onPress={!solidLook && glass < 100 ? () => keepGlass(Math.min(100, glass + GLASS_STEP)) : undefined} />
      </View>
    </View>
  );
}

/**
 * A little map with GymGO's glass over it, at the level being chosen: the
 * search pill and the sheet, as on Explore, so you can see how much shows
 * through before you let go.
 */
function GlassPreview({ level }: { level: number }) {
  const map = MAP[currentTheme().scheme];
  return (
    <View style={[styles.previewMap, { backgroundColor: map.land }]} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[styles.park, { backgroundColor: map.park }]} />
      <View style={[styles.water, { backgroundColor: map.water }]} />
      <View style={[styles.road, styles.roadA, { backgroundColor: map.road }]} />
      <View style={[styles.road, styles.roadB, { backgroundColor: map.road }]} />
      <View style={[styles.minor, styles.minorA, { backgroundColor: map.minor }]} />
      <View style={[styles.minor, styles.minorB, { backgroundColor: map.minor }]} />
      {PINS.map((pin, index) => (
        <View key={index} style={[styles.pin, { left: pin.left, top: pin.top, backgroundColor: color[pin.tone] }]} />
      ))}
      <Glass kind="control" level={level} style={styles.previewPill}>
        <Icon name="search" size={13} color={color.labelSecondary} />
        <Txt variant="caption" color={color.labelSecondary}>
          Search
        </Txt>
      </Glass>
      <Glass kind="sheet" level={level} style={styles.previewSheet}>
        <View style={styles.previewHandle} />
        <Txt variant="footnote" style={face('semibold')}>
          Gyms near you
        </Txt>
        <View style={[styles.previewLine, { width: '62%' }]} />
        <View style={[styles.previewLine, { width: '44%' }]} />
      </Glass>
    </View>
  );
}

/** Pins on the preview map, some under the glass. */
const PINS: Array<{ left: `${number}%`; top: number; tone: 'good' | 'maybe' | 'brandFill' }> = [
  { left: '12%', top: 18, tone: 'maybe' },
  { left: '30%', top: 22, tone: 'good' },
  { left: '74%', top: 36, tone: 'brandFill' },
  { left: '52%', top: 64, tone: 'maybe' },
  { left: '20%', top: 104, tone: 'good' },
  { left: '64%', top: 112, tone: 'maybe' },
  { left: '84%', top: 128, tone: 'good' },
];

/** How wide the looks' grid is before five go across (each tile then about 100 points, as wide as a preview gets). */
const LOOKS_FIVE_ACROSS = 440;

/** A tiny screen drawn in a look: its page, a card, a title in its type and a button. */
function LookPreview({ look, accent, dark, on }: { look: LookId; accent: AccentId; dark: DarkStyle; on: boolean }) {
  const spec = LOOKS[look];
  const { scheme } = currentTheme();
  const palette = paletteFor(scheme, accent, look, undefined, dark);
  const shadows = spec.shadows?.(scheme, palette.brand);
  const corner = (value: number) => Math.min(value * 0.5, 12);
  const title = spec.fonts?.display ?? spec.fonts?.body?.bold;
  // A look with a page of its own shows it, and its card as it lies on it: glass, metal, clay.
  const backdrop = spec.backdrop?.(scheme, ACCENTS[accent][scheme].brand) ?? null;
  const face_ = spec.face?.(scheme, palette.brand);
  const cardShadow = shadows ? tiny(backdrop ? shadows.plate : shadows.card) : null;
  const words = (weight: 'bold' | 'semibold', fontSize: number) => [{ fontSize, lineHeight: Math.round(fontSize * 1.3) }, spec.fonts?.body ? { fontFamily: spec.fonts.body[weight], fontWeight: 'normal' as const } : face(weight)];
  // A sample only: the tile's own name says which look this is.
  return (
    <View aria-hidden style={[styles.lookFrame, on && { borderColor: color.brand }]}>
      <View style={[styles.lookPage, { backgroundColor: palette.groupedBackground }, backdrop && pageStyle(backdrop)]}>
        <Txt variant="caption" color={palette.label} style={title ? { fontFamily: title, fontWeight: 'normal', fontSize: Math.round(14 * (spec.fonts?.displayScale ?? 1)), lineHeight: 18 } : words('bold', 14)} numberOfLines={1}>
          Today
        </Txt>
        <View style={[styles.lookCard, { backgroundColor: palette.plate, borderRadius: corner(spec.radius.lg) }, cardShadow, face_ && backgroundImage(face_.image)]}>
          <View style={[styles.lookLine, { backgroundColor: palette.label, width: '62%', borderRadius: corner(spec.radius.sm) }]} />
          <View style={[styles.lookLine, { backgroundColor: palette.labelSecondary, opacity: 0.5, borderRadius: corner(spec.radius.sm) }]} />
        </View>
        <View style={[styles.lookButton, { backgroundColor: palette.brandFill, borderRadius: spec.capsules ?? !spec.solid ? 10 : corner(spec.radius.lg) }]}>
          <BrandFill paint={ACCENT_PAINTS[accent] ?? null} />
          {spec.fillFace && <View style={[StyleSheet.absoluteFill, { borderRadius: 10 }, tiny(spec.fillFace(scheme))]} />}
          <Txt variant="caption" color={palette.onBrand} style={words('semibold', 9)}>
            Start
          </Txt>
        </View>
      </View>
    </View>
  );
}

/** A look's shadow for a sample a third of the size: its lengths cut down to match, so an outline stays one and a puff doesn't swallow the card. */
function tiny(style: ViewStyle): ViewStyle {
  if (typeof style.boxShadow !== 'string') return style;
  return { ...style, boxShadow: style.boxShadow.replace(/(-?[\d.]+)px/g, (_, length: string) => `${Math.abs(Number(length)) <= 1 ? length : Math.round(Number(length) * 4) / 10}px`) };
}

function MiniScreen({ tone }: { tone: keyof typeof PREVIEW }) {
  const p = PREVIEW[tone];
  return (
    <View style={[styles.mini, { backgroundColor: p.page }]}>
      <View style={[styles.miniBar, { backgroundColor: color.brandFill }]} />
      <View style={[styles.miniCard, { backgroundColor: p.card }]}>
        <View style={[styles.miniLine, { backgroundColor: p.text, width: '70%' }]} />
        <View style={[styles.miniLine, { backgroundColor: p.line, width: '50%' }]} />
      </View>
      <View style={[styles.miniCard, { backgroundColor: p.card }]}>
        <View style={[styles.miniLine, { backgroundColor: p.text, width: '60%' }]} />
        <View style={[styles.miniLine, { backgroundColor: p.line, width: '40%' }]} />
      </View>
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    page: { flex: 1, backgroundColor: color.groupedBackground },
    content: { padding: space[4], paddingBottom: space[8], width: '100%', maxWidth: 560, alignSelf: 'center' },
    // As every settings list's headings (components/ios.tsx's Group).
    section: { marginLeft: space[4], marginBottom: space[2] },
    // The tile plates: their contents one gap (12) in, so the tiles' corners follow the plate's (concentric).
    modes: { flexDirection: 'row', gap: space[3], padding: space[3], borderRadius: radius.lg, backgroundColor: color.plate, ...shadow.plate },
    mode: { flex: 1, alignItems: 'center', gap: space[2] },
    preview: { width: '100%', aspectRatio: 0.62, borderRadius: concentric(radius.lg, space[3]), borderCurve: 'continuous', borderWidth: 2, borderColor: 'transparent', overflow: 'hidden' },
    previewOn: { borderColor: color.brand },
    previewWide: { aspectRatio: 1.3 },
    sectionGap: { marginTop: space[6] },
    darkStyle: { flex: 1, alignItems: 'center', gap: space[2] },
    // Grows, so both radio circles sit level whichever line wraps.
    darkText: { flexGrow: 1, alignItems: 'center', gap: 2 },
    centred: { textAlign: 'center' },
    split: { flex: 1, flexDirection: 'row' },
    mini: { flex: 1, padding: 6, gap: 5 },
    miniBar: { height: 8, borderRadius: 4, width: '55%' },
    miniCard: { borderRadius: 5, padding: 5, gap: 4 },
    miniLine: { height: 4, borderRadius: 2 },
    note: { marginHorizontal: space[4], marginTop: space[2] },
    // The layout tiles' tiny screens.
    layoutScreen: { flex: 1, flexDirection: 'row', padding: 6, gap: 6 },
    layoutSide: { width: '40%', borderRadius: 6, padding: 4, gap: 3 },
    layoutRow: { flexDirection: 'row', alignItems: 'center', gap: 3, padding: 3, borderRadius: 4 },
    layoutDot: { width: 5, height: 5, borderRadius: 2.5 },
    layoutLine: { width: '60%', opacity: 0.7 },
    layoutBody: { flex: 1, gap: 5 },
    layoutTabs: { position: 'absolute', bottom: 7, left: '24%', right: '24%', height: 13, borderRadius: 6.5, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', ...shadow.plate },
    layoutOptions: { marginTop: space[3] },
    autoLayout: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', marginHorizontal: space[4] },
    // Text sizes, as "Aa" at each size.
    sizes: { flexDirection: 'row', gap: space[2] },
    sizeTile: { flex: 1, alignItems: 'center', gap: space[1] },
    sizeFace: { alignSelf: 'stretch', height: 56, alignItems: 'center', justifyContent: 'center', borderRadius: concentric(radius.lg, space[3]), borderCurve: 'continuous', backgroundColor: color.fill, borderWidth: 2, borderColor: 'transparent' },
    // The clock's faces: a time as the app writes it.
    clockFace: { alignSelf: 'stretch', paddingVertical: space[3], alignItems: 'center', gap: 2, borderRadius: concentric(radius.lg, space[3]), borderCurve: 'continuous', backgroundColor: color.fill, borderWidth: 2, borderColor: 'transparent' },
    // GymPal's button: where he waits on the tiny screens.
    palTab: { position: 'absolute', bottom: 10, width: 17, height: 30, alignItems: 'center', justifyContent: 'center', ...shadow.plate },
    palTabLeft: { left: 0, borderTopRightRadius: 9, borderBottomRightRadius: 9 },
    palTabRight: { right: 0, borderTopLeftRadius: 9, borderBottomLeftRadius: 9 },
    palCorner: { position: 'absolute', bottom: 7, ...shadow.plate },
    palStrip: { position: 'absolute', bottom: 8, width: 3, height: 26, borderRadius: 1.5, opacity: 0.4 },
    previewSide: { aspectRatio: 1.9 },
    sideRow: { marginTop: space[3] },
    sideTile: { flex: 1, alignItems: 'center', gap: space[2] },
    sideLabel: { flexDirection: 'row', alignItems: 'center', gap: space[1] },
    // The map style tiles' tiny maps.
    mapFrame: { width: '100%', maxWidth: 76, aspectRatio: 1, padding: 3, borderRadius: radius.md + 3, borderWidth: 2, borderColor: 'transparent' },
    mapFrameOn: { borderColor: color.brand },
    miniMap: { flex: 1, borderRadius: concentric(radius.md + 3, 5), overflow: 'hidden' },
    miniWater: { position: 'absolute', right: '-22%', top: '-18%', width: '62%', height: '58%', borderRadius: 40 },
    miniPark: { position: 'absolute', left: '-12%', bottom: '-10%', width: '56%', height: '44%', borderRadius: 24, transform: [{ rotate: '-10deg' }] },
    miniMinor: { position: 'absolute', left: '64%', top: '-20%', width: 3, height: '140%', transform: [{ rotate: '20deg' }] },
    miniMajor: { position: 'absolute', left: '-20%', right: '-20%', top: '50%', height: 5, borderRadius: 2, transform: [{ rotate: '-12deg' }] },
    accentHead: { flexDirection: 'row', alignItems: 'center', gap: space[2], marginLeft: space[4], marginTop: space[6], marginBottom: space[2] },
    proTag: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, paddingVertical: 1, borderRadius: radius.pill, backgroundColor: color.brandTint },
    grid: { flexDirection: 'row', flexWrap: 'wrap', paddingVertical: space[3], paddingHorizontal: space[2], borderRadius: radius.lg, backgroundColor: color.plate, ...shadow.plate },
    tile: { width: '20%', minWidth: 64, alignItems: 'center', gap: space[1], paddingVertical: space[2] },
    ring: { padding: 3, borderRadius: 30, borderWidth: 2, borderColor: 'transparent' },
    swatch: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    looks: { paddingVertical: space[3], paddingHorizontal: space[2], borderRadius: radius.lg, backgroundColor: color.plate, ...shadow.plate },
    lookMode: { marginBottom: space[3] },
    lookGroup: { gap: space[1] },
    lookGroupNext: { marginTop: space[2], paddingTop: space[3], borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.separator },
    lookGroupName: { marginLeft: space[2], ...face('medium') },
    lookRow: { flexDirection: 'row', flexWrap: 'wrap' },
    // Over the page's foot while a look is being tried, clear of GymPal's button.
    tryBar: { position: 'absolute', left: space[4], right: space[4], bottom: space[4] + GYMPAL_REACH, maxWidth: 520, marginHorizontal: 'auto' },
    tryGlass: { gap: space[3], padding: space[4], borderRadius: radius.xl, borderCurve: 'continuous' },
    tryButtons: { flexDirection: 'row', gap: space[2] },
    lookTile: { width: '33.33%', alignItems: 'center', gap: space[1], paddingVertical: space[2], paddingHorizontal: space[1] },
    lookTileFive: { width: '25%' },
    lookFrame: { width: '100%', maxWidth: 108, aspectRatio: 0.88, padding: 3, borderRadius: 16, borderWidth: 2, borderColor: 'transparent' },
    lookPage: { flex: 1, borderRadius: concentric(16, 5), overflow: 'hidden', padding: 9, gap: 7, justifyContent: 'space-between' },
    lookCard: { padding: 8, gap: 5 },
    lookLine: { height: 4, width: '86%' },
    lookButton: { height: 20, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    lookName: { flexDirection: 'row', alignItems: 'center', gap: 3 },
    celebrations: { flexDirection: 'row', flexWrap: 'wrap', paddingVertical: space[3], paddingHorizontal: space[2], borderRadius: radius.lg, backgroundColor: color.plate, ...shadow.plate },
    celebration: { width: '25%', minWidth: 72, alignItems: 'center', gap: space[1], paddingVertical: space[2] },
    soundPack: { flex: 1, alignItems: 'center', gap: space[1], paddingVertical: space[2], paddingHorizontal: space[2] },
    sampleTile: { width: 56, height: 56, borderRadius: radius.md, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: color.fill, borderWidth: 2, borderColor: 'transparent' },
    sampleOn: { borderColor: color.brand, backgroundColor: color.brandTint },
    playRow: { marginTop: space[3] },
    flex: { flex: 1 },
    textSample: { gap: 2, padding: space[3], borderRadius: concentric(radius.lg, space[3]), borderCurve: 'continuous', backgroundColor: color.fill },
    toggleRow: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[1] },
    toggleRule: { height: StyleSheet.hairlineWidth, backgroundColor: color.separator, marginVertical: space[3], marginLeft: space[1] },
    cornerPreview: { width: '100%', aspectRatio: 1.25, padding: 10, justifyContent: 'flex-end', backgroundColor: color.fill, borderWidth: 2, borderColor: 'transparent' },
    cornerOn: { borderColor: color.brand },
    cornerButton: { height: 18, backgroundColor: color.brandFill },
    hueCard: { marginTop: space[3] },
    hueDot: { width: 18, height: 18, borderRadius: 9 },
    hueTrack: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden' },
    hueStop: { flex: 1 },
    glassCard: { gap: space[3], padding: space[3], borderRadius: radius.lg, backgroundColor: color.plate, ...shadow.plate },
    glassHead: { flexDirection: 'row', alignItems: 'baseline', gap: space[2], paddingHorizontal: space[1] },
    sliderRow: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
    step: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: color.fill },
    previewMap: { height: 168, borderRadius: radius.md, borderCurve: 'continuous', overflow: 'hidden' },
    park: { position: 'absolute', left: '-6%', top: 54, width: '46%', height: 70, borderRadius: 30, transform: [{ rotate: '-8deg' }] },
    water: { position: 'absolute', right: '-10%', top: -20, width: '42%', height: 90, borderRadius: 46 },
    road: { position: 'absolute', height: 9, borderRadius: 2 },
    roadA: { left: '-10%', right: '-10%', top: 80, transform: [{ rotate: '-11deg' }] },
    roadB: { left: '44%', width: 9, height: 240, top: -30, transform: [{ rotate: '18deg' }] },
    minor: { position: 'absolute', height: 5, borderRadius: 2 },
    minorA: { left: '-10%', right: '-10%', top: 134, transform: [{ rotate: '6deg' }] },
    minorB: { left: '76%', width: 5, height: 240, top: -30, transform: [{ rotate: '-24deg' }] },
    pin: { position: 'absolute', width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: color.pinBorder },
    previewPill: { position: 'absolute', top: 10, left: 10, right: '34%', height: 32, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12 },
    previewSheet: { position: 'absolute', left: 8, right: 8, bottom: -14, height: 86, borderRadius: radius.sheet, padding: 12, paddingTop: 8, gap: 6 },
    previewHandle: { alignSelf: 'center', width: 30, height: 4, borderRadius: 2, backgroundColor: color.handle, marginBottom: 2 },
    previewLine: { height: 6, borderRadius: 3, backgroundColor: color.fillStrong },
  }),
);
