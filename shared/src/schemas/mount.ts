import { z } from 'zod';
import { ITEM_RARITIES } from './item.js';

export const MountConfigSchema = z.object({
  id: z.string().regex(/^[a-z0-9_]+$/, 'mount id 仅小写字母/数字/下划线'),
  name: z.string().min(1).max(20),
  rarity: z.enum(ITEM_RARITIES),
  description: z.string().max(120).default(''),
  spdBonus: z.number().int().min(0).max(99).default(0),
  starter: z.boolean().default(false),
});
export type MountConfig = z.infer<typeof MountConfigSchema>;

export const MountConfigListSchema = z.array(MountConfigSchema).superRefine((list, ctx) => {
  const seen = new Set<string>();
  let starterCount = 0;
  for (const m of list) {
    if (seen.has(m.id)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: `重复的 mount id: ${m.id}`, path: [] });
    }
    seen.add(m.id);
    if (m.starter) starterCount += 1;
  }
  if (starterCount !== 1) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `必须恰有 1 个 starter:true 的坐骑（当前 ${starterCount} 个）`,
      path: [],
    });
  }
});
