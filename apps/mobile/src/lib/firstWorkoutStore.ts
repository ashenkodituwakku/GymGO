/**
 * The welcome tour's first workout, waiting on Home after Start later
 * (lib/firstWorkout.ts): on this device only, until it's started or put away.
 */

import { deviceStore } from './deviceStore';
import { readKeptFirstWorkout, type KeptFirstWorkout } from './firstWorkout';

export const firstWorkoutStore = deviceStore<KeptFirstWorkout | null>('gymgo.first-workout.v1', readKeptFirstWorkout, null);
