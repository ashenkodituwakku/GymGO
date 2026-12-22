/** The skyline in the look you have on: its towers in your accent, on ground like the page's cards. */

import { mix } from '../looks';
import { color, currentTheme } from '../theme';
import type { SkylineColours } from './skyline';

export function skylineColours(): SkylineColours & { picked: string } {
  const dark = currentTheme().scheme === 'dark';
  const ground = dark ? mix(color.plateSolid, '#FFFFFF', 0.08) : color.plateSolid;
  return {
    ground,
    tile: mix(ground, dark ? '#FFFFFF' : '#5A5A78', dark ? 0.07 : 0.14),
    low: mix(color.brand, ground, dark ? 0.5 : 0.6),
    high: color.brand,
    gold: dark ? '#F2C14E' : '#E8AE2C',
    picked: '#FF7A45',
  };
}
