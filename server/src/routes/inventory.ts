import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { db, schema } from '../db/client.js';
import { authenticate } from '../middleware/auth.js';
import { loadInventory } from '../services/inventory.js';

export async function inventoryRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/inventory', { preHandler: authenticate }, async (req, reply) => {
    const { accountId } = req.user;
    const character = db
      .select()
      .from(schema.characters)
      .where(eq(schema.characters.accountId, accountId))
      .get();
    if (!character) {
      return reply.code(404).send({
        error: { code: 'NO_CHARACTER', message: '尚未创建角色' },
      });
    }
    const inventory = loadInventory(character.id);
    return reply.send({ inventory });
  });
}
