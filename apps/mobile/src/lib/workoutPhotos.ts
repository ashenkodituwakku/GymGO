/**
 * Photos on a logged workout (the gym, the whiteboard, you after it): kept
 * on this device only, as progress photos are (lib/photoVault), and never
 * uploaded or shown to friends. Up to 4 a workout, listed here by the
 * workout's id.
 */

import { deviceStore } from './deviceStore';
import { forgetPhoto } from './photoVault';
import { pickAndKeepPhoto } from './progressPhotos';

export const MAX_WORKOUT_PHOTOS = 4;
const ID = /^[a-z0-9]{6,40}$/;

/** What was stored, with anything damaged left out. */
export function readWorkoutPhotos(stored: unknown): Record<string, string[]> {
  if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return {};
  const kept: Record<string, string[]> = {};
  for (const [sessionId, ids] of Object.entries(stored as Record<string, unknown>)) {
    if (!Array.isArray(ids) || sessionId.length > 80) continue;
    const clean = [...new Set(ids.filter((id): id is string => typeof id === 'string' && ID.test(id)))].slice(0, MAX_WORKOUT_PHOTOS);
    if (clean.length) kept[sessionId] = clean;
  }
  return kept;
}

export const workoutPhotos = deviceStore<Record<string, string[]>>('gymgo.workout-photos.v1', readWorkoutPhotos, {});

/** A workout's photos, with one added or taken away. */
export const withPhoto = (all: Record<string, string[]>, sessionId: string, id: string) => ({ ...all, [sessionId]: [...(all[sessionId] ?? []), id].slice(0, MAX_WORKOUT_PHOTOS) });
export function withoutPhoto(all: Record<string, string[]>, sessionId: string, id: string): Record<string, string[]> {
  const left = (all[sessionId] ?? []).filter((each) => each !== id);
  const { [sessionId]: _gone, ...rest } = all;
  return left.length ? { ...rest, [sessionId]: left } : rest;
}

/** Picks a photo for a workout and keeps it; 'cancelled', 'full' or 'failed' otherwise. */
export async function addWorkoutPhoto(sessionId: string): Promise<string | 'cancelled' | 'full' | 'failed'> {
  await workoutPhotos.ready();
  if ((workoutPhotos.get()[sessionId]?.length ?? 0) >= MAX_WORKOUT_PHOTOS) return 'full';
  const id = await pickAndKeepPhoto();
  if (id === 'cancelled' || id === 'failed') return id;
  workoutPhotos.update((now) => withPhoto(now, sessionId, id));
  return id;
}

export async function removeWorkoutPhoto(sessionId: string, id: string): Promise<void> {
  await forgetPhoto(id);
  workoutPhotos.update((now) => withoutPhoto(now, sessionId, id));
}

/** A workout deleted: its photos go from this device too. */
export async function forgetWorkoutPhotos(sessionId: string): Promise<void> {
  await workoutPhotos.ready();
  const ids = workoutPhotos.get()[sessionId] ?? [];
  await Promise.all(ids.map((id) => forgetPhoto(id)));
  workoutPhotos.update((now) => {
    const { [sessionId]: _gone, ...rest } = now;
    return rest;
  });
}


/** A workout sent from this device has a new id (lib/outbox.ts): its photos follow. */
export async function movePhotos(from: string, to: string): Promise<void> {
  await workoutPhotos.ready();
  workoutPhotos.update((now) => {
    const { [from]: ids, ...rest } = now;
    return ids ? { ...rest, [to]: [...(rest[to] ?? []), ...ids].slice(0, MAX_WORKOUT_PHOTOS) } : now;
  });
}
