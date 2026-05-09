import { z } from 'zod';

export const NpcConfigSchema = z.object({
  id: z.string().regex(/^[a-z0-9_]+$/, 'npc id 只能包含小写字母/数字/下划线'),
  name: z.string().min(1).max(20),
  title: z.string().max(40).default(''),
  description: z.string().max(200).default(''),
  questIds: z.array(z.string()).default([]),
});
export type NpcConfig = z.infer<typeof NpcConfigSchema>;

export const NpcConfigListSchema = z.array(NpcConfigSchema).superRefine((list, ctx) => {
  const seen = new Set<string>();
  for (const n of list) {
    if (seen.has(n.id)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `重复的 npc id: ${n.id}`,
        path: [],
      });
    }
    seen.add(n.id);
  }
});
