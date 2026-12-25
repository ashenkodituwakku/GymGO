/** Visits you've planned (lib/visits.ts), kept on this device. */

import { deviceStore } from './deviceStore';
import { MOST_VISITS, cleanVisits, withoutOld, type Visit } from './visits';

export const visitStore = deviceStore<Visit[]>('gymgo.visits.v1', cleanVisits, []);

export function addVisit(visit: Omit<Visit, 'id'>): Visit {
  const made: Visit = { ...visit, id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}` };
  visitStore.update((visits) => [made, ...withoutOld(visits)].slice(0, MOST_VISITS));
  return made;
}
export const changeVisit = (id: string, change: Partial<Omit<Visit, 'id'>>) => visitStore.update((visits) => visits.map((visit) => (visit.id === id ? { ...visit, ...change } : visit)));
export const removeVisit = (id: string) => visitStore.update((visits) => visits.filter((visit) => visit.id !== id));
