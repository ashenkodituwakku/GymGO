import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TrainingSession } from './training';

const kept = vi.hoisted(() => new Map<string, string>());
const server = vi.hoisted(() => ({ training: vi.fn() }));
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: async (key: string) => kept.get(key) ?? null, setItem: async (key: string, value: string) => void kept.set(key, value), removeItem: async (key: string) => void kept.delete(key) },
}));
vi.mock('./api', () => ({ api: server, OfflineError: class OfflineError extends Error {} }));

import { OfflineError } from './api';
import { forgetCopy, keepCopy, markOf, MOST, readCopy } from './trainingCopy';
import { loadLog, logNow } from './useTraining';

const workout = (id: string) => ({ id, name: 'Push', exercises: [] }) as unknown as TrainingSession;
beforeEach(() => {
  kept.clear();
  server.training.mockReset();
});

describe('the copy of your training log on this device', () => {
  it('is only for the sign-in it was read with, never holds that sign-in, and goes when you sign out', async () => {
    await keepCopy('gt_a-long-secret-token', [workout('1')]);
    expect(await readCopy('gt_a-long-secret-token')).toHaveLength(1);
    expect(await readCopy('gt_another-token')).toBeNull();
    expect([...kept.values()].join()).not.toContain('secret');
    await forgetCopy();
    expect(await readCopy('gt_a-long-secret-token')).toBeNull();
  });

  it('isn’t kept when it’s too big for the device, and a spoilt one is ignored', async () => {
    await keepCopy('t', [workout('1')]);
    await keepCopy('t', [workout('x'.repeat(MOST))]);
    expect(await readCopy('t')).toBeNull();
    for (const [key] of kept) kept.set(key, '{"of":');
    kept.set('gymgo.training-copy.v1', '{"of":');
    expect(await readCopy('t')).toBeNull();
    expect(markOf('ab')).not.toBe(markOf('ba'));
  });
});

describe('loading the log', () => {
  it('shows the copy at once, then what the server says', async () => {
    await keepCopy('one', [workout('old')]);
    let answer: (value: unknown) => void = () => undefined;
    server.training.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const loading = loadLog('one');
    await vi.waitFor(() => expect(logNow()).toMatchObject({ status: 'ready', sessions: [{ id: 'old' }] }));
    answer({ sessions: [workout('new'), workout('old')] });
    await loading;
    expect(logNow()).toMatchObject({ status: 'ready', sessions: [{ id: 'new' }, { id: 'old' }] });
  });

  it('draws nothing again when the server has the same', async () => {
    await keepCopy('two', [workout('same')]);
    let first: unknown;
    server.training.mockImplementation(async () => {
      first = logNow();
      return { sessions: [workout('same')] };
    });
    await loadLog('two');
    expect(logNow()).toBe(first);
  });

  it('keeps the copy without a connection, and says so; with no copy, it says it couldn’t load', async () => {
    server.training.mockRejectedValue(new OfflineError());
    await keepCopy('three', [workout('old')]);
    await loadLog('three');
    expect(logNow()).toMatchObject({ status: 'ready', sessions: [{ id: 'old' }], message: expect.stringContaining('last time') });
    await loadLog('four');
    expect(logNow()).toMatchObject({ status: 'error' });
  });
});
