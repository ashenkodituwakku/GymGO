/**
 * The promise made in the welcome (components/WelcomeSetup.tsx): so many days
 * a week, and the day you made it, struck into your first medal. Kept on this
 * device, and shown in Your medals (app/medals.tsx) to the account that made
 * it. It changes nothing else: the week you're counted against is
 * `prefs.weeklyGoal`, set by the same answer and yours to change.
 */

import { deviceStore } from './deviceStore';

export interface Promised {
  days: number;
  at: string;
  accountId: string | null;
}

/** What was kept, if it still reads as a promise. */
export function readPromise(stored: unknown): Promised | null {
  const kept = stored as Partial<Promised> | null;
  if (!kept || typeof kept !== 'object') return null;
  const { days, at, accountId } = kept;
  if (typeof days !== 'number' || !Number.isInteger(days) || days < 1 || days > 7) return null;
  if (typeof at !== 'string' || Number.isNaN(Date.parse(at))) return null;
  return { days, at, accountId: typeof accountId === 'string' ? accountId : null };
}

export const promiseStore = deviceStore<Promised | null>('gymgo.promise.v1', readPromise, null);
