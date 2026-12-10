// Prisma CLI settings (migrations, generate). The app itself connects in lib/db.ts.
import { existsSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

// Next.js reads .env.local by itself; the Prisma CLI doesn't, so load it here when present.
if (existsSync('.env.local')) process.loadEnvFile('.env.local');

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Migrations need the direct (unpooled) connection. `prisma generate` needs no database.
  datasource: { url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? '' },
});
