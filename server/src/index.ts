import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import Fastify from 'fastify';
import { runMigrations } from './db/runMigrations.js';
import { configRegistry, ConfigLoadError } from './config/loader.js';
import { registerAllConfigs, validateShopReferences } from './config/registry.js';
import { authRoutes } from './routes/auth.js';
import { battleRoutes } from './routes/battle.js';
import { characterRoutes } from './routes/character.js';
import { collectionRoutes } from './routes/collection.js';
import { inventoryRoutes } from './routes/inventory.js';
import { metaRoutes } from './routes/meta.js';
import { npcRoutes, questRoutes } from './routes/quest.js';
import { shopRoutes } from './routes/shop.js';

const PORT = Number(process.env.PORT ?? 3101);
const HOST = process.env.HOST ?? '127.0.0.1';
const JWT_SECRET = process.env.JWT_SECRET ?? 'dev-secret-change-me';

async function main(): Promise<void> {
  runMigrations();

  registerAllConfigs();
  try {
    configRegistry.loadAll();
    validateShopReferences();
  } catch (err) {
    if (err instanceof ConfigLoadError) {
      console.error(err.message);
    } else {
      console.error('配置加载失败：', err instanceof Error ? err.message : err);
    }
    process.exit(1);
  }
  console.log('[config] all configs loaded');

  const app = Fastify({ logger: true });

  await app.register(cors, {
    origin: [
      'http://localhost:5174',
      'http://127.0.0.1:5174',
      'http://localhost:5173',
      'http://127.0.0.1:5173',
    ],
    credentials: true,
  });

  await app.register(jwt, { secret: JWT_SECRET });

  app.get('/api/health', async () => ({ ok: true, ts: Date.now() }));

  await app.register(authRoutes);
  await app.register(characterRoutes);
  await app.register(inventoryRoutes);
  await app.register(metaRoutes);
  await app.register(battleRoutes);
  await app.register(questRoutes);
  await app.register(npcRoutes);
  await app.register(collectionRoutes);
  await app.register(shopRoutes);

  try {
    await app.listen({ port: PORT, host: HOST });
    app.log.info(`server ready at http://${HOST}:${PORT}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

void main();
