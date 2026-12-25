/**
 * A copy of your training log on this device, so Progress, the calendar and
 * the rest open with your workouts in them at once (and without a
 * connection) while the server is asked again (lib/useTraining.ts). It's for
 * the sign-in it was read with: another account never sees it, and signing
 * out deletes it.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { TrainingSession } from './training';

const KEY = 'gymgo.training-copy.v1';
/** Past this many characters it isn't kept: a phone's storage takes about 2 MB in one piece, a browser's 5 MB in all. */
export const MOST = 1_500_000;

/** Which sign-in it's for, without writing the sign-in itself down again. */
export function markOf(token: string): string {
  let [a, b] = [0x811c9dc5, 0x1000193];
  for (let at = 0; at < token.length; at += 1) {
    const code = token.charCodeAt(at);
    a = Math.imul(a ^ code, 0x01000193) >>> 0;
    b = Math.imul(b + code, 0x85ebca6b) >>> 0;
  }
  return `${token.length}.${a.toString(36)}.${b.toString(36)}`;
}

export async function readCopy(token: string): Promise<TrainingSession[] | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    const kept = JSON.parse(raw) as { of?: unknown; sessions?: unknown };
    return kept.of === markOf(token) && Array.isArray(kept.sessions) ? (kept.sessions as TrainingSession[]) : null;
  } catch {
    return null;
  }
}

export async function keepCopy(token: string, sessions: readonly TrainingSession[]): Promise<void> {
  try {
    const text = JSON.stringify({ of: markOf(token), sessions });
    if (text.length > MOST) await AsyncStorage.removeItem(KEY);
    else await AsyncStorage.setItem(KEY, text);
  } catch {
    // Full or blocked: the next visit asks the server, as this one did.
  }
}

export async function forgetCopy(): Promise<void> {
  await AsyncStorage.removeItem(KEY).catch(() => undefined);
}
