import { z } from 'zod';

export const ITEM_RARITIES = ['common', 'fine', 'rare', 'epic', 'legend'] as const;
export type ItemRarity = (typeof ITEM_RARITIES)[number];

export const ITEM_CATEGORIES = [
  'consumable',
  'material',
  'quest',
  'equipment',
  'misc',
] as const;
export type ItemCategory = (typeof ITEM_CATEGORIES)[number];

export const ItemConfigSchema = z.object({
  id: z.string().regex(/^[a-z0-9_]+$/, 'item id 只能包含小写字母/数字/下划线'),
  name: z.string().min(1).max(20),
  category: z.enum(ITEM_CATEGORIES),
  rarity: z.enum(ITEM_RARITIES),
  stackMax: z.number().int().min(1).max(9999),
  description: z.string().max(120).default(''),
  starterQty: z.number().int().min(0).max(99).default(0),
});
export type ItemConfig = z.infer<typeof ItemConfigSchema>;

export const ItemConfigListSchema = z.array(ItemConfigSchema).superRefine((items, ctx) => {
  const seen = new Set<string>();
  for (const it of items) {
    if (seen.has(it.id)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `重复的 item id: ${it.id}`,
        path: [],
      });
    }
    seen.add(it.id);
  }
});

export const InventorySlotSchema = z.object({
  slot: z.number().int().min(0).max(29),
  itemId: z.string(),
  quantity: z.number().int().min(1),
});
export type InventorySlot = z.infer<typeof InventorySlotSchema>;

export const InventorySchema = z.object({
  capacity: z.number().int(),
  slots: z.array(InventorySlotSchema),
});
export type Inventory = z.infer<typeof InventorySchema>;
