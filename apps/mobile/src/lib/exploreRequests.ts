/**
 * What the other tabs ask of Explore: open a gym's card, put the cursor in the search, find where you are, move the
 * map, say why, or change the search. Each carries a counter, so the same request twice still counts as two.
 *
 * Kept apart from the app's state (lib/app-state.tsx), which the tab on screen follows: there, asking drew the asking
 * tab again (all of Home, for one of its shortcuts) before Explore could show. Only Explore listens, from a part of
 * its own (ExploreRequests in app/(tabs)/explore.tsx), and acts on the newest request once it's the screen showing.
 */

import { useSyncExternalStore } from 'react';
import type { Filters } from './query';

export interface ExploreRequest {
  nonce: number;
  /** Open this gym's card on the map. */
  gymId?: string;
  /** Put the cursor in the search box. */
  focusSearch?: boolean;
  /** Find where the person is. */
  locate?: boolean;
  /** Move the map to the search's (new) centre. */
  recentre?: boolean;
  /** Something to say above the results, e.g. why the search moved. */
  notice?: string;
  /**
   * A change to the search, made by Explore as it opens (Home's shortcuts and places), so the tab that asked isn't
   * drawn again with a search it won't show.
   */
  filters?: (current: Filters) => Filters;
}

let latest: ExploreRequest | null = null;
const listeners = new Set<() => void>();

export function requestExplore(request: Omit<ExploreRequest, 'nonce'>): void {
  latest = { ...request, nonce: (latest?.nonce ?? 0) + 1 };
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const read = () => latest;

/** The newest request, null before any. */
export function useExploreRequest(): ExploreRequest | null {
  return useSyncExternalStore(subscribe, read, read);
}
