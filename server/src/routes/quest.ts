import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { db, schema } from '../db/client.js';
import { authenticate } from '../middleware/auth.js';
import {
  QuestServiceError,
  acceptQuestForCharacter,
  buildDialogue,
  listQuestsForCharacter,
  submitQuestForCharacter,
} from '../services/quest.js';

function getCharacter(accountId: number) {
  return db
    .select()
    .from(schema.characters)
    .where(eq(schema.characters.accountId, accountId))
    .get();
}

export async function questRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/quests', { preHandler: authenticate }, async (req, reply) => {
    const character = getCharacter(req.user.accountId);
    if (!character) {
      return reply.code(404).send({ error: { code: 'NO_CHARACTER', message: '尚未创建角色' } });
    }
    const quests = listQuestsForCharacter(character.id);
    return reply.send({ quests });
  });

  app.post<{ Params: { questId: string } }>(
    '/api/quest/:questId/accept',
    { preHandler: authenticate },
    async (req, reply) => {
      const character = getCharacter(req.user.accountId);
      if (!character) {
        return reply.code(404).send({ error: { code: 'NO_CHARACTER', message: '尚未创建角色' } });
      }
      try {
        const snapshot = acceptQuestForCharacter(
          character.id,
          character.level,
          req.params.questId,
        );
        return reply.send({ quest: snapshot });
      } catch (err) {
        if (err instanceof QuestServiceError) {
          return reply.code(err.http).send({ error: { code: err.code, message: err.message } });
        }
        throw err;
      }
    },
  );

  app.post<{ Params: { questId: string } }>(
    '/api/quest/:questId/submit',
    { preHandler: authenticate },
    async (req, reply) => {
      const character = getCharacter(req.user.accountId);
      if (!character) {
        return reply.code(404).send({ error: { code: 'NO_CHARACTER', message: '尚未创建角色' } });
      }
      try {
        const result = submitQuestForCharacter(character.id, req.params.questId);
        return reply.send({
          quest: result.snapshot,
          granted: result.granted,
          reward: result.reward,
        });
      } catch (err) {
        if (err instanceof QuestServiceError) {
          return reply.code(err.http).send({ error: { code: err.code, message: err.message } });
        }
        throw err;
      }
    },
  );
}

export async function npcRoutes(app: FastifyInstance): Promise<void> {
  app.get<{ Params: { npcId: string } }>(
    '/api/npc/:npcId/dialogue',
    { preHandler: authenticate },
    async (req, reply) => {
      const character = getCharacter(req.user.accountId);
      if (!character) {
        return reply.code(404).send({ error: { code: 'NO_CHARACTER', message: '尚未创建角色' } });
      }
      try {
        const dialogue = buildDialogue(req.params.npcId, character.id);
        return reply.send({ dialogue });
      } catch (err) {
        if (err instanceof QuestServiceError) {
          return reply.code(err.http).send({ error: { code: err.code, message: err.message } });
        }
        throw err;
      }
    },
  );
}
