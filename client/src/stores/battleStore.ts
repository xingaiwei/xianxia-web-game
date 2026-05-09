import { create } from 'zustand';
import type { BattleAction, BattleSnapshot } from '@xianxia/shared';
import { ApiError } from '../api/client';
import { actBattle, getBattle, startBattle } from '../api/battle';

type Status = 'idle' | 'loading' | 'ready' | 'error';

interface BattleStoreState {
  snapshot: BattleSnapshot | null;
  status: Status;
  errorMessage: string | null;
  start: (monsterId: string) => Promise<BattleSnapshot>;
  hydrate: (sessionId: string) => Promise<void>;
  act: (action: BattleAction) => Promise<void>;
  clear: () => void;
}

export const useBattleStore = create<BattleStoreState>((set, get) => ({
  snapshot: null,
  status: 'idle',
  errorMessage: null,

  start: async (monsterId) => {
    set({ status: 'loading', errorMessage: null });
    try {
      const snapshot = await startBattle(monsterId);
      set({ snapshot, status: 'ready' });
      return snapshot;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '开始战斗失败';
      set({ status: 'error', errorMessage: msg });
      throw err;
    }
  },

  hydrate: async (sessionId) => {
    set({ status: 'loading', errorMessage: null });
    try {
      const snapshot = await getBattle(sessionId);
      set({ snapshot, status: 'ready' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '加载战斗失败';
      set({ status: 'error', errorMessage: msg });
    }
  },

  act: async (action) => {
    const cur = get().snapshot;
    if (!cur) return;
    set({ status: 'loading', errorMessage: null });
    try {
      const snapshot = await actBattle(cur.sessionId, action);
      set({ snapshot, status: 'ready' });
    } catch (err) {
      // MP 不足等错误，保持当前 snapshot
      const msg = err instanceof ApiError ? err.message : err instanceof Error ? err.message : '动作失败';
      set({ status: 'ready', errorMessage: msg });
    }
  },

  clear: () => set({ snapshot: null, status: 'idle', errorMessage: null }),
}));
