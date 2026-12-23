/**
 * The camera that counts your reps (RepCamera.web.tsx). In a browser for now:
 * the phone apps would need a camera of their own, and this says so to the
 * screens that offer it.
 */

import type { Rep } from '@/lib/repCounter';

export interface RepCameraProps {
  exerciseId: string;
  name: string;
  /** The reps it saw, in order: none if you stopped before the first. */
  onDone: (reps: Rep[]) => void;
  onClose: () => void;
}

export const COUNTS_REPS = false;

export function RepCamera(_: RepCameraProps) {
  return null;
}
