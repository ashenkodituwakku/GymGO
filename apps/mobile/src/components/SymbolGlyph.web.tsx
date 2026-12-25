/**
 * One icon in a browser: its Material Symbols character, from GymGO's own cut of the font (lib/iconFont.ts),
 * drawn as SymbolView draws it here (a square the icon's size, the character filling it), without expo-symbols'
 * table of every icon's character or the whole font. Blank until the font has come, as SymbolView was, rather
 * than a box where the icon goes.
 */

import { isLoaded } from 'expo-font';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { ICON_FONT, loadIconFont } from '@/lib/iconFont';

const LIST = require('../../assets/fonts/MaterialSymbolsGymGO.json') as { codepoints: Record<string, number> };

export type GlyphName = { ios?: string; android?: string; web: string } | string;
export type GlyphWeight = unknown;

export function SymbolGlyph({ name, size, color }: { name: GlyphName; size: number; color: string; weight?: GlyphWeight }) {
  const [ready, setReady] = useState(() => isLoaded(ICON_FONT));
  useEffect(() => {
    if (ready) return;
    let live = true;
    loadIconFont()
      .then(() => {
        if (live) setReady(true);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [ready]);
  const point = LIST.codepoints[typeof name === 'string' ? name : name.web];
  return (
    <View collapsable={false} style={{ width: size, height: size }}>
      {ready && point !== undefined ? (
        <Text aria-hidden style={{ fontFamily: ICON_FONT, color, fontSize: size, lineHeight: size }}>
          {String.fromCharCode(point)}
        </Text>
      ) : null}
    </View>
  );
}
