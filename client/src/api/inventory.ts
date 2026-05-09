import { z } from 'zod';
import { InventorySchema } from '@xianxia/shared';
import type { Inventory } from '@xianxia/shared';
import { apiRequest } from './client';

const InventoryEnvelope = z.object({ inventory: InventorySchema });

export async function fetchInventory(): Promise<Inventory> {
  const data = await apiRequest<unknown>('GET', '/api/inventory');
  return InventoryEnvelope.parse(data).inventory;
}
