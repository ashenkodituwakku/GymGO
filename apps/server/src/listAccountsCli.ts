/**
 * See every account on this server, from the GymGO folder:
 *   pnpm --filter @gymgo/server list-accounts             (all of them)
 *   pnpm --filter @gymgo/server list-accounts sam         (emails or names with "sam" in them)
 * Each one's email, name, role, whether it's blocked, the day it was made and
 * the day it last signed in.
 * Never a password or a sign-in. It only reads the database (GYMGO_DB, or
 * data/gymgo.db), so it's safe while the server is running.
 */
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { listAccounts } from './accounts';
import { DB_PATH } from './config';

const match = process.argv.slice(2).join(' ').trim() || undefined;
if (!existsSync(DB_PATH)) {
  console.error(`There's no GymGO database at ${DB_PATH} yet. Start the server once, or set GYMGO_DB to where yours is.`);
  process.exit(1);
}
const db = new DatabaseSync(DB_PATH, { readOnly: true });
const rows = listAccounts(db, match);
db.close();
if (rows.length === 0) {
  console.log(match ? `No account's email or name has "${match}" in it.` : 'No accounts yet.');
} else {
  console.table(rows.map((row) => ({ Email: row.email, Name: row.name, Role: row.role, Blocked: row.blocked ? 'yes' : '', Made: row.createdAt.slice(0, 10), 'Last in': row.lastSignInAt?.slice(0, 10) ?? '' })));
  console.log(`${rows.length} account${rows.length === 1 ? '' : 's'}${match ? ` with "${match}" in the email or name` : ''}.`);
}
