/**
 * The paint a special accent puts on filled buttons, selected chips and the
 * tab bar: Rainbow's gradient, or Camo's pattern. Laid behind a control's
 * content, clipped to its corners (the control needs `overflow: 'hidden'`,
 * or pass `round`). With an ordinary accent the control's own brand colour
 * shows, with a little depth over it: it deepens towards its foot, under a
 * fine line of light along the top. (The solid looks keep it flat.)
 *
 * Both are decoration on controls, never a stand-in for a photo or a gym.
 */

import { useId, useState } from 'react';
import { Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg';
import { type AccentPaint, backgroundImage, currentLook, currentPaint, currentTheme, glassLevel, NO_TOUCH, solidSurfaces } from '@/lib/theme';
import { oklchStops } from '@/lib/looks';

/** Woodland blobs on a 90-point tile that repeats without seams showing much. */
const BLOBS: Array<[number, string]> = [
  [1, 'M5 10 Q20 0 35 8 Q45 18 30 26 Q15 32 8 22 Z'],
  [2, 'M50 5 Q70 2 80 15 Q72 28 58 22 Q46 16 50 5 Z'],
  [3, 'M20 40 Q38 34 46 48 Q40 62 24 58 Q10 52 20 40 Z'],
  [1, 'M60 40 Q80 36 88 52 Q84 68 66 64 Q52 56 60 40 Z'],
  [2, 'M8 68 Q22 62 30 74 Q26 88 12 86 Q2 78 8 68 Z'],
  [3, 'M44 72 Q60 66 70 78 Q66 90 50 88 Q38 82 44 72 Z'],
  [2, 'M34 24 Q44 22 48 30 Q44 38 36 34 Q30 30 34 24 Z'],
];

/**
 * The gradient, blended through OKLCH (lib/looks.ts oklchStops): an sRGB
 * blend between far-apart colours (green to blue, red to orange) went grey
 * and muddy in the middle. Worked out once per set of colours.
 */
const gradients = new Map<string, string>();
function rainbow(stops: readonly string[]): string {
  const key = stops.join(',');
  let gradient = gradients.get(key);
  if (!gradient) {
    gradient = `linear-gradient(100deg, ${oklchStops(stops).join(', ')})`;
    gradients.set(key, gradient);
  }
  return gradient;
}

export function BrandFill({
  opacity = 1,
  paint: given,
  round,
}: {
  opacity?: number;
  /** Another accent's paint (the Appearance swatches); the current one's by default. */
  paint?: AccentPaint | null;
  /** Clip to these corners, for a control that can't clip its own (it would clip its shadow). */
  round?: number;
}) {
  const id = `camo${useId().replace(/[^a-z0-9]/gi, '')}`;
  const paint = given === undefined ? currentPaint() : given;
  // On Liquid Glass a filled button is tinted glass: light across its top and a bright rim (the Appearance swatches stay flat).
  const glassy = given === undefined && currentLook().glassCards === true && glassLevel() > 0;
  const layer = [NO_TOUCH, StyleSheet.absoluteFill, { opacity }, round !== undefined ? { borderRadius: round, overflow: 'hidden' as const } : styles.follow];
  // Or what the look makes a filled button of (Clay's puff, Titanium's sheen).
  const made = given === undefined ? currentLook().fillFace?.(currentTheme().scheme) : undefined;
  const shine = glassy ? <Shine /> : made ? <View style={[StyleSheet.absoluteFill, round !== undefined ? { borderRadius: round } : styles.follow, made]} /> : null;
  if (!paint) return shine ? <View style={layer}>{shine}</View> : given === undefined && !solidSurfaces() ? <View style={[layer, styles.depth, round !== undefined && { borderRadius: round }]} /> : null;
  if (paint.kind === 'gradient') {
    return (
      <View style={layer}>
        <View style={[StyleSheet.absoluteFill, backgroundImage(rainbow(paint.stops))]} />
        {/* A little shade over the brightest bands (the yellow), so white text still reads. */}
        <View style={[StyleSheet.absoluteFill, styles.shade]} />
        {shine}
      </View>
    );
  }
  const [base, ...rest] = paint.colors;
  return (
    <View style={layer}>
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id={id} patternUnits="userSpaceOnUse" width={90} height={90}>
            <Rect width={90} height={90} fill={base} />
            {BLOBS.map(([shade, d], index) => (
              <Path key={index} d={d} fill={rest[(shade - 1) % rest.length]} />
            ))}
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
      {shine}
    </View>
  );
}

/**
 * Liquid Glass's light across the top of a filled control: mostly along the
 * top edge, down to 6% by a fifth of the way (where a button's words start)
 * and gone by two fifths. More than about 10% of white behind white text
 * takes it under 4.5 to 1 on the default accent (it had 13% there).
 *
 * Worked out in points from the control's own height, and never past 7 and
 * 16 points: as a plain share of the height it reached 86 points down a tall
 * card (Friends' code, the 1-rep max) and lay over its first line (3.5 to 1),
 * while fixed points alone covered most of a 16-point badge (Profile's PRO,
 * 4.2 to 1). A CSS min() would say it in one line, but a phone's gradients
 * don't read min(). Until the height is known, only the rim shows.
 */
function Shine() {
  const [height, setHeight] = useState(0);
  const soft = Math.min(height * 0.18, 7);
  const gone = Math.min(height * 0.4, 16);
  return (
    <View
      onLayout={(event) => setHeight(Math.round(event.nativeEvent.layout.height))}
      style={[
        StyleSheet.absoluteFill,
        styles.rim,
        height > 0 && backgroundImage(`linear-gradient(180deg, rgba(255, 255, 255, 0.3) 0px, rgba(255, 255, 255, 0.06) ${soft.toFixed(1)}px, rgba(255, 255, 255, 0) ${gone.toFixed(1)}px)`),
      ]}
    />
  );
}

const styles = StyleSheet.create({
  // Only ever darker, but for the line of light, so white words on it read as well as before.
  depth: {
    ...backgroundImage('linear-gradient(180deg, rgba(20, 0, 90, 0) 0%, rgba(20, 0, 90, 0.05) 50%, rgba(20, 0, 90, 0.2) 100%)'),
    boxShadow: 'inset 0px 1px 0px rgba(255, 255, 255, 0.24), inset 0px 0px 0px 1px rgba(255, 255, 255, 0.05)',
  },
  // Follows the button's own corners (a browser only: a phone's button clips it to them).
  follow: (Platform.OS === 'web' ? { borderRadius: 'inherit' } : {}) as ViewStyle,
  shade: { backgroundColor: 'rgba(0, 0, 0, 0.2)' },
  rim: { boxShadow: 'inset 0px 1px 0.5px rgba(255, 255, 255, 0.6), inset 0px -1px 0.5px rgba(255, 255, 255, 0.18)' },
});
