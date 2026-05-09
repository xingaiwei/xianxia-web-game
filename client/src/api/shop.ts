import { z } from 'zod';
import { CharacterSchema, ShopStateSchema } from '@xianxia/shared';
import type { Character, ShopState } from '@xianxia/shared';
import { apiRequest } from './client';

const ShopEnv = z.object({ shop: ShopStateSchema });
const CharEnv = z.object({ character: CharacterSchema });
const BuyEnv = z.object({
  character: CharacterSchema,
  granted: z
    .object({ kind: z.string(), configId: z.string() })
    .nullable(),
});

export async function fetchShop(): Promise<ShopState> {
  const data = await apiRequest<unknown>('GET', '/api/shop');
  return ShopEnv.parse(data).shop;
}

export async function mockTopup(tierId: string): Promise<Character> {
  const data = await apiRequest<unknown>('POST', '/api/shop/mock-topup', {
    body: { tierId },
  });
  return CharEnv.parse(data).character;
}

export async function buyItem(sku: string): Promise<Character> {
  const data = await apiRequest<unknown>('POST', '/api/shop/buy', { body: { sku } });
  return BuyEnv.parse(data).character;
}
