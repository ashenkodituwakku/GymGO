/**
 * A soft light inside a card filled with the accent (Home's Build a workout):
 * two pools of the accent's own lighter and deeper shades, which in a browser
 * drift slowly for half a minute and then rest (finish.web.ts). Never enough
 * to lift the card behind its white words: the light one sits away from them,
 * at the far side. None in the solid looks, or with a paint of its own.
 */

import { StyleSheet, View } from 'react-native';
import { lit } from './finish';
import { alpha, mix } from '@/lib/looks';
import { NO_TOUCH, backgroundImage, color, currentPaint, solidSurfaces } from '@/lib/theme';

export function CardLight({ round }: { round: number }) {
  if (solidSurfaces() || currentPaint()) return null;
  const light = mix(color.brandFill, '#FFFFFF', 0.34);
  const deep = mix(color.brandFill, '#0A0030', 0.5);
  return (
    <View style={[NO_TOUCH, StyleSheet.absoluteFill, styles.clip, { borderRadius: round }]} aria-hidden>
      <View
        {...lit()}
        style={[
          styles.pools,
          backgroundImage(`radial-gradient(circle at 78% 24%, ${alpha(light, 0.62)} 0%, ${alpha(light, 0)} 30%), radial-gradient(circle at 14% 88%, ${alpha(deep, 0.55)} 0%, ${alpha(deep, 0)} 42%)`),
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  pools: { position: 'absolute', top: '-30%', right: '-20%', bottom: '-30%', left: '-20%' },
});
