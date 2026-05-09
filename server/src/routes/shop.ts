import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { BuyRequestSchema, MockTopupRequestSchema } from '@xianxia/shared';
import { db, schema } from '../db/client.js';
import { authenticate } from '../middleware/auth.js';
import { ShopError, buy, getShopState, mockTopup } from '../services/shop.js';

function getCharacter(accountId: number) {
  return db
    .select()
    .from(schema.characters)
    .where(eq(schema.characters.accountId, accountId))
    .get();
}

export async function shopRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/shop', { preHandler: authenticate }, async (req, reply) => {
    const character = getCharacter(req.user.accountId);
    if (!character) {
      return reply.code(404).send({ error: { code: 'NO_CHARACTER', message: '尚未创建角色' } });
    }
    const state = getShopState(character.id);
    return reply.send({ shop: state });
  });

  app.post('/api/shop/mock-topup', { preHandler: authenticate }, async (req, reply) => {
    const parsed = MockTopupRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message ?? '参数错误' },
      });
    }
    const character = getCharacter(req.user.accountId);
    if (!character) {
      return reply.code(404).send({ error: { code: 'NO_CHARACTER', message: '尚未创建角色' } });
    }
    try {
      const result = mockTopup(character.id, parsed.data.tierId);
      return reply.send({ character: result.character });
    } catch (err) {
      if (err instanceof ShopError) {
        return reply.code(err.http).send({ error: { code: err.code, message: err.message } });
      }
      throw err;
    }
  });

  app.post('/api/shop/buy', { preHandler: authenticate }, async (req, reply) => {
    const parsed = BuyRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message ?? '参数错误' },
      });
    }
    const character = getCharacter(req.user.accountId);
    if (!character) {
      return reply.code(404).send({ error: { code: 'NO_CHARACTER', message: '尚未创建角色' } });
    }
    try {
      const result = buy(character.id, parsed.data.sku);
      return reply.send({ character: result.character, granted: result.granted });
    } catch (err) {
      if (err instanceof ShopError) {
        return reply.code(err.http).send({ error: { code: err.code, message: err.message } });
      }
      throw err;
    }
  });
}
