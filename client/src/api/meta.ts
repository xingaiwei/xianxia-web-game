import { z } from 'zod';
import { ItemConfigSchema } from '@xianxia/shared';
import type { ItemConfig } from '@xianxia/shared';
import { apiRequest } from './client';

const ItemsEnvelope = z.object({ items: z.array(ItemConfigSchema) });

export async function fetchItemsConfig(): Promise<ItemConfig[]> {
  const data = await apiRequest<unknown>('GET', '/api/meta/items');
  return ItemsEnvelope.parse(data).items;
}
