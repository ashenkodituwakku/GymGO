/**
 * Every account on this server, for whoever runs it to look over
 * (`list-accounts`, listAccountsCli.ts, and an admin's Accounts in the app,
 * GET /api/admin/accounts): its email, name, role, whether it's blocked,
 * when it was made and when it last signed in, oldest first. Never the
 * password hash or sign-in tokens. `match` keeps the accounts whose email or
 * name has those letters in it, in any case.
 */
import type { Db } from './db';

export interface AccountRow {
  email: string;
  name: string;
  role: string;
  blocked: boolean;
  createdAt: string;
  /** When it last signed in (its newest sign-in that's still kept), or null. */
  lastSignInAt: string | null;
}

export function listAccounts(db: Db, match?: string): AccountRow[] {
  const text = match?.trim().toLowerCase() ?? '';
  const rows = db
    .prepare(
      `select users.email, users.display_name as name, users.role, users.blocked, users.created_at as createdAt,
              (select max(sessions.created_at) from sessions where sessions.user_id = users.id) as lastSignInAt
         from users order by users.created_at, users.email`,
    )
    .all() as Array<{ email: string; name: string; role: string; blocked: number; createdAt: string; lastSignInAt: string | null }>;
  return rows
    .filter((row) => !text || row.email.toLowerCase().includes(text) || row.name.toLowerCase().includes(text))
    .map((row) => ({ email: row.email, name: row.name, role: row.role, blocked: row.blocked === 1, createdAt: row.createdAt, lastSignInAt: row.lastSignInAt ?? null }));
}

export interface AccountsOverview {
  accounts: AccountRow[];
  total: number;
  /** Made in the 7 days to `now`. */
  newThisWeek: number;
  /** Signed in in the 7 days to `now`. */
  signedInThisWeek: number;
  /** Moderators and admins. */
  staff: number;
  blocked: number;
}

/** Every account, newest first, and the numbers an admin wants at a glance (GET /api/admin/accounts). */
export function accountsOverview(db: Db, now: Date): AccountsOverview {
  const accounts = listAccounts(db).reverse();
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
  return {
    accounts,
    total: accounts.length,
    newThisWeek: accounts.filter((row) => row.createdAt >= weekAgo).length,
    signedInThisWeek: accounts.filter((row) => row.lastSignInAt !== null && row.lastSignInAt >= weekAgo).length,
    staff: accounts.filter((row) => row.role === 'moderator' || row.role === 'admin').length,
    blocked: accounts.filter((row) => row.blocked).length,
  };
}
