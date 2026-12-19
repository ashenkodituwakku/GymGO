import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cleanTrainingSession, createApp } from './app';
import { openDb, type Db } from './db';

const NOW = new Date('2026-09-25T10:00:00Z');
let server: Server;
let base: string;
let db: Db;

beforeAll(async () => {
  db = openDb(':memory:');
  server = createServer(createApp({ db, attribution: 'test', signupsPerHour: 1000, now: () => NOW }));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server.close();
  db.close();
});

async function call(method: string, path: string, options: { token?: string; body?: unknown } = {}) {
  const headers: Record<string, string> = {};
  if (options.token) headers.authorization = `Bearer ${options.token}`;
  if (options.body !== undefined) headers['content-type'] = 'application/json';
  const response = await fetch(`${base}${path}`, { method, headers, body: options.body === undefined ? undefined : JSON.stringify(options.body) });
  const text = await response.text();
  return { status: response.status, body: text ? (JSON.parse(text) as Record<string, any>) : null };
}

let people = 0;
async function signUp() {
  people += 1;
  const result = await call('POST', '/api/auth/signup', { body: { email: `lifter${people}@example.com`, password: 'correct horse', displayName: `Lifter ${people}`, birthMonth: '1990-01', acceptTerms: true } });
  expect(result.status).toBe(201);
  return result.body!.token as string;
}

const push = {
  name: 'Push',
  unit: 'lb',
  startedAt: '2026-09-25T08:00:00Z',
  finishedAt: '2026-09-25T09:02:00Z',
  workoutId: null,
  gymId: 'equinox-new-york',
  exercises: [
    { exerciseId: 'bench-press', sets: [{ weight: 135, reps: 10 }, { weight: 135, reps: 9 }, { weight: 135, reps: 0 }] },
    { exerciseId: 'push-up', sets: [{ weight: null, reps: 20 }] },
  ],
};

describe('the training log', () => {
  it('needs an account, and is free: no Pro asked', async () => {
    expect((await call('GET', '/api/training')).status).toBe(401);
    const token = await signUp();
    const logged = await call('POST', '/api/training', { token, body: push });
    expect(logged.status).toBe(201);
    expect(logged.body!.session).toMatchObject({ name: 'Push', unit: 'lb', gymId: 'equinox-new-york', finishedAt: '2026-09-25T09:02:00.000Z' });
    const list = await call('GET', '/api/training', { token });
    expect(list.body!.sessions).toHaveLength(1);
    // Body weight stays null, not zero; a set not done stays 0 reps.
    expect(list.body!.sessions[0].exercises[1].sets[0]).toEqual({ weight: null, reps: 20 });
    expect(list.body!.sessions[0].exercises[0].sets[2]).toEqual({ weight: 135, reps: 0 });
  });

  it('logs a workout sent twice once (its answer lost, and Finish tapped again)', async () => {
    const token = await signUp();
    const first = await call('POST', '/api/training', { token, body: push });
    const again = await call('POST', '/api/training', { token, body: push });
    expect(first.status).toBe(201);
    expect(again.status).toBe(200);
    expect(again.body!.session.id).toBe(first.body!.session.id);
    expect((await call('GET', '/api/training', { token })).body!.sessions).toHaveLength(1);
    // Another workout, started later, is its own.
    expect((await call('POST', '/api/training', { token, body: { ...push, startedAt: '2026-09-25T09:10:00Z', finishedAt: '2026-09-25T09:40:00Z' } })).status).toBe(201);
    expect((await call('GET', '/api/training', { token })).body!.sessions).toHaveLength(2);
  });

  it('keeps each person’s sessions to themselves', async () => {
    const mine = await signUp();
    const theirs = await signUp();
    const logged = await call('POST', '/api/training', { token: mine, body: push });
    expect((await call('GET', '/api/training', { token: theirs })).body!.sessions).toHaveLength(0);
    expect((await call('DELETE', `/api/training/${logged.body!.session.id}`, { token: theirs })).status).toBe(404);
    expect((await call('DELETE', `/api/training/${logged.body!.session.id}`, { token: mine })).status).toBe(204);
    expect((await call('GET', '/api/training', { token: mine })).body!.sessions).toHaveLength(0);
  });

  it('is in Download my data, and goes when the account does', async () => {
    const token = await signUp();
    await call('POST', '/api/training', { token, body: push });
    const exported = await call('GET', '/api/me/export', { token });
    expect(exported.body!.trainingSessions).toHaveLength(1);
    expect(exported.body!.trainingSessions[0].exercises[0].exerciseId).toBe('bench-press');
    expect((await call('DELETE', '/api/me', { token })).status).toBe(204);
    expect((db.prepare('select count(*) as n from training_sessions where gym_id = ?').get('equinox-new-york') as { n: number }).n).toBeGreaterThan(0);
    const left = db.prepare('select count(*) as n from training_sessions t left join users u on u.id = t.user_id where u.id is null').get() as { n: number };
    expect(left.n).toBe(0);
  });
});

describe('a note on a session', () => {
  it('comes with the workout, or is added, changed and cleared after, by its owner only', async () => {
    const token = await signUp();
    const other = await signUp();
    const logged = await call('POST', '/api/training', { token, body: { ...push, note: '  Left knee a bit sore.  ' } });
    expect(logged.body!.session.note).toBe('Left knee a bit sore.');
    const id = logged.body!.session.id;
    const changed = await call('PATCH', `/api/training/${id}`, { token, body: { note: 'New shoes.\n\n\n\nFelt strong.' } });
    expect(changed.status).toBe(200);
    expect(changed.body!.session.note).toBe('New shoes.\n\nFelt strong.');
    expect((await call('GET', '/api/training', { token })).body!.sessions[0].note).toBe('New shoes.\n\nFelt strong.');
    // Someone else's session, as far as they can tell, isn't there.
    expect((await call('PATCH', `/api/training/${id}`, { token: other, body: { note: 'Hi' } })).status).toBe(404);
    // Blank clears it; too long or not text is refused.
    expect((await call('PATCH', `/api/training/${id}`, { token, body: { note: '   ' } })).body!.session.note).toBeNull();
    expect((await call('PATCH', `/api/training/${id}`, { token, body: { note: 'x'.repeat(501) } })).status).toBe(400);
    expect((await call('PATCH', `/api/training/${id}`, { token, body: { note: 42 } })).status).toBe(400);
    expect((await call('PATCH', `/api/training/${id}`, { token, body: {} })).status).toBe(400);
  });

  it('changes what was logged, checked as a new one is, by its owner only', async () => {
    const token = await signUp();
    const other = await signUp();
    const id = (await call('POST', '/api/training', { token, body: { ...push, note: 'Kept' } })).body!.session.id;
    const exercises = [
      { exerciseId: 'bench-press', sets: [{ weight: 95, reps: 10, kind: 'warmup' }, { weight: 145, reps: 8, rpe: 9 }] },
      { exerciseId: 'dumbbell-row', sets: [{ weight: 60, reps: 12 }] },
    ];
    const edited = await call('PATCH', `/api/training/${id}`, { token, body: { name: '  Push,   heavy ', unit: 'kg', finishedAt: '2026-09-25T09:30:00Z', exercises } });
    expect(edited.status).toBe(200);
    expect(edited.body!.session).toMatchObject({ name: 'Push, heavy', unit: 'kg', startedAt: '2026-09-25T08:00:00.000Z', finishedAt: '2026-09-25T09:30:00.000Z', gymId: 'equinox-new-york', note: 'Kept', exercises });
    expect((await call('GET', '/api/training', { token })).body!.sessions[0]).toMatchObject({ name: 'Push, heavy', exercises });
    // Not someone else's; nothing that a new session couldn't be; nothing changed by a refused edit.
    expect((await call('PATCH', `/api/training/${id}`, { token: other, body: { name: 'Mine now' } })).status).toBe(404);
    expect((await call('PATCH', `/api/training/${id}`, { token, body: { finishedAt: '2026-09-26T09:00:00Z' } })).status).toBe(400);
    expect((await call('PATCH', `/api/training/${id}`, { token, body: { exercises: [{ exerciseId: 'bench-press', sets: [{ weight: 60, reps: 5, kind: 'warmup' }] }] } })).status).toBe(400);
    expect((await call('PATCH', `/api/training/${id}`, { token, body: { name: 'Fine', note: 42 } })).status).toBe(400);
    expect((await call('GET', '/api/training', { token })).body!.sessions[0]).toMatchObject({ name: 'Push, heavy', finishedAt: '2026-09-25T09:30:00.000Z', note: 'Kept' });
  });

  it('moves to another day and start time, never into the future', async () => {
    const token = await signUp();
    const id = (await call('POST', '/api/training', { token, body: push })).body!.session.id;
    // Logged late: it was really the Sunday before, at 6:30 pm.
    const moved = await call('PATCH', `/api/training/${id}`, { token, body: { startedAt: '2026-09-20T18:30:00Z', finishedAt: '2026-09-20T19:20:00Z' } });
    expect(moved.status).toBe(200);
    expect(moved.body!.session).toMatchObject({ startedAt: '2026-09-20T18:30:00.000Z', finishedAt: '2026-09-20T19:20:00.000Z', exercises: push.exercises });
    expect((await call('PATCH', `/api/training/${id}`, { token, body: { startedAt: '2026-09-27T18:30:00Z', finishedAt: '2026-09-27T19:20:00Z' } })).status).toBe(400);
    expect((await call('PATCH', `/api/training/${id}`, { token, body: { startedAt: '2026-09-20T19:30:00Z' } })).status).toBe(400);
    expect((await call('GET', '/api/training', { token })).body!.sessions[0]).toMatchObject({ startedAt: '2026-09-20T18:30:00.000Z' });
  });

  it('is in Download my data', async () => {
    const token = await signUp();
    await call('POST', '/api/training', { token, body: { ...push, note: 'PB day' } });
    expect((await call('GET', '/api/me/export', { token })).body!.trainingSessions[0].note).toBe('PB day');
  });

  it('is null on a session logged without one', async () => {
    const token = await signUp();
    expect((await call('POST', '/api/training', { token, body: push })).body!.session.note).toBeNull();
  });
});

describe('what a session may hold', () => {
  const clean = (patch: Record<string, unknown>) => cleanTrainingSession({ ...push, ...patch }, NOW);

  it('refuses a weight of zero: blank is body weight, sent as null, and below zero is help (an assisted pull-up)', () => {
    expect(() => clean({ exercises: [{ exerciseId: 'squat', sets: [{ weight: 0, reps: 5 }] }] })).toThrow();
    expect(() => clean({ exercises: [{ exerciseId: 'squat', sets: [{ weight: -0.001, reps: 5 }] }] })).toThrow();
    expect(clean({ exercises: [{ exerciseId: 'assisted-pull-up', sets: [{ weight: -22.5, reps: 8 }] }] }).exercises[0]!.sets[0]!.weight).toBe(-22.5);
    expect(() => clean({ exercises: [{ exerciseId: 'assisted-pull-up', sets: [{ weight: -1600, reps: 8 }] }] })).toThrow();
    expect(clean({ exercises: [{ exerciseId: 'squat', sets: [{ weight: 102.456, reps: 5 }] }] }).exercises[0]!.sets[0]!.weight).toBe(102.46);
  });

  it('refuses half reps, unknown units and odd exercise ids', () => {
    expect(() => clean({ exercises: [{ exerciseId: 'squat', sets: [{ weight: 100, reps: 2.5 }] }] })).toThrow();
    expect(() => clean({ unit: 'stone' })).toThrow();
    expect(() => clean({ exercises: [{ exerciseId: '<script>', sets: [{ weight: 100, reps: 5 }] }] })).toThrow();
  });

  it('keeps a set’s type and RPE, and refuses ones that aren’t real', () => {
    const sets = clean({
      exercises: [{ exerciseId: 'squat', sets: [{ weight: 60, reps: 5, kind: 'warmup' }, { weight: 100, reps: 5, rpe: 8.5 }, { weight: 80, reps: 8, kind: 'drop', rpe: 10 }, { weight: 100, reps: 3 }] }],
    }).exercises[0]!.sets;
    expect(sets).toEqual([{ weight: 60, reps: 5, kind: 'warmup' }, { weight: 100, reps: 5, rpe: 8.5 }, { weight: 80, reps: 8, kind: 'drop', rpe: 10 }, { weight: 100, reps: 3 }]);
    expect(() => clean({ exercises: [{ exerciseId: 'squat', sets: [{ weight: 100, reps: 5, kind: 'superset' }] }] })).toThrow();
    expect(() => clean({ exercises: [{ exerciseId: 'squat', sets: [{ weight: 100, reps: 5, rpe: 11 }] }] })).toThrow();
    expect(() => clean({ exercises: [{ exerciseId: 'squat', sets: [{ weight: 100, reps: 5, rpe: 7.3 }] }] })).toThrow();
    expect(() => clean({ exercises: [{ exerciseId: 'squat', sets: [{ weight: 100, reps: 5, rpe: '8' }] }] })).toThrow();
    // Warm-ups alone aren't a workout.
    expect(() => clean({ exercises: [{ exerciseId: 'squat', sets: [{ weight: 60, reps: 5, kind: 'warmup' }] }] })).toThrow(/at least one set/);
  });

  it('keeps a plank’s time and a carry’s distance, a workout of them alone too, and refuses odd ones', () => {
    const exercises = clean({
      exercises: [
        { exerciseId: 'plank', sets: [{ weight: null, reps: 0, seconds: 75 }, { weight: 10, reps: 0, seconds: 45 }] },
        { exerciseId: 'farmer-carry', sets: [{ weight: 24, reps: 0, metres: 40 }] },
      ],
    }).exercises;
    expect(exercises[0]!.sets).toEqual([{ weight: null, reps: 0, seconds: 75 }, { weight: 10, reps: 0, seconds: 45 }]);
    expect(exercises[1]!.sets).toEqual([{ weight: 24, reps: 0, metres: 40 }]);
    expect(() => clean({ exercises: [{ exerciseId: 'plank', sets: [{ weight: null, reps: 0, seconds: 2.5 }] }] })).toThrow();
    expect(() => clean({ exercises: [{ exerciseId: 'plank', sets: [{ weight: null, reps: 0, seconds: 0 }] }] })).toThrow();
    expect(() => clean({ exercises: [{ exerciseId: 'plank', sets: [{ weight: null, reps: 0, seconds: 7 * 3600 }] }] })).toThrow();
    expect(() => clean({ exercises: [{ exerciseId: 'farmer-carry', sets: [{ weight: 24, reps: 0, metres: '40' }] }] })).toThrow();
    expect(() => clean({ exercises: [{ exerciseId: 'farmer-carry', sets: [{ weight: 24, reps: 0, metres: 200_000 }] }] })).toThrow();
  });

  it('needs at least one set done, and times that make sense', () => {
    expect(() => clean({ exercises: [{ exerciseId: 'squat', sets: [{ weight: 100, reps: 0 }] }] })).toThrow(/at least one set/);
    expect(() => clean({ finishedAt: '2026-09-25T12:00:00Z' })).toThrow(/future/);
    expect(() => clean({ startedAt: '2026-09-25T09:30:00Z' })).toThrow();
    expect(() => clean({ startedAt: '2026-09-23T08:00:00Z' })).toThrow(/up to a day/);
  });
});
