import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { db } from './client.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export function runMigrations(): void {
  const migrationsFolder = resolve(__dirname, '../../drizzle');
  if (!existsSync(migrationsFolder)) {
    console.warn('[db] no migrations folder; run `pnpm --filter @xianxia/server db:generate` first');
    return;
  }
  migrate(db, { migrationsFolder });
  console.log('[db] migrations applied');
}
