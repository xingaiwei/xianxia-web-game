import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { AuthRequestSchema } from '@xianxia/shared';
import { db, schema } from '../db/client.js';

export async function authRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/auth/register', async (req, reply) => {
    const parsed = AuthRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message ?? '参数错误' },
      });
    }
    const { email, password } = parsed.data;

    const existing = db.select().from(schema.accounts).where(eq(schema.accounts.email, email)).get();
    if (existing) {
      return reply.code(409).send({
        error: { code: 'EMAIL_TAKEN', message: '该邮箱已被注册' },
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const now = Date.now();
    const inserted = db
      .insert(schema.accounts)
      .values({ email, passwordHash, createdAt: now })
      .returning()
      .get();

    const token = app.jwt.sign({ accountId: inserted.id, email: inserted.email });
    return reply.send({
      token,
      accountId: inserted.id,
      email: inserted.email,
      hasCharacter: false,
    });
  });

  app.post('/api/auth/login', async (req, reply) => {
    const parsed = AuthRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message ?? '参数错误' },
      });
    }
    const { email, password } = parsed.data;

    const account = db.select().from(schema.accounts).where(eq(schema.accounts.email, email)).get();
    if (!account) {
      return reply.code(401).send({
        error: { code: 'INVALID_CREDENTIALS', message: '邮箱或密码错误' },
      });
    }
    const ok = await bcrypt.compare(password, account.passwordHash);
    if (!ok) {
      return reply.code(401).send({
        error: { code: 'INVALID_CREDENTIALS', message: '邮箱或密码错误' },
      });
    }

    const character = db
      .select()
      .from(schema.characters)
      .where(eq(schema.characters.accountId, account.id))
      .get();

    const token = app.jwt.sign({ accountId: account.id, email: account.email });
    return reply.send({
      token,
      accountId: account.id,
      email: account.email,
      hasCharacter: Boolean(character),
    });
  });
}
