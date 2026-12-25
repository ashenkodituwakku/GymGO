/**
 * A workout that has nowhere to be kept (the limited version, or before you
 * sign in), held while the app is open so its video can be made
 * (app/share-workout.tsx). Never written down: closing the app forgets it.
 */

import type { TrainingSession } from './training';

/** In place of a log's id, in the address. */
export const HELD = 'here';
let held: TrainingSession | null = null;

export const holdWorkout = (session: Omit<TrainingSession, 'id'>) => void (held = { ...session, id: HELD });
export const heldWorkout = (): TrainingSession | null => held;
