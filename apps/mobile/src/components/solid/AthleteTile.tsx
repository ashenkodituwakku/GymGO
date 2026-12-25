/**
 * An exercise's tile where it matters most: the one you're on in a workout.
 * In a browser GymGO's athlete does it there in 3D, small
 * (AthleteTile.web.tsx); the phone apps draw it, as everywhere else.
 */

import { ExerciseTile } from '@/components/ExerciseGlyph';
import type { Muscle } from '@/lib/workout';

export interface AthleteTileProps {
  exerciseId: string;
  primary: readonly Muscle[];
  secondary: readonly Muscle[];
  size: number;
  /** How many reps it does, and a number that has it do them again when it changes (a set ticked). */
  reps: number;
  again: number;
}

export function AthleteTile({ exerciseId, size, reps, again }: AthleteTileProps) {
  return <ExerciseTile key={again} exerciseId={exerciseId} size={size} moving reps={reps} />;
}
