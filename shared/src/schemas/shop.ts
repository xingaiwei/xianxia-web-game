import { z } from 'zod';
import { COLLECTION_KINDS } from './collection.js';

export const SHOP_CURRENCIES = ['gem', 'gold'] as const;
export type ShopCurrency = (typeof SHOP_CURRENCIES)[number];

export const SkuConfigSchema = z.object({
  sku: z.string().regex(/^[a-z0-9_]+$/, 'sku 仅小写字母/数字/下划线'),
  kind: z.enum(COLLECTION_KINDS),
  configId: z.string(),
  currency: z.enum(SHOP_CURRENCIES),
  price: z.number().int().min(1).max(99999),
  description: z.string().max(120).default(''),
  tag: z.string().max(8).default(''),
});
export type SkuConfig = z.infer<typeof SkuConfigSchema>;

export const SkuConfigListSchema = z.array(SkuConfigSchema).superRefine((list, ctx) => {
  const seen = new Set<string>();
  for (const s of list) {
    if (seen.has(s.sku)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: `重复的 sku: ${s.sku}`, path: [] });
    }
    seen.add(s.sku);
  }
});

/** Server response: SKU + 该角色当前拥有标记。 */
export const ShopOfferingSchema = z.object({
  sku: SkuConfigSchema,
  /** 关联 outfit/mount/pet 的展示用快照（前端不必再去 collection 找） */
  display: z.object({
    name: z.string(),
    rarity: z.string(),
    description: z.string(),
  }),
  owned: z.boolean(),
});
export type ShopOffering = z.infer<typeof ShopOfferingSchema>;

export const TopupTierSchema = z.object({
  id: z.string(),
  rmbLabel: z.string(),
  gem: z.number().int().min(1),
  bonus: z.number().int().min(0).default(0),
});
export type TopupTier = z.infer<typeof TopupTierSchema>;

export const ShopStateSchema = z.object({
  offerings: z.array(ShopOfferingSchema),
  topupTiers: z.array(TopupTierSchema),
});
export type ShopState = z.infer<typeof ShopStateSchema>;

export const MockTopupRequestSchema = z.object({
  tierId: z.string().min(1),
});
export type MockTopupRequest = z.infer<typeof MockTopupRequestSchema>;

export const BuyRequestSchema = z.object({
  sku: z.string().min(1),
});
export type BuyRequest = z.infer<typeof BuyRequestSchema>;
