import { AuthResponseSchema } from '@xianxia/shared';
import type { AuthRequest, AuthResponse } from '@xianxia/shared';
import { apiRequest } from './client';

export async function register(body: AuthRequest): Promise<AuthResponse> {
  const data = await apiRequest<unknown>('POST', '/api/auth/register', { body });
  return AuthResponseSchema.parse(data);
}

export async function login(body: AuthRequest): Promise<AuthResponse> {
  const data = await apiRequest<unknown>('POST', '/api/auth/login', { body });
  return AuthResponseSchema.parse(data);
}
