import { z } from 'zod';
import { CharacterSchema, CollectionSchema } from '@xianxia/shared';
import type { Character, Collection, CollectionKind } from '@xianxia/shared';
import { apiRequest } from './client';

const ListEnv = z.object({ collection: CollectionSchema });
const CharEnv = z.object({ character: CharacterSchema });

export async function fetchCollection(): Promise<Collection> {
  const data = await apiRequest<unknown>('GET', '/api/collection');
  return ListEnv.parse(data).collection;
}

export async function equipItem(
  kind: CollectionKind,
  configId: string | null,
): Promise<Character> {
  const data = await apiRequest<unknown>('POST', '/api/character/equip', {
    body: { kind, configId },
  });
  return CharEnv.parse(data).character;
}
