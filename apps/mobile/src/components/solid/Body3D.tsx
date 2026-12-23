/**
 * The body on the muscle map (app/muscles.tsx), each muscle lit as much as
 * it's told; tap one to pick it. In a browser it's GymGO's athlete in 3D
 * (Body3D.web.tsx); the phone apps show it flat, front and back, as they
 * have no WebGL without another native module.
 */

import type { Ref } from 'react';
import type { Levels } from '@/lib/muscleMap';
import type { Muscle } from '@/lib/workout';
import { BodyFlat } from './BodyFlat';
import type { SkylineHandle } from './Skyline3D';

export interface BodyProps {
  levels: Levels;
  /** A colour of its own for a muscle; the accent for the rest. */
  shades?: ReadonlyMap<Muscle, string>;
  chosen: Muscle | null;
  onChoose: (muscle: Muscle | null) => void;
  /** Written beside the muscle picked. */
  tag: string | null;
  height: number;
  /** Arms up, as at the end of a workout. */
  proud?: boolean;
  /** Turning by itself, a full turn in this many seconds. */
  turning?: number | null;
  /** What it shows, for a screen reader. */
  label: string;
  ref?: Ref<SkylineHandle>;
}

export const TURNS = false;

export function Body3D({ levels, shades, chosen, onChoose, height }: BodyProps) {
  return <BodyFlat levels={levels} shades={shades} chosen={chosen} onChoose={onChoose} height={height} />;
}
