/**
 * In a browser the fonts are downloads: Inter in four weights where SF Pro
 * doesn't draw, and the icon font. The app asked for them only once its
 * first screen was being put together, over a second after its code had
 * arrived, and held that screen until Inter came. Asking as the code starts
 * to run has them downloading through that second instead, so the screen
 * isn't kept waiting and its icons are there with it.
 *
 * The same names as the later requests (app/_layout.tsx for Inter,
 * expo-symbols' SymbolView for the icons), which expo-font answers from the
 * one download. Nothing from the rest of the app is loaded here: index.ts
 * runs this before the website has picked its version (lib/limited.ts).
 */

import { loadAsync } from 'expo-font';
import icons from 'expo-symbols/androidWeights/regular';
import { BUNDLED_FACES } from './fonts';
import { NEEDS_BUNDLED_FACES } from './typeface';

export function startFonts(): void {
  // A failure here is left for the later request to meet and handle, as it always did.
  if (NEEDS_BUNDLED_FACES) void loadAsync(BUNDLED_FACES).catch(() => undefined);
  // The icons: only the hundred GymGO draws, cut from Material Symbols (scripts/icon-font.mjs), 16 KB where the whole
  // font was 426 KB sent, a fifth of a first visit. Under the whole font's name, so expo-symbols' SymbolView, asking
  // for that name, is answered from this download; if it fails, SymbolView loads the whole font itself.
  void loadAsync({ [icons.name]: require('../../assets/fonts/MaterialSymbolsGymGO.ttf') as number }).catch(() => undefined);
}
