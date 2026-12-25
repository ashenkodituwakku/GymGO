/**
 * Workouts finished with no way to reach GymGO's server (a basement gym with
 * no signal): kept on this device, shown in your log at once, and sent when
 * the server answers again (components/OutboxSender.tsx says when to try).
 *
 * A workout leaves here only once the server has it. Sending one twice is
 * safe: the server knows a workout by the moment it started. Until it's sent
 * it has an id of its own ("waiting-…"), and its note, sets, gym or deleting
 * it are changed here; lib/api.ts asks this first, so no screen has to know.
 *
 * It's for the account that finished it: another never sees or sends it.
 * Signing out deletes what's left, as the Privacy Policy says of workouts
 * kept on a device: app/account.tsx tries to send it first, then warns. A
 * sign-in that only ran out keeps it for when you're back.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMemo, useSyncExternalStore } from 'react';
import type { TrainingSession } from './training';
import { markOf } from './trainingCopy';

const KEY = 'gymgo.outbox.v1';
const PREFIX = 'waiting-';

export interface Waiting {
  /** The sign-in it was finished with, and the account's id once known: signing in again finds it by that. */
  of: string;
  user: string | null;
  session: TrainingSession;
  /** The server's words when it won't take it as it is. Not tried again by itself until it's changed. */
  problem?: string;
}

let list: readonly Waiting[] = [];
const listeners = new Set<() => void>();
/** Sent since GymGO opened: the id it had here, to the one it has now. */
const sent = new Map<string, string>();

function clean(raw: string | null): Waiting[] {
  try {
    const kept: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(kept)) return [];
    return kept.filter(
      (item): item is Waiting =>
        typeof item?.of === 'string' && typeof item.session?.id === 'string' && typeof item.session.startedAt === 'string' && Array.isArray(item.session.exercises),
    );
  } catch {
    return [];
  }
}

const take = (next: readonly Waiting[]) => {
  list = next;
  for (const listener of listeners) listener();
};

/** One change at a time, each made to what's stored now (another tab may have sent some). Rejects if it couldn't be stored. */
let turn: Promise<unknown> = Promise.resolve();
function mutate(change: (now: Waiting[]) => Waiting[]): Promise<void> {
  const next = turn.then(async () => {
    const now = change(clean(await AsyncStorage.getItem(KEY)));
    if (now.length) await AsyncStorage.setItem(KEY, JSON.stringify(now));
    else await AsyncStorage.removeItem(KEY);
    take(now);
  });
  turn = next.catch(() => undefined);
  return next;
}

let read: Promise<void> | null = null;
/** What was waiting when GymGO last closed. */
export const readOutbox = (): Promise<void> => (read ??= mutate((now) => now).catch(() => undefined));

const isMine = (item: Waiting, token: string, user: string | null) => item.of === markOf(token) || (user !== null && item.user === user);

/** Whether an id is a waiting workout's. */
export const isWaiting = (id: string): boolean => id.startsWith(PREFIX);
/** The id a workout goes by now: the server's, once it's been sent. */
export const idNow = (id: string): string => sent.get(id) ?? id;

/** Keeps a finished workout to send later. Resolves only once this device has stored it. */
export async function holdForLater(token: string, user: string | null, body: Omit<TrainingSession, 'id'>): Promise<TrainingSession> {
  const session: TrainingSession = { ...body, id: `${PREFIX}${Date.parse(body.startedAt)}` };
  await mutate((now) => [...now.filter((item) => item.session.id !== session.id), { of: markOf(token), user, session }]);
  return session;
}

/** Changes one still waiting (its note, sets or gym); one the server had refused is tried again. */
export async function changeWaiting(id: string, changes: Partial<TrainingSession>): Promise<TrainingSession> {
  let changed: TrainingSession | null = null;
  await mutate((now) =>
    now.map((item) => {
      if (item.session.id !== id) return item;
      const { problem: _problem, ...rest } = item;
      changed = { ...item.session, ...changes, id };
      return { ...rest, session: changed };
    }),
  );
  if (!changed) throw new Error('That workout isn’t here any more.');
  return changed;
}

export const dropWaiting = (id: string): Promise<void> => mutate((now) => now.filter((item) => item.session.id !== id));

export interface Post {
  log: (session: TrainingSession) => Promise<TrainingSession>;
  /** Kept from friends: said after it's logged, as the server takes it. */
  hide: (id: string) => Promise<unknown>;
  /** The server's words if it won't ever take this workout as it is; null when it's worth trying again later. */
  refused: (error: unknown) => string | null;
  /** It's on the account: the log takes it in. */
  onSent: (was: string, session: TrainingSession) => void;
}

let sending: Promise<void> | null = null;
/** Waits for a send under way, so a change made meanwhile goes to the right place. */
export const settled = (): Promise<unknown> => sending ?? Promise.resolve();

/** Sends what's waiting, oldest first; stops at the first that can't be sent for now. */
export function sendWaiting(token: string, user: string | null, post: Post): Promise<void> {
  sending ??= (async () => {
    await readOutbox();
    const mine = list.filter((item) => isMine(item, token, user) && !item.problem).sort((a, b) => a.session.startedAt.localeCompare(b.session.startedAt));
    for (const item of mine) {
      const was = item.session.id;
      try {
        const saved = await post.log(item.session);
        if (item.session.hidden) await post.hide(saved.id).catch(() => undefined);
        sent.set(was, saved.id);
        // The log takes it in first, so it's never missing from it for a moment.
        post.onSent(was, { ...saved, hidden: item.session.hidden ?? saved.hidden });
        await dropWaiting(was);
      } catch (error) {
        const problem = post.refused(error);
        if (problem === null) return;
        await mutate((now) => now.map((each) => (each.session.id === was ? { ...each, problem } : each)));
      }
    }
  })()
    .catch(() => undefined)
    .finally(() => {
      sending = null;
    });
  return sending;
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  void readOutbox();
  return () => {
    listeners.delete(listener);
  };
};
const now = () => list;

/** A waiting workout's id has just become the server's: a page open on it follows. */
export const useIdNow = (id: string): string =>
  useSyncExternalStore(
    subscribe,
    () => idNow(id),
    () => id,
  );

/** Signed in again: what this account left waiting is this sign-in's now. */
export async function claimWaiting(token: string, user: string): Promise<void> {
  await readOutbox();
  const of = markOf(token);
  if (!list.some((item) => isMine(item, token, user) && (item.of !== of || item.user !== user))) return;
  await mutate((now) => now.map((item) => (isMine(item, token, user) ? { ...item, of, user } : item))).catch(() => undefined);
}

/** Signed out on purpose, or the account deleted: what was still waiting goes from this device, as the log's copy does. */
export const forgetWaiting = (token: string, user: string | null): Promise<void> =>
  mutate((now) => now.filter((item) => !isMine(item, token, user))).catch(() => undefined);

/** How many this sign-in has waiting, as of now. */
export const waitingCount = (token: string): number => list.filter((item) => item.of === markOf(token)).length;

/** This sign-in's waiting workouts. */
export function useWaiting(token: string | null): readonly Waiting[] {
  const all = useSyncExternalStore(subscribe, now, now);
  return useMemo(() => {
    const of = token ? markOf(token) : null;
    const mine = all.filter((item) => item.of === of);
    return mine.length ? mine : NONE;
  }, [all, token]);
}
const NONE: readonly Waiting[] = [];

/** The log with what's waiting in it, newest first; one already on the account (sent from another tab) only once. */
export function withWaiting(sessions: TrainingSession[], waiting: readonly Waiting[]): TrainingSession[] {
  const known = new Set(sessions.map((session) => Date.parse(session.startedAt)));
  const extra = waiting.map((item) => item.session).filter((session) => !known.has(Date.parse(session.startedAt)));
  return extra.length ? [...extra, ...sessions].sort((a, b) => Date.parse(b.finishedAt) - Date.parse(a.finishedAt)) : sessions;
}
