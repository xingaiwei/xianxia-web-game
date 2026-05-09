import { create } from 'zustand';
import type { ItemConfig } from '@xianxia/shared';
import { fetchItemsConfig } from '../api/meta';

type Status = 'idle' | 'loading' | 'ready' | 'error';

interface ConfigState {
  items: Map<string, ItemConfig>;
  status: Status;
  errorMessage: string | null;
  loadAll: () => Promise<void>;
  reset: () => void;
}

export const useConfigStore = create<ConfigState>((set) => ({
  items: new Map(),
  status: 'idle',
  errorMessage: null,

  loadAll: async () => {
    set({ status: 'loading', errorMessage: null });
    try {
      const list = await fetchItemsConfig();
      const map = new Map<string, ItemConfig>();
      for (const it of list) map.set(it.id, it);
      set({ items: map, status: 'ready' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '加载配置失败';
      set({ status: 'error', errorMessage: msg });
    }
  },

  reset: () => set({ items: new Map(), status: 'idle', errorMessage: null }),
}));
