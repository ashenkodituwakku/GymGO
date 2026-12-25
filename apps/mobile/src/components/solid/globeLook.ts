/** The globe's colours in the look you have on, and which way it faces for a country (app/globe.tsx and the welcome). */

import type { LatLng } from '@gymgo/domain';
import { countryByCode } from '@/lib/country';
import { mix } from '@/lib/looks';
import { activeCities } from '@/lib/places';
import { middleOf } from '@/lib/solid/setup';
import { color, currentTheme } from '@/lib/theme';

export function globeColours() {
  const dark = currentTheme().scheme === 'dark';
  return {
    sea: dark ? mix('#14162B', color.brand, 0.1) : mix('#EEF1FC', color.brand, 0.1),
    land: color.brand,
    city: dark ? '#FFD66B' : '#FF8A3D',
    visited: dark ? '#4ADE80' : '#1FA84F',
    picked: '#FF4F6D',
    halo: `${mix(color.brand, '#FFFFFF', dark ? 0.1 : 0)}${dark ? '55' : '2E'}`,
  };
}

/** The middle of a country's cities, its capital when none are built in, or the middle of the Atlantic for none. */
export function facing(code: string | null): LatLng {
  const country = countryByCode(code);
  const capital = country && country.lat !== null && country.lng !== null ? { lat: country.lat, lng: country.lng } : null;
  return middleOf(activeCities().filter((city) => city.country === code).map((city) => city.centre), capital) ?? { lat: 20, lng: -30 };
}
