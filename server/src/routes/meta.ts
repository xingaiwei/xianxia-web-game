import type { FastifyInstance } from 'fastify';
import { authenticate } from '../middleware/auth.js';
import { getItemsConfig } from '../config/registry.js';

export async function metaRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/meta/items', { preHandler: authenticate }, async (_req, reply) => {
    return reply.send({ items: getItemsConfig() });
  });
}
