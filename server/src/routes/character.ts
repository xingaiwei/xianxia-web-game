import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { CharacterCreateSchema, EquipRequestSchema } from '@xianxia/shared';
import { db, schema } from '../db/client.js';
import { authenticate } from '../middleware/auth.js';
import { statsForSect } from '../services/sectStats.js';
import { seedStarterItems } from '../services/inventory.js';
import { CollectionError, equipForCharacter, seedStarterCollection } from '../services/collection.js';
import { computeCharacterView } from '../services/characterStats.js';
import type { CharacterRow } from '../db/schema.js';

export async function characterRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/character/me', { preHandler: authenticate }, async (req, reply) => {
    const { accountId } = req.user;
    const row = db
      .select()
      .from(schema.characters)
      .where(eq(schema.characters.accountId, accountId))
      .get();
    if (!row) {
      return reply.code(404).send({
        error: { code: 'NO_CHARACTER', message: '尚未创建角色' },
      });
    }
    return reply.send({ character: computeCharacterView(row) });
  });

  app.post('/api/character', { preHandler: authenticate }, async (req, reply) => {
    const parsed = CharacterCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message ?? '参数错误' },
      });
    }
    const { name, gender, sect } = parsed.data;
    const { accountId } = req.user;

    const existing = db
      .select()
      .from(schema.characters)
      .where(eq(schema.characters.accountId, accountId))
      .get();
    if (existing) {
      return reply.code(409).send({
        error: { code: 'CHARACTER_EXISTS', message: '已经存在角色，每个账号仅可创建一个' },
      });
    }

    const nameTaken = db
      .select()
      .from(schema.characters)
      .where(eq(schema.characters.name, name))
      .get();
    if (nameTaken) {
      return reply.code(409).send({
        error: { code: 'NAME_TAKEN', message: '此道号已被占用' },
      });
    }

    const stats = statsForSect(sect);
    const now = Date.now();

    let finalRow: CharacterRow;
    try {
      finalRow = db.transaction(() => {
        const inserted = db
          .insert(schema.characters)
          .values({
            accountId,
            name,
            gender,
            sect,
            level: 1,
            exp: 0,
            hp: stats.hpMax,
            hpMax: stats.hpMax,
            mp: stats.mpMax,
            mpMax: stats.mpMax,
            attrAtk: stats.attrAtk,
            attrDef: stats.attrDef,
            attrSpd: stats.attrSpd,
            gold: 0,
            gem: 0,
            createdAt: now,
            updatedAt: now,
          })
          .returning()
          .get();
        seedStarterItems(inserted.id);
        seedStarterCollection(inserted.id);
        // re-read to capture equipped_* set by seedStarterCollection
        const refreshed = db
          .select()
          .from(schema.characters)
          .where(eq(schema.characters.id, inserted.id))
          .get();
        return refreshed ?? inserted;
      });
    } catch (err) {
      app.log.error({ err }, 'create character failed');
      return reply.code(500).send({
        error: { code: 'INTERNAL', message: '创建角色失败，请稍后再试' },
      });
    }

    return reply.code(201).send({ character: computeCharacterView(finalRow) });
  });

  app.post('/api/character/equip', { preHandler: authenticate }, async (req, reply) => {
    const parsed = EquipRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message ?? '参数错误' },
      });
    }
    const character = db
      .select()
      .from(schema.characters)
      .where(eq(schema.characters.accountId, req.user.accountId))
      .get();
    if (!character) {
      return reply.code(404).send({ error: { code: 'NO_CHARACTER', message: '尚未创建角色' } });
    }
    try {
      equipForCharacter(character.id, parsed.data.kind, parsed.data.configId);
    } catch (err) {
      if (err instanceof CollectionError) {
        return reply.code(err.http).send({ error: { code: err.code, message: err.message } });
      }
      throw err;
    }
    const after = db
      .select()
      .from(schema.characters)
      .where(eq(schema.characters.id, character.id))
      .get();
    if (!after) {
      return reply.code(500).send({ error: { code: 'INTERNAL', message: '装备失败' } });
    }
    return reply.send({ character: computeCharacterView(after) });
  });
}
