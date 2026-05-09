import { z } from 'zod';
import { ITEM_RARITIES } from './item.js';

export const OutfitConfigSchema = z.object({
  id: z.string().regex(/^[a-z0-9_]+$/, 'outfit id 仅小写字母/数字/下划线'),
  name: z.string().min(1).max(20),
  rarity: z.enum(ITEM_RARITIES),
  description: z.string().max(120).default(''),
  atkBonus: z.number().int().min(0).max(99).default(0),
  defBonus: z.number().int().min(0).max(99).default(0),
  spdBonus: z.number().int().min(0).max(99).default(0),
  /** 角色创建时是否默认拥有 + 默认装备 */
  starter: z.boolean().default(false),
});
export type OutfitConfig = z.infer<typeof OutfitConfigSchema>;

export const OutfitConfigListSchema = z.array(OutfitConfigSchema).superRefine((list, ctx) => {
  const seen = new Set<string>();
  let starterCount = 0;
  for (const o of list) {
    if (seen.has(o.id)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: `重复的 outfit id: ${o.id}`, path: [] });
    }
    seen.add(o.id);
    if (o.starter) starterCount += 1;
  }
  if (starterCount !== 1) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `必须恰有 1 个 starter:true 的时装（当前 ${starterCount} 个）`,
      path: [],
    });
  }
});
