// One shared Prisma client for the app (Postgres on Neon, via the node-postgres adapter).
// DATABASE_URL is Neon's pooled connection string; see .env.example.
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client.ts';

function create() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is not set (see .env.example)');
  return new PrismaClient({
    // Neon's strings say sslmode=require, which node-postgres already treats as verify-full (checks the
    // certificate). Say so explicitly: same security, and no warning about the meaning changing later.
    adapter: new PrismaPg({ connectionString: connectionString.replace(/([?&]sslmode=)require\b/, '$1verify-full') }),
    // A big upload batch finishes many photos at once; let short transactions queue for a free
    // connection instead of failing after the default 2 seconds.
    transactionOptions: { maxWait: 15_000 },
  });
}

// In development, Next.js reloads modules on every change; keep one client so connections don't pile up.
const g = globalThis as unknown as { nowakiDb?: PrismaClient };

export function db(): PrismaClient {
  return (g.nowakiDb ??= create());
}
