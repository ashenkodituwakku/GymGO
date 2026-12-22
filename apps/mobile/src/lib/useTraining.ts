/**
 * Your training log, read from your account once and kept for the session,
 * so the workout screen and Progress share one copy. It's there at once from
 * the copy on this device (lib/trainingCopy.ts) while the server is asked.
 */

import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { api, OfflineError } from './api';
import { keepCopy, readCopy } from './trainingCopy';
import type { TrainingSession } from './training';

type LogState =
  | { status: 'signed-out' }
  | { status: 'loading'; token: string }
  /** `message`: the server couldn't be asked, so this is the copy kept on this device. */
  | { status: 'ready'; token: string; sessions: TrainingSession[]; message?: string }
  | { status: 'error'; token: string; message: string };

let state: LogState = { status: 'signed-out' };
const listeners = new Set<() => void>();
const set = (next: LogState) => {
  state = next;
  for (const listener of listeners) listener();
};
const isFor = (token: string) => state.status !== 'signed-out' && state.token === token;

/** How many times it's been changed here, so an answer that was on its way meanwhile isn't taken over it. */
let changes = 0;
let keeping: ReturnType<typeof setTimeout> | undefined;
/** The copy on this device, brought up to date a moment later, once for several changes. */
function keepSoon(token: string) {
  clearTimeout(keeping);
  keeping = setTimeout(() => {
    if (state.status === 'ready' && state.token === token) void keepCopy(token, state.sessions);
  }, 600);
}

function change(to: (sessions: TrainingSession[]) => TrainingSession[]) {
  changes += 1;
  if (state.status !== 'ready') return;
  set({ ...state, sessions: to(state.sessions) });
  keepSoon(state.token);
}

export async function loadLog(token: string): Promise<void> {
  // Tried again: what's shown stays while it's asked for.
  if (!(state.status === 'ready' && state.token === token)) {
    set({ status: 'loading', token });
    const copy = readCopy(token).then((sessions) => {
      if (sessions && state.status === 'loading' && state.token === token) set({ status: 'ready', token, sessions });
    });
    // From this device first, so an answer that fails at once doesn't get in before it.
    await copy;
  }
  try {
    for (;;) {
      const before = changes;
      const { sessions } = await api.training(token);
      if (!isFor(token)) return;
      if (changes !== before) continue;
      // The same as what's here: nothing to draw again.
      if (state.status === 'ready' && JSON.stringify(state.sessions) === JSON.stringify(sessions)) {
        if (state.message) set({ status: 'ready', token, sessions: state.sessions });
      } else set({ status: 'ready', token, sessions });
      keepSoon(token);
      return;
    }
  } catch (error) {
    if (!isFor(token)) return;
    const message = error instanceof OfflineError ? 'Couldn’t connect to GymGO to load your workouts.' : 'Couldn’t load your workouts. Try again.';
    if (state.status === 'ready') set({ ...state, message: error instanceof OfflineError ? 'Couldn’t connect to GymGO. These are your workouts as they were last time.' : message });
    else set({ status: 'error', token, message });
  }
}

/** What's known now, for a test. */
export const logNow = (): LogState => state;

/** No log yet (or none: signed out, the limited version): the same empty list each time, so what's worked out from
 *  it (a screen's useMemo, a memoised list) isn't worked out again with every redraw. Frozen, as it's shared. */
const NO_SESSIONS = Object.freeze([]) as unknown as TrainingSession[];

export function useTrainingLog(token: string | null) {
  const snapshot = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
    () => state,
  );

  useEffect(() => {
    if (!token) {
      if (state.status !== 'signed-out') set({ status: 'signed-out' });
      return;
    }
    if (state.status === 'signed-out' || state.token !== token) void loadLog(token);
  }, [token]);

  const add = useCallback((session: TrainingSession) => {
    // Once, even if the server hands back one already here (a workout sent twice is logged once).
    change((sessions) => [session, ...sessions.filter((kept) => kept.id !== session.id)]);
  }, []);
  /** A session changed in place (its note), keeping its place in the log. */
  const update = useCallback((session: TrainingSession) => {
    change((sessions) => sessions.map((kept) => (kept.id === session.id ? session : kept)));
  }, []);
  const remove = useCallback((id: string) => {
    change((sessions) => sessions.filter((session) => session.id !== id));
  }, []);
  const reload = useCallback(() => {
    if (token) void loadLog(token);
  }, [token]);

  const current = snapshot.status !== 'signed-out' && snapshot.token === token ? snapshot : null;
  return {
    sessions: current?.status === 'ready' ? current.sessions : NO_SESSIONS,
    status: !token ? 'signed-out' : (current?.status ?? 'loading'),
    error: current?.status === 'error' || current?.status === 'ready' ? (current.message ?? null) : null,
    add,
    update,
    remove,
    reload,
  } as const;
}
