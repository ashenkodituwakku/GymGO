/**
 * The welcome's stage (components/WelcomeSetup.tsx): one thing in the middle
 * of the page that each answer changes. In a browser it's 3D, one thing
 * spinning into the next (SetupStage.web.tsx); the phone apps draw each flat
 * (SetupFlat.tsx), as they have no WebGL without another native module.
 *
 * Every answer has its own buttons under it, so nothing here is the only way
 * to give one, and it's hidden from a screen reader.
 */

import type { Ref } from 'react';
import type { WeightUnit } from '@/lib/training';
import type { SetupScene } from '@/lib/solid/setup';
import { SetupFlat } from './SetupFlat';

export interface StageProps {
  scene: SetupScene;
  height: number;
  unit: WeightUnit;
  /** A day's tile tapped, on the week. */
  onDay?: (day: number) => void;
  ref?: Ref<StageHandle>;
}

export interface StageHandle {
  /** How far a press and hold has got, 0 to 1: the coin spins up with it. */
  charge: (share: number) => void;
}

export function SetupStage({ scene, height, unit }: StageProps) {
  return <SetupFlat scene={scene} height={height} unit={unit} />;
}
