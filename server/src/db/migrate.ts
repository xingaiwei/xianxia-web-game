import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { db, sqlite } from './client.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const migrationsFolder = resolve(__dirname, '../../drizzle');

migrate(db, { migrationsFolder });
sqlite.close();
console.log('[db] migrations applied');
