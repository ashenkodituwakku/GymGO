/**
 * One icon, by its names on each platform (components/Icon.tsx's ICONS): expo-symbols' SymbolView, SF Symbols on
 * an iPhone and Material Symbols on Android. In a browser, SymbolGlyph.web.tsx draws it from GymGO's own cut of
 * the font instead.
 */

import { SymbolView, type SymbolViewProps } from 'expo-symbols';

export type GlyphName = SymbolViewProps['name'];
export type GlyphWeight = SymbolViewProps['weight'];

export function SymbolGlyph({ name, size, color, weight }: { name: GlyphName; size: number; color: string; weight?: GlyphWeight }) {
  return <SymbolView name={name} size={size} tintColor={color} weight={weight} resizeMode="scaleAspectFit" />;
}
