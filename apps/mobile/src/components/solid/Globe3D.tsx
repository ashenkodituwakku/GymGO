/**
 * The globe on Around the world (app/globe.tsx). In a browser it's 3D and
 * turns as you drag it (Globe3D.web.tsx); the phone apps draw it flat, over
 * the city picked, as they have no WebGL without another native module.
 */

import type { LatLng } from '@gymgo/domain';
import type { GlobeCity } from '@/lib/solid/globe';
import { GlobeFlat } from './GlobeFlat';

export interface GlobeProps {
  cities: GlobeCity[];
  picked: string | null;
  /** Where you're searching from: what it faces first, and where the way to a city starts. */
  home: LatLng;
  /** Now, to the minute: where it's day. */
  now: number;
  height: number;
  colours: { sea: string; land: string; city: string; visited: string; picked: string; halo: string };
  onPick: (id: string) => void;
  label: string;
}

export const TURNS = false;

export function Globe3D(props: GlobeProps) {
  return <GlobeFlat {...props} />;
}
