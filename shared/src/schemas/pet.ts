import { z } from 'zod';
import { ITEM_RARITIES } from './item.js';

export const PetConfigSchema = z.object({
  id: z.string().regex(/^[a-z0-9_]+$/, 'pet id 仅小写字母/数字/下划线'),
  name: z.string().min(1).max(20),
  rarity: z.enum(ITEM_RARITIES),
  description: z.string().max(120).default(''),
  /** 战斗中玩家普攻/技能后追加的固定伤害（无视防御）；无被动技能 */
  petDamage: z.number().int().min(0).max(99).default(0),
  starter: z.boolean().default(false),
});
export type PetConfig = z.infer<typeof PetConfigSchema>;

export const PetConfigListSchema = z.array(PetConfigSchema).superRefine((list, ctx) => {
  const seen = new Set<string>();
  let starterCount = 0;
  for (const p of list) {
    if (seen.has(p.id)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: `重复的 pet id: ${p.id}`, path: [] });
    }
    seen.add(p.id);
    if (p.starter) starterCount += 1;
  }
  if (starterCount !== 1) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `必须恰有 1 个 starter:true 的宠物（当前 ${starterCount} 个）`,
      path: [],
    });
  }
});
