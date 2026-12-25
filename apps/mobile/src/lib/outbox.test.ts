import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TrainingSession } from './training';

const kept = vi.hoisted(() => ({ map: new Map<string, string>(), full: false }));
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (key: string) => kept.map.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      if (kept.full) throw new Error('QuotaExceededError');
      kept.map.set(key, value);
    },
    removeItem: async (key: string) => void kept.map.delete(key),
  },
}));

const body = (day: number): Omit<TrainingSession, 'id'> => ({
  name: `Day ${day}`,
  unit: 'kg',
  startedAt: `2026-12-0${day}T08:00:00.000Z`,
  finishedAt: `2026-12-0${day}T09:00:00.000Z`,
  workoutId: null,
  gymId: null,
  exercises: [{ exerciseId: 'bench-press', sets: [{ weight: 80, reps: 8 }] }],
});
const stored = () =>
  (JSON.parse(kept.map.get('gymgo.outbox.v1') ?? '[]') as Array<{ session: TrainingSession; problem?: string }>).map((item) =>
    item.problem ? `${item.session.name}!` : item.session.name,
  );

let outbox: typeof import('./outbox');
beforeEach(async () => {
  kept.map.clear();
  kept.full = false;
  vi.resetModules();
  outbox = await import('./outbox');
});
/** A server that takes everything, or fails as told. */
const server = (fail: (session: TrainingSession) => string | 'offline' | null = () => null) => {
  const got: string[] = [];
  const log: TrainingSession[] = [];
  return {
    got,
    log,
    post: {
      log: async (session: TrainingSession) => {
        const why = fail(session);
        if (why) throw new Error(why);
        got.push(session.name);
        return { ...session, id: `real-${session.name}` };
      },
      hide: vi.fn(async () => undefined),
      refused: (error: unknown) => ((error as Error).message === 'offline' ? null : (error as Error).message),
      onSent: (_was: string, session: TrainingSession) => void log.push(session),
    },
  };
};

describe('a workout finished with no connection', () => {
  it('is kept on the device, then sent oldest first and let go', async () => {
    const later = await outbox.holdForLater('token-a', 'me', body(2));
    await outbox.holdForLater('token-a', 'me', body(1));
    expect(outbox.isWaiting(later.id)).toBe(true);
    expect(stored()).toEqual(['Day 2', 'Day 1']);
    const { got, log, post } = server();
    await outbox.sendWaiting('token-a', 'me', post);
    expect(got).toEqual(['Day 1', 'Day 2']);
    expect(log.map((session) => session.id)).toEqual(['real-Day 1', 'real-Day 2']);
    expect(stored()).toEqual([]);
    expect(outbox.idNow(later.id)).toBe('real-Day 2');
  });

  it('isn’t said to be kept when the device couldn’t store it', async () => {
    kept.full = true;
    await expect(outbox.holdForLater('token-a', 'me', body(1))).rejects.toThrow();
    kept.full = false;
    await expect(outbox.holdForLater('token-a', 'me', body(1))).resolves.toBeTruthy();
  });

  it('stays, all of it, while the server still can’t be reached', async () => {
    await outbox.holdForLater('token-a', 'me', body(1));
    await outbox.holdForLater('token-a', 'me', body(2));
    const { got, post } = server((session) => (session.name === 'Day 1' ? 'offline' : null));
    await outbox.sendWaiting('token-a', 'me', post);
    expect(got).toEqual([]);
    expect(stored()).toEqual(['Day 1', 'Day 2']);
  });

  it('that the server refuses is kept with the reason, and doesn’t hold up the rest', async () => {
    const first = await outbox.holdForLater('token-a', 'me', body(1));
    await outbox.holdForLater('token-a', 'me', body(2));
    const refusing = server((session) => (session.name === 'Day 1' ? 'Too many sets.' : null));
    await outbox.sendWaiting('token-a', 'me', refusing.post);
    expect(refusing.got).toEqual(['Day 2']);
    expect(stored()).toEqual(['Day 1!']);
    // Changed, it's tried again.
    await outbox.changeWaiting(first.id, { name: 'Day 1 fixed' });
    const fine = server();
    await outbox.sendWaiting('token-a', 'me', fine.post);
    expect(fine.got).toEqual(['Day 1 fixed']);
  });

  it('is only its own account’s, and is found again after signing back in', async () => {
    await outbox.holdForLater('token-a', 'me', body(1));
    const other = server();
    await outbox.sendWaiting('token-b', 'someone', other.post);
    await outbox.sendWaiting('token-b', null, other.post);
    expect(other.got).toEqual([]);
    await outbox.sendWaiting('token-c', 'me', other.post);
    expect(other.got).toEqual(['Day 1']);
  });

  it('is there after GymGO is closed and opened', async () => {
    await outbox.holdForLater('token-a', 'me', body(1));
    vi.resetModules();
    const again: typeof outbox = await import('./outbox');
    const { got, post } = server();
    await again.sendWaiting('token-a', 'me', post);
    expect(got).toEqual(['Day 1']);
  });

  it('takes a note or a deletion while it waits, and says so when it’s kept from friends', async () => {
    const one = await outbox.holdForLater('token-a', 'me', body(1));
    const two = await outbox.holdForLater('token-a', 'me', body(2));
    expect((await outbox.changeWaiting(one.id, { note: 'Left knee sore', hidden: true })).note).toBe('Left knee sore');
    await outbox.dropWaiting(two.id);
    const { log, post } = server();
    await outbox.sendWaiting('token-a', 'me', post);
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ note: 'Left knee sore', hidden: true });
    expect(post.hide).toHaveBeenCalledWith('real-Day 1');
    await expect(outbox.changeWaiting(two.id, { note: 'x' })).rejects.toThrow();
  });

  it('is deleted by signing out, and only that account’s', async () => {
    await outbox.holdForLater('token-a', 'me', body(1));
    await outbox.holdForLater('token-b', 'someone', body(2));
    expect(outbox.waitingCount('token-a')).toBe(1);
    await outbox.forgetWaiting('token-a', 'me');
    expect(stored()).toEqual(['Day 2']);
    expect(outbox.waitingCount('token-a')).toBe(0);
  });

  it('sends once, however many times it’s asked at once', async () => {
    await outbox.holdForLater('token-a', 'me', body(1));
    const { got, post } = server();
    await Promise.all([outbox.sendWaiting('token-a', 'me', post), outbox.sendWaiting('token-a', 'me', post)]);
    expect(got).toEqual(['Day 1']);
  });

  it('shows in the log newest first, and once when the account has it already', async () => {
    const waiting = [{ of: 'x', user: null, session: { ...body(2), id: 'waiting-2' } }];
    const known = [
      { ...body(3), id: 'c' },
      { ...body(1), id: 'a' },
    ];
    expect(outbox.withWaiting(known, waiting).map((session) => session.id)).toEqual(['c', 'waiting-2', 'a']);
    const has = [{ ...body(2), id: 'b' }];
    expect(outbox.withWaiting(has, waiting)).toBe(has);
  });
});
