import { afterEach, describe, expect, it, vi } from 'vitest';

// The font files are for the app's bundler, not for Node.
vi.mock('./fonts', () => ({ BUNDLED_FACES: {} }));
import { StyleSheet } from 'react-native';
import { ACCENTS, ACCENT_IDS, FREE_ACCENT, FREE_LOOK, GLASS_DEFAULT, ambientGlow, sheenLift, shadow, LOOKS, LOOK_IDS, PLATE_INKS, applyTheme, applyTweaks, color, cornersFor, customAccent, dimApplies, face, hslHex, DEFAULT_TWEAKS, glassAlpha, glassLevelName, glowPeak, glowPools, heroGlowStops, paletteFor, plateAlpha, radius, readablePlateAlpha, shadowUnder, sheetCard, stackedGlass, solidSurfaces, subscribeGlass, subscribeTheme, themed, type, glassLevel, setSolidAsked, solidIsAsked, currentTheme } from './theme';
import { mix, over, STANDARD_RADIUS } from './looks';
import { holdSkyAt } from './sky';

const channel = (value: number) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((at) => channel(parseInt(hex.slice(at, at + 2), 16) / 255));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light! + 0.05) / (dark! + 0.05);
};

afterEach(() => {
  applyTheme('light', FREE_ACCENT, FREE_LOOK, GLASS_DEFAULT, 'black');
});

/** Black, and Dim where it applies (dark in a look with no surfaces of its own). */
const darkStyles = (look: (typeof LOOK_IDS)[number], scheme: 'light' | 'dark') => (dimApplies(scheme, look, 'dim') ? (['black', 'dim'] as const) : (['black'] as const));

describe('the colours', () => {
  it('keep text readable (WCAG AA) in every look, mode and accent', () => {
    const failures: string[] = [];
    for (const look of LOOK_IDS) {
    for (const scheme of ['light', 'dark'] as const) {
      for (const accent of ACCENT_IDS) {
        for (const dark of darkStyles(look, scheme)) {
          applyTheme(scheme, accent, look, undefined, dark);
          const name = `${look} ${scheme}${dark === 'dim' ? ' dim' : ''} ${accent}`;
          for (const background of ['card', 'groupedBackground'] as const) {
            for (const text of ['label', 'labelSecondary', 'brand', 'goodInk', 'maybeInk', 'noInk', 'dangerInk'] as const) {
              const ratio = contrast(color[text], color[background]);
              if (ratio < 4.5) failures.push(`${name}: ${text} on ${background} is ${ratio.toFixed(2)}`);
            }
          }
          const onFill = contrast(color.onBrand, color.brandFill);
          if (onFill < 4.5) failures.push(`${name}: white on the brand fill is ${onFill.toFixed(2)}`);
          const onSegment = contrast(color.label, color.segmentRaised);
          if (onSegment < 4.5) failures.push(`${name}: text on a chosen segment is ${onSegment.toFixed(2)}`);
          // A quiet button: the accent's words on its own tint, on the page and on a card.
          // And secondary words on the grey fill (a tile), the same two ways.
          for (const ground of ['card', 'groupedBackground'] as const) {
            const onTint = contrast(color.brandOnTint, over(color[ground], color.brandTint));
            if (onTint < 4.5) failures.push(`${name}: a quiet button's words on ${ground} are ${onTint.toFixed(2)}`);
            const onFill = contrast(color.labelSecondaryOnFill, over(color[ground], color.fill));
            if (onFill < 4.5) failures.push(`${name}: secondary words on a fill tile on ${ground} are ${onFill.toFixed(2)}`);
            const greyOnTint = contrast(color.labelSecondaryOnTint, over(color[ground], color.brandTint));
            if (greyOnTint < 4.5) failures.push(`${name}: secondary words on the accent's tint on ${ground} are ${greyOnTint.toFixed(2)}`);
          }
        }
      }
    }
    }
    expect(failures).toEqual([]);
  });

  it('keep text readable on see-through cards, over the brightest of the glow', () => {
    const failures: string[] = [];
    for (const look of LOOK_IDS.filter((id) => !LOOKS[id].solid)) {
      for (const scheme of ['light', 'dark'] as const) {
        for (const accent of ACCENT_IDS) {
          for (const level of [25, GLASS_DEFAULT, 75, 100]) {
            for (const dark of darkStyles(look, scheme)) {
              applyTheme(scheme, accent, look, level, dark);
              const see = Number(/rgba\(\d+, \d+, \d+, ([\d.]+)\)/.exec(color.plate)?.[1] ?? 1);
              // Standard's cards are over the glow of the accent; Frost's and Liquid's over every colour of their own page,
              // and Liquid's under the light of its sheen too.
              const unders = LOOKS[look].backdrop?.(scheme, ACCENTS[accent][scheme].brand).tones ?? [mix(color.groupedBackground, color.brand, glowPeak(level, scheme))];
              const lift = LOOKS[look].glassCards ? sheenLift(scheme, level) : 0;
              for (const under of unders) {
                const behind = mix(mix(under, color.card, see), '#FFFFFF', lift);
                for (const [ink, least] of PLATE_INKS) {
                  const ratio = contrast(color[ink], behind);
                  if (ratio < least) failures.push(`${look} ${scheme}${dark === 'dim' ? ' dim' : ''} ${accent} ${level}%: ${ink} on a card over ${under} is ${ratio.toFixed(2)}`);
                }
              }
            }
          }
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it('draw Dim in the Standard look’s dark only: not in light, and not over a look’s own surfaces', () => {
    const black = paletteFor('dark', FREE_ACCENT, FREE_LOOK, GLASS_DEFAULT, 'black');
    const dim = paletteFor('dark', FREE_ACCENT, FREE_LOOK, GLASS_DEFAULT, 'dim');
    expect(black.groupedBackground).toBe('#000000');
    expect(dim.groupedBackground).not.toBe(black.groupedBackground);
    expect(dim.card).not.toBe(black.card);
    expect(paletteFor('light', FREE_ACCENT, FREE_LOOK, GLASS_DEFAULT, 'dim')).toEqual(paletteFor('light', FREE_ACCENT, FREE_LOOK, GLASS_DEFAULT, 'black'));
    expect(paletteFor('dark', FREE_ACCENT, 'pixel', GLASS_DEFAULT, 'dim')).toEqual(paletteFor('dark', FREE_ACCENT, 'pixel', GLASS_DEFAULT, 'black'));
  });

  it('counts both glows behind a card: the page’s and the brighter one behind a title', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const page = Math.max(...glowPools(100, scheme).map((pool) => pool.opacity));
      expect(glowPeak(100, scheme)).toBeGreaterThan(page);
      expect(glowPeak(100, scheme)).toBeGreaterThan(heroGlowStops(100, scheme).main);
      expect(glowPeak(0, scheme)).toBe(0);
    }
    // The faintest grey is held to 3:1, the rest to AA.
    expect(PLATE_INKS.find(([ink]) => ink === 'labelTertiary')?.[1]).toBe(3);
    // Still glass: as clear as asked wherever the text allows.
    applyTheme('light', FREE_ACCENT, FREE_LOOK, GLASS_DEFAULT);
    expect(color.plate).toBe(`rgba(255, 255, 255, ${plateAlpha(GLASS_DEFAULT, 'light')})`);
    applyTheme('light', FREE_ACCENT, FREE_LOOK, 100);
    expect(color.plate).not.toBe(color.card);
  });

  it('change corners and type in place with the look, and back', () => {
    const styles = themed(() => StyleSheet.create({ card: { borderRadius: radius.lg } }));
    applyTheme('light', FREE_ACCENT, 'pixel');
    expect(StyleSheet.flatten(styles.card)?.borderRadius).toBe(0);
    expect(type.largeTitle.fontFamily).toBe('PressStart2P_400Regular');
    expect(type.body.fontFamily).toBe('PixelifySans_400Regular');
    applyTheme('light', FREE_ACCENT, 'material');
    expect(StyleSheet.flatten(styles.card)?.borderRadius).toBe(16);
    expect(type.headline.fontFamily).toBe('Roboto_500Medium');
    applyTheme('light', FREE_ACCENT, FREE_LOOK);
    expect(StyleSheet.flatten(styles.card)?.borderRadius).toBe(STANDARD_RADIUS.lg);
    expect(type.largeTitle.fontFamily).not.toBe('PressStart2P_400Regular');
  });

  it('change in place, and style sheets follow on their next read', () => {
    const styles = themed(() => StyleSheet.create({ page: { backgroundColor: color.card } }));
    expect(StyleSheet.flatten(styles.page)?.backgroundColor).toBe('#FFFFFF');
    expect(applyTheme('dark', 'ocean')).toBe(true);
    expect(StyleSheet.flatten(styles.page)?.backgroundColor).toBe('#1C1C1E');
    expect(color.brand).toBe('#409CFF');
    expect(applyTheme('dark', 'ocean')).toBe(false);
    expect(Object.keys(styles)).toEqual(['page']);
  });
});

describe('Liquid Glass', () => {
  it('is clear at 50%, as Apple glass is, solid at 0% and clearer up to 100%', () => {
    expect(glassAlpha('thin', 50, 'light', 'ios')).toBe(0.2);
    expect(glassAlpha('thick', 50, 'dark', 'ios')).toBe(0.68);
    expect(glassAlpha('bar', 50, 'light', 'web')).toBe(0.8);
    // A sheet, with words on it, stays more solid than a button; a bar, with rows scrolling under it, more again.
    expect(glassAlpha('thick', 50, 'light', 'web')).toBeGreaterThan(glassAlpha('thin', 50, 'light', 'web'));
    expect(glassAlpha('bar', 50, 'light', 'web')).toBeGreaterThan(glassAlpha('thick', 50, 'light', 'web'));
    for (const layer of ['thin', 'thick', 'bar'] as const) {
      expect(glassAlpha(layer, 0, 'light', 'ios')).toBe(1);
      let last = 1;
      for (let level = 5; level <= 100; level += 5) {
        const alpha = glassAlpha(layer, level, 'light', 'ios');
        expect(alpha).toBeLessThan(last);
        last = alpha;
      }
    }
  });

  it('never goes as clear on Android, which draws no blur behind it', () => {
    for (const layer of ['thin', 'thick', 'bar'] as const) {
      expect(glassAlpha(layer, 100, 'light', 'android')).toBeGreaterThan(glassAlpha(layer, 100, 'light', 'ios'));
      expect(glassAlpha(layer, 50, 'light', 'android')).toBeGreaterThan(glassAlpha(layer, 50, 'light', 'ios'));
    }
    // There a button is only a little clearer than before the glass went clear (it carries an icon, not words).
    expect(glassAlpha('thin', 50, 'light', 'android')).toBe(0.72);
  });

  it('changes the glass colours in place, and turns glass off at 0%', () => {
    expect(color.glassWashThin).toBe('rgba(255, 255, 255, 0.2)');
    expect(applyTheme('light', FREE_ACCENT, FREE_LOOK, 100)).toBe(true);
    expect(color.glassWashThin).not.toBe('rgba(255, 255, 255, 0.2)');
    expect(solidSurfaces()).toBe(false);
    applyTheme('light', FREE_ACCENT, FREE_LOOK, 0);
    expect(color.glassWashThin).toBe('rgba(255, 255, 255, 1)');
    expect(solidSurfaces()).toBe(true);
    // A solid look is solid whatever the level.
    applyTheme('light', FREE_ACCENT, 'pixel', 80);
    expect(solidSurfaces()).toBe(true);
  });

  it('redraws glass and cards in place when only the level changes, not screens from scratch', () => {
    const screens = vi.fn();
    const glass = vi.fn();
    const stopScreens = subscribeTheme(screens);
    const stopGlass = subscribeGlass(glass);
    const styles = themed(() => StyleSheet.create({ wash: { backgroundColor: color.glassWashThick }, card: { backgroundColor: color.plate } }));
    const before = StyleSheet.flatten(styles.wash)?.backgroundColor;
    const card = StyleSheet.flatten(styles.card)?.backgroundColor;
    applyTheme('light', FREE_ACCENT, FREE_LOOK, 90);
    // Starting each screen again would drop focus, scroll and what's picked:
    // they draw again in place instead (useGlassRedraw), with the new styles.
    expect(screens).not.toHaveBeenCalled();
    expect(glass).toHaveBeenCalledTimes(1);
    expect(StyleSheet.flatten(styles.wash)?.backgroundColor).not.toBe(before);
    expect(StyleSheet.flatten(styles.card)?.backgroundColor).not.toBe(card);
    applyTheme('light', FREE_ACCENT, FREE_LOOK, 90);
    expect(glass).toHaveBeenCalledTimes(1);
    // A change of colours does start them again.
    applyTheme('dark', FREE_ACCENT, FREE_LOOK, 90);
    expect(screens).toHaveBeenCalledTimes(1);
    stopScreens();
    stopGlass();
  });

  it('lets the glow through cards on the page with the level, and keeps them solid at 0% or in a solid look', () => {
    expect(paletteFor('light', FREE_ACCENT, FREE_LOOK, 0).plate).toBe(paletteFor('light', FREE_ACCENT, FREE_LOOK, 0).card);
    expect(plateAlpha(0, 'light')).toBe(1);
    expect(plateAlpha(GLASS_DEFAULT, 'light')).toBe(0.74);
    expect(plateAlpha(100, 'light')).toBe(0.58);
    expect(plateAlpha(100, 'dark')).toBe(0.62);
    expect(paletteFor('light', FREE_ACCENT, FREE_LOOK, 100).plate).not.toBe(paletteFor('light', FREE_ACCENT, FREE_LOOK, 100).card);
    for (const look of LOOK_IDS.filter((id) => LOOKS[id].solid)) {
      const palette = paletteFor('dark', FREE_ACCENT, look, 100);
      expect(palette.plate).toBe(palette.card);
    }
  });

  it('draws Frost as glass on a blue-and-white page: see-through cards with the level, solid at 0%, its page behind every one', () => {
    const at = (level: number, scheme: 'light' | 'dark') => Number(/rgba\(\d+, \d+, \d+, ([\d.]+)\)/.exec(paletteFor(scheme, FREE_ACCENT, 'frost', level).plate)?.[1] ?? 1);
    for (const scheme of ['light', 'dark'] as const) {
      expect(at(0, scheme)).toBe(1);
      expect(at(GLASS_DEFAULT, scheme)).toBeLessThan(0.75);
      expect(at(100, scheme)).toBeLessThan(at(GLASS_DEFAULT, scheme));
      expect(LOOKS.frost.solid).toBe(false);
      const page = LOOKS.frost.backdrop!(scheme, '#5856D6');
      expect(page.image).toMatch(/^radial-gradient/);
      expect(page.tones.length).toBeGreaterThan(3);
    }
    // Its glass floats in the page's blue, not Standard's grey, in dark.
    expect(paletteFor('dark', FREE_ACCENT, 'frost').glassWashThin).toMatch(/^rgba\(30, 43, 76, /);
    expect(paletteFor('dark', FREE_ACCENT, FREE_LOOK).glassWashThin).toMatch(/^rgba\(36, 36, 40, /);
    // The page behind each page is Frost's own, even at 0%, and Standard's glow is not drawn over it.
    applyTheme('light', FREE_ACCENT, 'frost', 0);
    expect(JSON.stringify(ambientGlow())).toContain('linear-gradient');
    applyTheme('light', FREE_ACCENT, FREE_LOOK, 0);
    expect(ambientGlow()).toBeNull();
  });

  it('draws Liquid as clear glass over pools of your accent: sheen and blur on cards, a glass edge on small things', () => {
    const at = (level: number, scheme: 'light' | 'dark') => Number(/rgba\(\d+, \d+, \d+, ([\d.]+)\)/.exec(paletteFor(scheme, FREE_ACCENT, 'liquid', level).plate)?.[1] ?? 1);
    // Clearer than Frost's at the default, and clearer still at 100%.
    expect(at(GLASS_DEFAULT, 'light')).toBeLessThan(0.6);
    expect(at(100, 'light')).toBeLessThan(at(GLASS_DEFAULT, 'light'));
    expect(at(0, 'dark')).toBe(1);
    // The pools follow the accent: Ocean's page isn't Rose's.
    expect(LOOKS.liquid.backdrop!('light', ACCENTS.ocean.light.brand).image).not.toBe(LOOKS.liquid.backdrop!('light', ACCENTS.rose.light.brand).image);
    applyTheme('light', FREE_ACCENT, 'liquid', GLASS_DEFAULT);
    expect(JSON.stringify(shadow.plate)).toContain('linear-gradient(160deg');
    expect(JSON.stringify(shadow.rim)).toContain('inset');
    // At 0% its cards are solid plates with no sheen; in a solid look small things have no glass edge.
    applyTheme('light', FREE_ACCENT, 'liquid', 0);
    expect(JSON.stringify(shadow.plate)).not.toContain('linear-gradient');
    expect(shadow.rim).toEqual({});
    applyTheme('light', FREE_ACCENT, 'paper', GLASS_DEFAULT);
    expect(shadow.rim).toEqual({});
    applyTheme('light', FREE_ACCENT, FREE_LOOK, GLASS_DEFAULT);
    expect(JSON.stringify(shadow.rim)).toContain('inset');
  });

  it('names each level', () => {
    expect([0, 20, 50, 70, 100].map(glassLevelName)).toEqual(['Solid', 'Frosted', 'Balanced', 'Clear', 'Clearest']);
  });
});

describe('looks with a page of their own', () => {
  it('keep every word readable at every hour of Daylight’s sky, on the page and on its cards', () => {
    const failures: string[] = [];
    for (const scheme of ['light', 'dark'] as const) {
      for (let hour = 0; hour < 24; hour += 0.5) {
        holdSkyAt(hour);
        const palette = paletteFor(scheme, FREE_ACCENT, 'sky', 100);
        const see = Number(/, ([\d.]+)\)$/.exec(palette.plate)?.[1] ?? 1);
        for (const tone of LOOKS.sky.backdrop!(scheme, palette.brand).tones) {
          for (const text of ['label', 'labelSecondary', 'brand', 'goodInk', 'maybeInk', 'dangerInk'] as const) {
            const onPage = contrast(palette[text], tone);
            const onCard = contrast(palette[text], mix(tone, palette.card, see));
            if (Math.min(onPage, onCard) < 4.5) failures.push(`${scheme} ${hour}: ${text} ${onPage.toFixed(2)} ${onCard.toFixed(2)}`);
          }
        }
      }
    }
    holdSkyAt(null);
    expect(failures).toEqual([]);
  });

  it('come in light and dark, every one: a pale page in light, a deep one in dark', () => {
    for (const look of LOOK_IDS) {
      const [light, dark] = [paletteFor('light', FREE_ACCENT, look), paletteFor('dark', FREE_ACCENT, look)];
      expect(luminance(light.card), look).toBeGreaterThan(0.45);
      expect(luminance(dark.card), look).toBeLessThan(0.12);
      expect(luminance(light.label), look).toBeLessThan(luminance(dark.label));
    }
  });

  it('are each in the picker once, and none is missing', () => {
    expect([...LOOK_IDS].sort()).toEqual(Object.keys(LOOKS).sort());
    expect(new Set(LOOK_IDS).size).toBe(LOOK_IDS.length);
  });

  it('have capsule buttons where things are glass, and the look’s own corners on plates', () => {
    applyTheme('light', FREE_ACCENT, FREE_LOOK);
    expect(radius.button).toBe(radius.pill);
    applyTheme('light', FREE_ACCENT, 'blueprint');
    expect(radius.button).toBe(radius.lg);
    applyTheme('light', FREE_ACCENT, 'pixel');
    expect([radius.button, radius.segment]).toEqual([0, 0]);
    applyTheme('light', FREE_ACCENT, FREE_LOOK);
  });
});

describe('your adjustments', () => {
  afterEach(() => {
    applyTweaks(DEFAULT_TWEAKS);
  });

  it('works out a see-through colour over a solid ground', () => {
    // 12% of the accent over white, and over the page's grey.
    expect(over('#FFFFFF', 'rgba(88, 86, 214, 0.12)')).toBe('#EBEBFA');
    expect(over('#F2F2F7', 'rgba(88, 86, 214, 0.12)')).toBe('#E0DFF3');
    // A solid colour is itself; a ground that can't be read comes back as it was.
    expect(over('#FFFFFF', '#101010')).toBe('#101010');
    expect(over('rgba(255, 255, 255, 0.5)', 'rgba(0, 0, 0, 0.1)')).toBe('rgba(255, 255, 255, 0.5)');
  });

  it('makes your own accent readable at every hue, in light and dark', () => {
    expect(hslHex(0, 100, 50)).toBe('#FF0000');
    expect(hslHex(120, 100, 25)).toBe('#008000');
    for (let hue = 0; hue < 360; hue += 15) {
      const accent = customAccent(hue);
      // Text in the accent on the page, and white text on its buttons.
      expect(contrast(accent.light.brand, '#FFFFFF'), `light text, hue ${hue}`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(accent.light.brandFill, '#FFFFFF'), `button, hue ${hue}`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(accent.dark.brand, '#1C1C1E'), `dark text, hue ${hue}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('rounds or sharpens corners, but never a pill, the sheet or a square look', () => {
    const round = cornersFor(STANDARD_RADIUS, 'round');
    const sharp = cornersFor(STANDARD_RADIUS, 'sharp');
    expect(round.lg).toBeGreaterThan(STANDARD_RADIUS.lg);
    expect(sharp.lg).toBeLessThan(STANDARD_RADIUS.lg);
    expect(cornersFor(STANDARD_RADIUS, 'standard')).toEqual(STANDARD_RADIUS);
    expect([round.pill, round.sheet, sharp.pill, sharp.sheet]).toEqual([STANDARD_RADIUS.pill, STANDARD_RADIUS.sheet, STANDARD_RADIUS.pill, STANDARD_RADIUS.sheet]);
    const square = { ...STANDARD_RADIUS, sm: 0, md: 0, lg: 0, xl: 0 };
    expect(cornersFor(square, 'round')).toEqual(square);
  });

  it('scales the text, makes it bolder, and draws everything again', () => {
    let told = 0;
    const stop = subscribeTheme(() => (told += 1));
    const body = type.body.fontSize;
    expect(applyTweaks({ textSize: 'larger' })).toBe(true);
    expect(type.body.fontSize).toBeGreaterThan(body);
    expect(applyTweaks({ textSize: 'larger' })).toBe(false);
    const regular = face('regular').fontWeight;
    applyTweaks({ bold: true });
    expect(face('regular').fontWeight).not.toBe(regular);
    applyTweaks({ corners: 'sharp' });
    expect(radius.lg).toBeLessThan(STANDARD_RADIUS.lg);
    expect(told).toBe(3);
    stop();
  });

  it('changes your hue in place, without drawing every screen from scratch', () => {
    let screens = 0;
    let inPlace = 0;
    const stopScreens = subscribeTheme(() => (screens += 1));
    const stopInPlace = subscribeGlass(() => (inPlace += 1));
    applyTweaks({ customHue: 40 });
    expect([screens, inPlace]).toEqual([0, 1]);
    stopScreens();
    stopInPlace();
  });

  it('draws your own accent from your hue', () => {
    applyTheme('light', 'custom', FREE_LOOK);
    applyTweaks({ customHue: 0 });
    expect(color.brand).toBe(customAccent(0).light.brand);
    applyTweaks({ customHue: 200 });
    expect(color.brand).toBe(customAccent(200).light.brand);
    applyTheme('light', FREE_ACCENT, FREE_LOOK);
  });
});

describe('words on Standard\'s glow', () => {
  // The strongest single glow on Standard's page: the title's, or a pool's.
  const strongest = (scheme: 'light' | 'dark') =>
    Math.max(...glowPools(GLASS_DEFAULT, scheme).map((pool) => pool.opacity), heroGlowStops(GLASS_DEFAULT, scheme).main);

  it('keeps grey words on the page readable over the glow, and leaves the accent alone', () => {
    for (const scheme of ['light', 'dark'] as const) {
      for (const accent of ACCENT_IDS) {
        const palette = paletteFor(scheme, accent, 'standard', GLASS_DEFAULT);
        const glow = mix(palette.groupedBackground, palette.brand, strongest(scheme));
        expect(contrast(palette.labelSecondary, glow), `${scheme} ${accent}`).toBeGreaterThanOrEqual(4.5);
        // The faint grey is as it is with no glass, and so is the accent in
        // light; in dark the accent reads on a glass card in a sheet.
        const solid = paletteFor(scheme, accent, 'standard', 0);
        expect(palette.labelTertiary).toBe(solid.labelTertiary);
        if (scheme === 'light') expect(palette.brand).toBe(solid.brand);
        else expect(contrast(palette.brand, sheetCard(palette)), `${accent} on a sheet's card`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('keeps the accent on its tint, and grey on a tile, readable on a glass card over the glow', () => {
    for (const scheme of ['light', 'dark'] as const) {
      for (const accent of ACCENT_IDS) {
        const palette = paletteFor(scheme, accent, 'standard', GLASS_DEFAULT);
        const see = readablePlateAlpha(palette, GLASS_DEFAULT, scheme);
        const card = mix(mix(palette.groupedBackground, palette.brand, strongest(scheme)), palette.card, see);
        expect(contrast(palette.brandOnTint, over(card, palette.brandTint)), `${scheme} ${accent} tint`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(palette.labelSecondaryOnFill, over(card, palette.fill)), `${scheme} ${accent} fill`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(palette.labelSecondaryOnTint, over(card, palette.brandTint)), `${scheme} ${accent} grey on tint`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

describe('words on a tint over glass', () => {
  it('keeps the accent readable on its tint in the sidebar and bars, under their sheen', () => {
    for (const look of ['standard', 'frost', 'liquid'] as const) {
      for (const scheme of ['light', 'dark'] as const) {
        for (const accent of ACCENT_IDS) {
          const palette = paletteFor(scheme, accent, look, GLASS_DEFAULT);
          for (const wash of [palette.glassWashThin, palette.glassWashThick, palette.glassWashBar]) {
            const bar = mix(over(palette.groupedBackground, wash), '#FFFFFF', sheenLift(scheme, GLASS_DEFAULT));
            expect(contrast(palette.brandOnTint, over(bar, palette.brandTint)), `${look} ${scheme} ${accent}`).toBeGreaterThanOrEqual(4.5);
          }
          // In a sheet: on its glass card, on glass on glass, and on a grey slot (a raised card).
          for (const ground of [sheetCard(palette), stackedGlass(palette), palette.cardRaised]) {
            for (const wash of [palette.brandTint, palette.fill]) {
              expect(contrast(palette.brandOnTint, over(ground, wash)), `${look} ${scheme} ${accent} in a sheet`).toBeGreaterThanOrEqual(4.5);
            }
          }
        }
      }
    }
  });
});

describe('shadowUnder', () => {
  it('keeps only the shadow cast, not a look\'s face', () => {
    applyTheme('light', FREE_ACCENT, 'liquid', GLASS_DEFAULT, 'black');
    const under = shadowUnder(shadow.plate);
    expect(Object.keys(under)).toEqual(['boxShadow']);
    expect(String(under.boxShadow)).not.toContain('inset');
    expect(String(under.boxShadow)).toContain('rgba(0, 0, 0, 0.08)');
    expect(shadowUnder({ boxShadow: 'inset 0px 1px 0px rgba(255, 255, 255, 0.9)' })).toEqual({});
    expect(shadowUnder({})).toEqual({});
  });
});

describe('the device asking for solid surfaces', () => {
  it('draws the glass solid while Reduce Transparency or Increase Contrast is on, keeping your level for after', () => {
    applyTheme('light', FREE_ACCENT, FREE_LOOK, 80, 'black');
    expect(glassLevel()).toBe(80);
    expect(solidSurfaces()).toBe(false);
    setSolidAsked(true);
    expect(glassLevel()).toBe(0);
    expect(solidSurfaces()).toBe(true);
    expect(solidIsAsked()).toBe(true);
    // Your choice is kept, for Appearance and for when the setting goes off.
    expect(currentTheme().glass).toBe(80);
    setSolidAsked(false);
    expect(glassLevel()).toBe(80);
    expect(solidSurfaces()).toBe(false);
    applyTheme('light', FREE_ACCENT, FREE_LOOK, GLASS_DEFAULT, 'black');
  });
});
