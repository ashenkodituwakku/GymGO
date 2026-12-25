/**
 * The camera that counts your reps (RepCamera.web.tsx). In a browser for now:
 * the phone apps would need a camera of their own, and this says so to the
 * screens that offer it.
 */

import type { HandFrame } from '@/lib/barPath';
import type { Rep } from '@/lib/repCounter';

export interface RepCameraProps {
  exerciseId: string;
  name: string;
  /** Draw the line the weight takes as you go (Pro, on a lift that has one: lib/barPath.ts). */
  trail?: boolean;
  /** The reps it saw, in order: none if you stopped before the first. And where your hands were in each picture, on a lift they carry the weight of. */
  onDone: (reps: Rep[], hands: HandFrame[]) => void;
  onClose: () => void;
}

export const COUNTS_REPS = false;

export function RepCamera(_: RepCameraProps) {
  return null;
}
