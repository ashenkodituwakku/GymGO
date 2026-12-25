import { afterAll, describe, expect, it } from 'vitest';
import { accountsOverview, listAccounts } from './accounts';
import { openDb } from './db';

const db = openDb(':memory:');
const add = db.prepare('insert into users (id, email, display_name, password_hash, role, blocked, created_at) values (?, ?, ?, ?, ?, ?, ?)');
add.run('u2', 'sam@example.com', 'Sam Lee', 'secret-hash-2', 'member', 0, '2026-11-02T09:00:00.000Z');
add.run('u1', 'jo@example.com', 'Jo Park', 'secret-hash-1', 'admin', 0, '2026-11-01T09:00:00.000Z');
add.run('u3', 'blocked@example.com', 'Max Sam', 'secret-hash-3', 'member', 1, '2026-11-03T09:00:00.000Z');
db.prepare('insert into sessions (token_hash, user_id, created_at, expires_at) values (?, ?, ?, ?)').run('t1', 'u2', '2026-11-05T09:00:00.000Z', '2027-11-05T09:00:00.000Z');
db.prepare('insert into sessions (token_hash, user_id, created_at, expires_at) values (?, ?, ?, ?)').run('t2', 'u2', '2026-11-07T09:00:00.000Z', '2027-11-07T09:00:00.000Z');
afterAll(() => db.close());

describe('listAccounts', () => {
  it('lists every account, oldest first, with no password hash', () => {
    const rows = listAccounts(db);
    expect(rows.map((row) => row.email)).toEqual(['jo@example.com', 'sam@example.com', 'blocked@example.com']);
    expect(rows[0]).toEqual({ id: 'u1', email: 'jo@example.com', name: 'Jo Park', role: 'admin', blocked: false, createdAt: '2026-11-01T09:00:00.000Z', lastSignInAt: null });
    expect(JSON.stringify(rows)).not.toContain('secret-hash');
  });

  it('says when each last signed in', () => {
    expect(listAccounts(db).find((row) => row.email === 'sam@example.com')?.lastSignInAt).toBe('2026-11-07T09:00:00.000Z');
    expect(JSON.stringify(listAccounts(db))).not.toMatch(/"t1"|"t2"/);
  });

  it('says which are blocked', () => {
    expect(listAccounts(db).find((row) => row.email === 'blocked@example.com')?.blocked).toBe(true);
  });

  it('keeps those whose email or name has the letters asked for, in any case', () => {
    expect(listAccounts(db, 'SAM').map((row) => row.email)).toEqual(['sam@example.com', 'blocked@example.com']);
    expect(listAccounts(db, 'park').map((row) => row.email)).toEqual(['jo@example.com']);
    expect(listAccounts(db, 'nobody')).toEqual([]);
    expect(listAccounts(db, '  ')).toHaveLength(3);
  });
});

describe('accountsOverview', () => {
  it('puts the newest first and counts what an admin wants at a glance', () => {
    const overview = accountsOverview(db, new Date('2026-11-08T12:00:00.000Z'));
    expect(overview.accounts.map((row) => row.email)).toEqual(['blocked@example.com', 'sam@example.com', 'jo@example.com']);
    expect(overview).toMatchObject({ total: 3, newThisWeek: 2, signedInThisWeek: 1, staff: 1, blocked: 1 });
    expect(accountsOverview(db, new Date('2026-11-09T09:30:00.000Z'))).toMatchObject({ newThisWeek: 1, signedInThisWeek: 1 });
  });

  it('gives each its plan and counts those paying', () => {
    const overview = accountsOverview(db, new Date('2026-11-08T12:00:00.000Z'), (id) => (id === 'u2' ? 'pro' : id === 'u1' ? 'pro' : 'free'));
    expect(overview.accounts.map((row) => [row.email, row.plan])).toEqual([
      ['blocked@example.com', 'free'],
      ['sam@example.com', 'pro'],
      ['jo@example.com', 'pro'],
    ]);
    expect(overview.paying).toBe(2);
  });
});
