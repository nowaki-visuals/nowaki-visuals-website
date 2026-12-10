// Gives the database tests an empty database with every migration applied.
// Needs TEST_DATABASE_URL: a throwaway Postgres on this machine (never Neon). It is WIPED on every run.
// Easiest:
//   npx prisma dev --name nowaki-test --detach     (prints a postgres://localhost:… URL)
//   TEST_DATABASE_URL='postgres://…' npm test
// Without it, the database tests are skipped (and say so).
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

export const testDbUrl = process.env.TEST_DATABASE_URL;
export const skipWithoutDb = testDbUrl ? false : 'set TEST_DATABASE_URL to run the database tests (see tests/helpers/db.ts)';

/** Wipes the test database, applies the migrations, points DATABASE_URL at it. Returns a disconnect function. */
export async function useTestDatabase(): Promise<() => Promise<void>> {
  if (!testDbUrl) return async () => {};
  const host = new URL(testDbUrl).hostname;
  if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(host)) {
    throw new Error(`TEST_DATABASE_URL must point at this machine (got ${host}): the test database is wiped on every run`);
  }
  process.env.DATABASE_URL = testDbUrl;

  const { db } = await import('../../lib/db.ts');
  await db().$executeRawUnsafe('DROP SCHEMA IF EXISTS public CASCADE');
  await db().$executeRawUnsafe('CREATE SCHEMA public');
  const dir = path.resolve('prisma/migrations');
  const migrations = (await readdir(dir, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  for (const m of migrations) {
    const sql = await readFile(path.join(dir, m, 'migration.sql'), 'utf8');
    const statements = sql
      .split(/;\s*$/m)
      .map((s) => s.replace(/^--.*$/gm, '').trim())
      .filter(Boolean);
    for (const stmt of statements) await db().$executeRawUnsafe(stmt);
  }
  return () => db().$disconnect();
}
