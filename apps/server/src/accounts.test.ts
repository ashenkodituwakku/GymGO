import { afterAll, describe, expect, it } from 'vitest';
import { listAccounts } from './accounts';
import { openDb } from './db';

const db = openDb(':memory:');
const add = db.prepare('insert into users (id, email, display_name, password_hash, role, blocked, created_at) values (?, ?, ?, ?, ?, ?, ?)');
add.run('u2', 'sam@example.com', 'Sam Lee', 'secret-hash-2', 'member', 0, '2026-11-02T09:00:00.000Z');
add.run('u1', 'jo@example.com', 'Jo Park', 'secret-hash-1', 'admin', 0, '2026-11-01T09:00:00.000Z');
add.run('u3', 'blocked@example.com', 'Max Sam', 'secret-hash-3', 'member', 1, '2026-11-03T09:00:00.000Z');
afterAll(() => db.close());

describe('listAccounts', () => {
  it('lists every account, oldest first, with no password hash', () => {
    const rows = listAccounts(db);
    expect(rows.map((row) => row.email)).toEqual(['jo@example.com', 'sam@example.com', 'blocked@example.com']);
    expect(rows[0]).toEqual({ email: 'jo@example.com', name: 'Jo Park', role: 'admin', blocked: false, createdAt: '2026-11-01T09:00:00.000Z' });
    expect(JSON.stringify(rows)).not.toContain('secret-hash');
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
