/**
 * An exercise done by GymGO's athlete, on its page (app/progress/[exercise].tsx).
 * In a browser it's a solid figure you can turn round, its working muscles
 * lit (Athlete3D.web.tsx); the phone apps keep the drawn one, as they have
 * no WebGL without another native module.
 */

import type { Muscle } from '@/lib/workout';

export interface AthleteProps {
  exerciseId: string;
  name: string;
  primary: readonly Muscle[];
  secondary: readonly Muscle[];
  height: number;
  /** Written over it, its buttons on the other side. */
  label: string;
}

/** Whether there's a solid athlete here at all. */
export const STANDS = false;

export function Athlete3D(_: AthleteProps) {
  return null;
}
