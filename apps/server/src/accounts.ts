/**
 * Every account on this server, for whoever runs it to look over
 * (`list-accounts`, listAccountsCli.ts): its email, name, role, whether it's
 * blocked, and when it was made, oldest first. Never the password hash or
 * sign-in tokens. `match` keeps the accounts whose email or name has those
 * letters in it, in any case.
 */
import type { Db } from './db';

export interface AccountRow {
  email: string;
  name: string;
  role: string;
  blocked: boolean;
  createdAt: string;
}

export function listAccounts(db: Db, match?: string): AccountRow[] {
  const text = match?.trim().toLowerCase() ?? '';
  const rows = db
    .prepare('select email, display_name as name, role, blocked, created_at as createdAt from users order by created_at, email')
    .all() as Array<{ email: string; name: string; role: string; blocked: number; createdAt: string }>;
  return rows
    .filter((row) => !text || row.email.toLowerCase().includes(text) || row.name.toLowerCase().includes(text))
    .map((row) => ({ email: row.email, name: row.name, role: row.role, blocked: row.blocked === 1, createdAt: row.createdAt }));
}
