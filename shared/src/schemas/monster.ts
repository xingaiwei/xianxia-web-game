import { z } from 'zod';

export const MonsterConfigSchema = z.object({
  id: z.string().regex(/^[a-z0-9_]+$/, 'monster id 只能包含小写字母/数字/下划线'),
  name: z.string().min(1).max(20),
  level: z.number().int().min(1).max(99),
  hpMax: z.number().int().min(1),
  atk: z.number().int().min(0),
  def: z.number().int().min(0),
  expReward: z.number().int().min(0),
  goldReward: z.number().int().min(0),
  description: z.string().max(120).default(''),
});
export type MonsterConfig = z.infer<typeof MonsterConfigSchema>;

export const MonsterConfigListSchema = z.array(MonsterConfigSchema).superRefine((list, ctx) => {
  const seen = new Set<string>();
  for (const m of list) {
    if (seen.has(m.id)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `重复的 monster id: ${m.id}`,
        path: [],
      });
    }
    seen.add(m.id);
  }
});
