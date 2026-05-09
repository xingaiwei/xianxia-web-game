import { z } from 'zod';
import { NpcDialogueSchema, QuestRewardSchema, QuestSnapshotSchema } from '@xianxia/shared';
import type { NpcDialogue, QuestReward, QuestSnapshot } from '@xianxia/shared';
import { apiRequest } from './client';

const ListEnv = z.object({ quests: z.array(QuestSnapshotSchema) });
const SnapshotEnv = z.object({ quest: QuestSnapshotSchema });
const SubmitEnv = z.object({
  quest: QuestSnapshotSchema,
  granted: z.boolean(),
  reward: QuestRewardSchema.nullable(),
});
const DialogueEnv = z.object({ dialogue: NpcDialogueSchema });

export async function fetchQuests(): Promise<QuestSnapshot[]> {
  const data = await apiRequest<unknown>('GET', '/api/quests');
  return ListEnv.parse(data).quests;
}

export async function acceptQuest(questId: string): Promise<QuestSnapshot> {
  const data = await apiRequest<unknown>('POST', `/api/quest/${questId}/accept`);
  return SnapshotEnv.parse(data).quest;
}

export async function submitQuest(
  questId: string,
): Promise<{ snapshot: QuestSnapshot; granted: boolean; reward: QuestReward | null }> {
  const data = await apiRequest<unknown>('POST', `/api/quest/${questId}/submit`);
  const parsed = SubmitEnv.parse(data);
  return { snapshot: parsed.quest, granted: parsed.granted, reward: parsed.reward };
}

export async function fetchDialogue(npcId: string): Promise<NpcDialogue> {
  const data = await apiRequest<unknown>('GET', `/api/npc/${npcId}/dialogue`);
  return DialogueEnv.parse(data).dialogue;
}
