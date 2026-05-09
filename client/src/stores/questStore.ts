import { create } from 'zustand';
import type { QuestReward, QuestSnapshot } from '@xianxia/shared';
import { acceptQuest, fetchQuests, submitQuest } from '../api/quest';

type Status = 'idle' | 'loading' | 'ready' | 'error';

interface QuestState {
  quests: QuestSnapshot[];
  status: Status;
  errorMessage: string | null;
  refresh: () => Promise<void>;
  accept: (questId: string) => Promise<QuestSnapshot>;
  submit: (questId: string) => Promise<{ snapshot: QuestSnapshot; granted: boolean; reward: QuestReward | null }>;
  reset: () => void;
}

export const useQuestStore = create<QuestState>((set, get) => ({
  quests: [],
  status: 'idle',
  errorMessage: null,

  refresh: async () => {
    set({ status: 'loading', errorMessage: null });
    try {
      const quests = await fetchQuests();
      set({ quests, status: 'ready' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '加载任务失败';
      set({ status: 'error', errorMessage: msg });
    }
  },

  accept: async (questId) => {
    const snapshot = await acceptQuest(questId);
    const next = get().quests.map((q) => (q.config.id === questId ? snapshot : q));
    set({ quests: next });
    return snapshot;
  },

  submit: async (questId) => {
    const result = await submitQuest(questId);
    const next = get().quests.map((q) => (q.config.id === questId ? result.snapshot : q));
    set({ quests: next });
    return result;
  },

  reset: () => set({ quests: [], status: 'idle', errorMessage: null }),
}));
