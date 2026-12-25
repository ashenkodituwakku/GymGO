import { describe, expect, it, vi } from 'vitest';

vi.mock('@react-native-async-storage/async-storage', () => ({ default: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined } }));
vi.mock('./photoVault', () => ({ forgetPhoto: async () => undefined, keepPhoto: async () => true, photoUri: async () => null }));
vi.mock('./progressPhotos', () => ({ pickAndKeepPhoto: async () => 'abc123def' }));

const { MAX_WORKOUT_PHOTOS, addWorkoutPhoto, forgetWorkoutPhotos, readWorkoutPhotos, withPhoto, withoutPhoto, workoutPhotos } = await import('./workoutPhotos');

describe('photos on a workout', () => {
  it('keeps only clean ids, each once, up to 4 a workout', () => {
    expect(readWorkoutPhotos({ s1: ['abc123', 'abc123', 'NOPE!', 7, 'def456'], s2: [], s3: 'x' })).toEqual({ s1: ['abc123', 'def456'] });
    expect(readWorkoutPhotos(['a'])).toEqual({});
    let all: Record<string, string[]> = {};
    for (const id of ['aaaaaa', 'bbbbbb', 'cccccc', 'dddddd', 'eeeeee']) all = withPhoto(all, 's1', id);
    expect(all.s1).toHaveLength(MAX_WORKOUT_PHOTOS);
    expect(withoutPhoto({ s1: ['aaaaaa'] }, 's1', 'aaaaaa')).toEqual({});
  });

  it('adds one to a workout, and forgets them all when it’s deleted', async () => {
    expect(await addWorkoutPhoto('w1')).toBe('abc123def');
    expect(workoutPhotos.get().w1).toEqual(['abc123def']);
    await forgetWorkoutPhotos('w1');
    expect(workoutPhotos.get().w1).toBeUndefined();
  });
});
