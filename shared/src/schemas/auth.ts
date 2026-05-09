import { z } from 'zod';

export const AuthRequestSchema = z.object({
  email: z.string().email('请输入合法的邮箱'),
  password: z.string().min(6, '密码至少 6 位').max(64, '密码不超过 64 位'),
});
export type AuthRequest = z.infer<typeof AuthRequestSchema>;

export const AuthResponseSchema = z.object({
  token: z.string(),
  accountId: z.number().int(),
  email: z.string().email(),
  hasCharacter: z.boolean(),
});
export type AuthResponse = z.infer<typeof AuthResponseSchema>;
