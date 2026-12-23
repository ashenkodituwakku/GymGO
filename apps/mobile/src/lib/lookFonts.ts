/**
 * The typefaces some looks draw in, loaded only when that look is chosen
 * (all SIL Open Font Licence): Press Start 2P and Pixelify Sans for 8-bit,
 * Roboto for Material, Nunito for Soft, Fraunces for Paper's titles,
 * JetBrains Mono for Terminal, Bangers for Comic's titles, Marcellus for
 * Onyx's, Space Grotesk for Blueprint, Fredoka for Clay's titles, Doto for
 * Dots' and Orbitron for Retro's. Bundled with the app, so nothing is fetched.
 */

import * as Font from 'expo-font';
import type { LookId } from './looks';

const FACES: Partial<Record<LookId, Record<string, number>>> = {
  pixel: {
    PressStart2P_400Regular: require('@expo-google-fonts/press-start-2p/400Regular').PressStart2P_400Regular,
    PixelifySans_400Regular: require('@expo-google-fonts/pixelify-sans/400Regular').PixelifySans_400Regular,
    PixelifySans_500Medium: require('@expo-google-fonts/pixelify-sans/500Medium').PixelifySans_500Medium,
    PixelifySans_600SemiBold: require('@expo-google-fonts/pixelify-sans/600SemiBold').PixelifySans_600SemiBold,
    PixelifySans_700Bold: require('@expo-google-fonts/pixelify-sans/700Bold').PixelifySans_700Bold,
  },
  material: {
    Roboto_400Regular: require('@expo-google-fonts/roboto/400Regular').Roboto_400Regular,
    Roboto_500Medium: require('@expo-google-fonts/roboto/500Medium').Roboto_500Medium,
    Roboto_700Bold: require('@expo-google-fonts/roboto/700Bold').Roboto_700Bold,
  },
  soft: {
    Nunito_400Regular: require('@expo-google-fonts/nunito/400Regular').Nunito_400Regular,
    Nunito_500Medium: require('@expo-google-fonts/nunito/500Medium').Nunito_500Medium,
    Nunito_600SemiBold: require('@expo-google-fonts/nunito/600SemiBold').Nunito_600SemiBold,
    Nunito_700Bold: require('@expo-google-fonts/nunito/700Bold').Nunito_700Bold,
  },
  paper: {
    Fraunces_700Bold: require('@expo-google-fonts/fraunces/700Bold').Fraunces_700Bold,
  },
  terminal: {
    JetBrainsMono_400Regular: require('@expo-google-fonts/jetbrains-mono/400Regular').JetBrainsMono_400Regular,
    JetBrainsMono_500Medium: require('@expo-google-fonts/jetbrains-mono/500Medium').JetBrainsMono_500Medium,
    JetBrainsMono_600SemiBold: require('@expo-google-fonts/jetbrains-mono/600SemiBold').JetBrainsMono_600SemiBold,
    JetBrainsMono_700Bold: require('@expo-google-fonts/jetbrains-mono/700Bold').JetBrainsMono_700Bold,
  },
  onyx: {
    Marcellus_400Regular: require('@expo-google-fonts/marcellus/400Regular').Marcellus_400Regular,
  },
  blueprint: {
    SpaceGrotesk_400Regular: require('@expo-google-fonts/space-grotesk/400Regular').SpaceGrotesk_400Regular,
    SpaceGrotesk_500Medium: require('@expo-google-fonts/space-grotesk/500Medium').SpaceGrotesk_500Medium,
    SpaceGrotesk_600SemiBold: require('@expo-google-fonts/space-grotesk/600SemiBold').SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold: require('@expo-google-fonts/space-grotesk/700Bold').SpaceGrotesk_700Bold,
  },
  clay: {
    Nunito_400Regular: require('@expo-google-fonts/nunito/400Regular').Nunito_400Regular,
    Nunito_500Medium: require('@expo-google-fonts/nunito/500Medium').Nunito_500Medium,
    Nunito_600SemiBold: require('@expo-google-fonts/nunito/600SemiBold').Nunito_600SemiBold,
    Nunito_700Bold: require('@expo-google-fonts/nunito/700Bold').Nunito_700Bold,
    Fredoka_600SemiBold: require('@expo-google-fonts/fredoka/600SemiBold').Fredoka_600SemiBold,
  },
  dots: {
    Doto_900Black: require('@expo-google-fonts/doto/900Black').Doto_900Black,
  },
  retro: {
    Orbitron_800ExtraBold: require('@expo-google-fonts/orbitron/800ExtraBold').Orbitron_800ExtraBold,
  },
  comic: {
    Bangers_400Regular: require('@expo-google-fonts/bangers/400Regular').Bangers_400Regular,
  },
};

/** Load a look's faces (once). Resolves either way: a face that fails falls back to the system's. */
export async function loadLookFonts(look: LookId): Promise<void> {
  const faces = FACES[look];
  if (!faces || Object.keys(faces).every((name) => Font.isLoaded(name))) return;
  try {
    await Font.loadAsync(faces);
  } catch {
    // Drawn in the standard face instead.
  }
}

/** Every look's faces, for the Appearance screen's previews. */
export async function loadAllLookFonts(): Promise<void> {
  await Promise.all((Object.keys(FACES) as LookId[]).map(loadLookFonts));
}
