import { create } from 'zustand';
import type { Collection, CollectionKind } from '@xianxia/shared';
import { equipItem, fetchCollection } from '../api/collection';
import { useCharacterStore } from './characterStore';

type Status = 'idle' | 'loading' | 'ready' | 'error';

interface CollectionState {
  collection: Collection | null;
  status: Status;
  errorMessage: string | null;
  refresh: () => Promise<void>;
  equip: (kind: CollectionKind, configId: string | null) => Promise<void>;
  reset: () => void;
}

export const useCollectionStore = create<CollectionState>((set) => ({
  collection: null,
  status: 'idle',
  errorMessage: null,

  refresh: async () => {
    set({ status: 'loading', errorMessage: null });
    try {
      const collection = await fetchCollection();
      set({ collection, status: 'ready' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '加载收藏品失败';
      set({ status: 'error', errorMessage: msg });
    }
  },

  equip: async (kind, configId) => {
    const character = await equipItem(kind, configId);
    // 用最新角色覆盖 characterStore（HUD 立即响应）
    useCharacterStore.setState({ character, status: 'ready' });
    // 重读 collection 让 owned/equipped 标记同步
    const collection = await fetchCollection();
    set({ collection });
  },

  reset: () => set({ collection: null, status: 'idle', errorMessage: null }),
}));
