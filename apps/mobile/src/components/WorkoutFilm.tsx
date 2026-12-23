/**
 * The workout's video, playing, with the button that makes it
 * (WorkoutFilm.web.tsx). Only in a browser so far: the app on a phone shares
 * the picture.
 */

import type { NewRecord, TrainingSession } from '@/lib/training';

export interface WorkoutFilmProps {
  session: TrainingSession;
  records: NewRecord[];
  /** It can't be made here after all: show the picture instead. */
  onCannot: () => void;
}

/** Whether this device can make one. */
export const filmsHere = async (): Promise<boolean> => false;

export function WorkoutFilm(_: WorkoutFilmProps) {
  return null;
}
