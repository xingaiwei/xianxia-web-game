import { z } from 'zod';
import { BattleSnapshotSchema } from '@xianxia/shared';
import type { BattleAction, BattleSnapshot } from '@xianxia/shared';
import { apiRequest } from './client';

const Envelope = z.object({ battle: BattleSnapshotSchema });

export async function startBattle(monsterId: string): Promise<BattleSnapshot> {
  const data = await apiRequest<unknown>('POST', '/api/battle/start', { body: { monsterId } });
  return Envelope.parse(data).battle;
}

export async function getBattle(sessionId: string): Promise<BattleSnapshot> {
  const data = await apiRequest<unknown>('GET', `/api/battle/${sessionId}`);
  return Envelope.parse(data).battle;
}

export async function actBattle(
  sessionId: string,
  action: BattleAction,
): Promise<BattleSnapshot> {
  const data = await apiRequest<unknown>('POST', `/api/battle/${sessionId}/action`, {
    body: { action },
  });
  return Envelope.parse(data).battle;
}
