import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app';
import { openDb, type Db } from './db';

let server: Server;
let base: string;
let db: Db;

beforeAll(async () => {
  db = openDb(':memory:');
  server = createServer(createApp({ db, attribution: 'test', signupsPerHour: 1000, now: () => new Date('2026-12-17T10:00:00Z') }));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server.close();
  db.close();
});

async function get(path: string, token?: string) {
  const response = await fetch(`${base}${path}`, { headers: token ? { authorization: `Bearer ${token}` } : {} });
  return { status: response.status, body: (await response.json()) as Record<string, any> };
}

async function signUp(name: string) {
  const email = `${name.toLowerCase()}@example.com`;
  const response = await fetch(`${base}/api/auth/signup`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: 'correct horse battery', displayName: name, birthMonth: '1990-01', acceptTerms: true }),
  });
  expect(response.status).toBe(201);
  return { email, token: ((await response.json()) as { token: string }).token };
}

describe('GET /api/admin/accounts', () => {
  it('shows every account, with totals, to an admin only', async () => {
    const member = await signUp('Member');
    const moderator = await signUp('Moderator');
    const admin = await signUp('Admin');
    db.prepare(`update users set role = 'moderator' where email = ?`).run(moderator.email);
    db.prepare(`update users set role = 'admin' where email = ?`).run(admin.email);

    expect((await get('/api/admin/accounts')).status).toBe(401);
    expect((await get('/api/admin/accounts', member.token)).status).toBe(403);
    expect((await get('/api/admin/accounts', moderator.token)).status).toBe(403);

    const seen = await get('/api/admin/accounts', admin.token);
    expect(seen.status).toBe(200);
    expect(seen.body.total).toBe(3);
    expect(seen.body.staff).toBe(2);
    expect(seen.body.accounts.map((row: { email: string }) => row.email).sort()).toEqual([admin.email, member.email, moderator.email].sort());
    expect(seen.body.accounts[0]).toEqual(expect.objectContaining({ name: expect.any(String), role: expect.any(String), plan: 'free', blocked: false, lastSignInAt: expect.any(String) }));
    expect(seen.body.paying).toBe(0);
    // Never a password hash or a sign-in token.
    const text = JSON.stringify(seen.body);
    expect(text).not.toMatch(/password|hash|scrypt/i);
    expect(text).not.toContain(admin.token);
  });

  it('turns away a blocked admin', async () => {
    const blocked = await signUp('Blockedadmin');
    db.prepare(`update users set role = 'admin', blocked = 1 where email = ?`).run(blocked.email);
    expect((await get('/api/admin/accounts', blocked.token)).status).toBe(403);
  });
});
