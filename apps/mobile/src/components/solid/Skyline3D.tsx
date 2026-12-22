/**
 * The training skyline (app/skyline.tsx). In a browser it's 3D, turned by
 * dragging (Skyline3D.web.tsx); the phone apps draw the same city from one
 * corner, as they have no WebGL without another native module.
 */

import type { Ref } from 'react';
import type { Skyline, SkylineColours } from '@/lib/solid/skyline';
import { SkylineFlat } from './SkylineFlat';

export interface SkylineProps {
  city: Skyline;
  colours: SkylineColours;
  /** The names' colour on the ground. */
  ink: string;
  height: number;
  picked: string | null;
  pickedColour: string;
  /** What's over the picked day's tower: "8,420 kg". */
  tag: string | null;
  onPick: (key: string | null) => void;
  label: string;
  ref?: Ref<SkylineHandle>;
}

export interface SkylineHandle {
  /** Stand still as a picture while a share is made (a page's picture can't see into a 3D canvas), and back. */
  hold: (on: boolean) => Promise<void>;
}

/** Whether it can be turned here. */
export const TURNS = false;

export function Skyline3D({ city, colours, height, picked, pickedColour }: SkylineProps) {
  return <SkylineFlat city={city} colours={colours} picked={picked} pickedColour={pickedColour} height={height} />;
}
