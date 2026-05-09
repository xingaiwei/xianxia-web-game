import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { BATTLE_ACTIONS } from '@xianxia/shared';
import { db, schema } from '../db/client.js';
import { authenticate } from '../middleware/auth.js';
import { BattleError, actBattle, getBattle, startBattle } from '../services/battle.js';

const StartBodySchema = z.object({
  monsterId: z.string().min(1),
});

const ActionBodySchema = z.object({
  action: z.enum(BATTLE_ACTIONS),
});

function getCharacter(accountId: number) {
  return db
    .select()
    .from(schema.characters)
    .where(eq(schema.characters.accountId, accountId))
    .get();
}

export async function battleRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/battle/start', { preHandler: authenticate }, async (req, reply) => {
    const parsed = StartBodySchema.safeParse(req.body);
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
      const snapshot = startBattle(character, parsed.data.monsterId);
      return reply.send({ battle: snapshot });
    } catch (err) {
      if (err instanceof BattleError) {
        return reply.code(err.http).send({ error: { code: err.code, message: err.message } });
      }
      throw err;
    }
  });

  app.get<{ Params: { sessionId: string } }>(
    '/api/battle/:sessionId',
    { preHandler: authenticate },
    async (req, reply) => {
      const character = getCharacter(req.user.accountId);
      if (!character) {
        return reply.code(404).send({ error: { code: 'NO_CHARACTER', message: '尚未创建角色' } });
      }
      try {
        const snapshot = getBattle(req.params.sessionId, character.id);
        return reply.send({ battle: snapshot });
      } catch (err) {
        if (err instanceof BattleError) {
          return reply.code(err.http).send({ error: { code: err.code, message: err.message } });
        }
        throw err;
      }
    },
  );

  app.post<{ Params: { sessionId: string } }>(
    '/api/battle/:sessionId/action',
    { preHandler: authenticate },
    async (req, reply) => {
      const parsed = ActionBodySchema.safeParse(req.body);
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
        const snapshot = actBattle(req.params.sessionId, character.id, parsed.data.action);
        return reply.send({ battle: snapshot });
      } catch (err) {
        if (err instanceof BattleError) {
          return reply.code(err.http).send({ error: { code: err.code, message: err.message } });
        }
        throw err;
      }
    },
  );
}
