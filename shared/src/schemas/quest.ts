import { z } from 'zod';

export const QUEST_STATUSES = ['available', 'in_progress', 'completed', 'rewarded'] as const;
export type QuestStatus = (typeof QUEST_STATUSES)[number];

export const QuestStepSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('talk'),
    npcId: z.string(),
    text: z.string().max(200).default(''),
  }),
  z.object({
    type: z.literal('kill'),
    monsterId: z.string(),
    count: z.number().int().min(1).max(99),
  }),
]);
export type QuestStep = z.infer<typeof QuestStepSchema>;

export const QuestRewardItemSchema = z.object({
  itemId: z.string(),
  quantity: z.number().int().min(1).max(99),
});
export type QuestRewardItem = z.infer<typeof QuestRewardItemSchema>;

export const QuestRewardSchema = z.object({
  exp: z.number().int().min(0),
  gold: z.number().int().min(0),
  items: z.array(QuestRewardItemSchema).default([]),
});
export type QuestReward = z.infer<typeof QuestRewardSchema>;

export const QuestConfigSchema = z.object({
  id: z.string().regex(/^[A-Z][A-Za-z0-9_]+$/, 'quest id 必须大写字母开头，仅含字母/数字/下划线'),
  name: z.string().min(1).max(40),
  description: z.string().max(200).default(''),
  giverNpcId: z.string(),
  submitNpcId: z.string(),
  prerequisites: z
    .object({
      minLevel: z.number().int().min(1).max(99).default(1),
    })
    .default({ minLevel: 1 }),
  steps: z.array(QuestStepSchema).min(1),
  rewards: QuestRewardSchema,
});
export type QuestConfig = z.infer<typeof QuestConfigSchema>;

export const QuestConfigListSchema = z.array(QuestConfigSchema).superRefine((list, ctx) => {
  const seen = new Set<string>();
  for (const q of list) {
    if (seen.has(q.id)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `重复的 quest id: ${q.id}`,
        path: [],
      });
    }
    seen.add(q.id);
  }
});

export const QuestProgressSchema = z.object({
  questId: z.string(),
  status: z.enum(QUEST_STATUSES),
  stepIndex: z.number().int().min(0),
  counter: z.number().int().min(0),
});
export type QuestProgress = z.infer<typeof QuestProgressSchema>;

/** API: a quest plus its progress (from current character's perspective). */
export const QuestSnapshotSchema = z.object({
  config: QuestConfigSchema,
  progress: QuestProgressSchema,
});
export type QuestSnapshot = z.infer<typeof QuestSnapshotSchema>;

/** Dialogue offered by an NPC for a single quest. */
export const NpcQuestOfferSchema = z.object({
  questId: z.string(),
  questName: z.string(),
  /** what the NPC currently can do for this quest given current progress */
  kind: z.enum(['accept', 'progress', 'submit', 'rewarded']),
  /** prose to show the player */
  text: z.string(),
  /** counter / total when kind=='progress' (kill step) */
  progress: z
    .object({
      stepKind: z.enum(['talk', 'kill']),
      counter: z.number().int().min(0),
      goal: z.number().int().min(0),
      monsterId: z.string().optional(),
    })
    .nullable()
    .default(null),
});
export type NpcQuestOffer = z.infer<typeof NpcQuestOfferSchema>;

export const NpcDialogueSchema = z.object({
  npcId: z.string(),
  npcName: z.string(),
  greeting: z.string(),
  offers: z.array(NpcQuestOfferSchema),
});
export type NpcDialogue = z.infer<typeof NpcDialogueSchema>;
