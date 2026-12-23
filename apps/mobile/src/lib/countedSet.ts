/**
 * Where a counted set goes (app/rep-counter.tsx): the next set of that
 * exercise you haven't ticked in the workout you're doing.
 *
 * No React Native here, so it is unit-tested in Node.
 */

import type { ActiveSession } from './activeSession';

export interface SetPlace {
  item: number;
  set: number;
}

/** The first unticked set of it, or null when the workout has none (or there's no workout). */
export function nextSetOf(session: Pick<ActiveSession, 'items'> | null, exerciseId: string): SetPlace | null {
  for (const [item, { exerciseId: id, sets }] of (session?.items ?? []).entries()) {
    if (id !== exerciseId) continue;
    const set = sets.findIndex((each) => !each.done);
    if (set >= 0) return { item, set };
  }
  return null;
}

/** The workout with that many reps written into it. Ticking the set stays yours to do, once the weight's right. */
export function withReps<T extends Pick<ActiveSession, 'items'>>(session: T, { item, set }: SetPlace, reps: number): T {
  return {
    ...session,
    items: session.items.map((each, at) => (at === item ? { ...each, sets: each.sets.map((one, k) => (k === set ? { ...one, reps: String(reps) } : one)) } : each)),
  };
}
