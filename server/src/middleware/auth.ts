import type { FastifyReply, FastifyRequest } from 'fastify';

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: { accountId: number; email: string };
    user: { accountId: number; email: string };
  }
}

export async function authenticate(req: FastifyRequest, reply: FastifyReply): Promise<void> {
  try {
    await req.jwtVerify();
  } catch {
    reply.code(401).send({
      error: { code: 'UNAUTHORIZED', message: '请先登录' },
    });
  }
}
