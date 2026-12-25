/**
 * The web's icon font: Material Symbols cut to the icons GymGO draws (scripts/icon-font.mjs), 16 KB where the
 * whole font was 426 KB sent. components/SymbolGlyph.web.tsx draws from it; lib/earlyFonts.web.ts asks for it as
 * the code starts, and expo-font answers both from the one download. A phone uses expo-symbols' SymbolView.
 */

import { loadAsync } from 'expo-font';

/** Its family name: GymGO's own, as nothing else loads it. */
export const ICON_FONT = 'GymGOIcons';

export function loadIconFont(): Promise<void> {
  return loadAsync({ [ICON_FONT]: require('../../assets/fonts/MaterialSymbolsGymGO.ttf') as number });
}
