import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { db, schema } from '../db/client.js';
import { authenticate } from '../middleware/auth.js';
import { listCollection } from '../services/collection.js';

export async function collectionRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/collection', { preHandler: authenticate }, async (req, reply) => {
    const character = db
      .select()
      .from(schema.characters)
      .where(eq(schema.characters.accountId, req.user.accountId))
      .get();
    if (!character) {
      return reply.code(404).send({ error: { code: 'NO_CHARACTER', message: '尚未创建角色' } });
    }
    const collection = listCollection(character.id);
    return reply.send({ collection });
  });
}
