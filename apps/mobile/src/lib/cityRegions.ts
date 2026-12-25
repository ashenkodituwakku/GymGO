/** Cities by where they are, for Home's list and the globe: the US and Australia on their own, the rest by continent (their clock's). */

import type { City } from './places';

export const REGIONS: ReadonlyArray<{ label: string; country?: string; has: (city: City) => boolean }> = [
  { label: 'USA', country: 'US', has: (city) => city.country === 'US' },
  { label: 'Australia', country: 'AU', has: (city) => city.country === 'AU' },
  { label: 'Europe', has: (city) => city.timezone.startsWith('Europe/') },
  { label: 'The Americas', has: (city) => city.timezone.startsWith('America/') && city.country !== 'US' },
  { label: 'Asia and the Middle East', has: (city) => city.timezone.startsWith('Asia/') },
  { label: 'Africa', has: (city) => city.timezone.startsWith('Africa/') },
  { label: 'New Zealand and the Pacific', has: (city) => city.timezone.startsWith('Pacific/') },
];
