import { create } from 'zustand';
import type { Inventory } from '@xianxia/shared';
import { fetchInventory } from '../api/inventory';

type Status = 'idle' | 'loading' | 'ready' | 'error';

interface InventoryState {
  inventory: Inventory | null;
  status: Status;
  errorMessage: string | null;
  refresh: () => Promise<void>;
  reset: () => void;
}

export const useInventoryStore = create<InventoryState>((set) => ({
  inventory: null,
  status: 'idle',
  errorMessage: null,

  refresh: async () => {
    set({ status: 'loading', errorMessage: null });
    try {
      const inventory = await fetchInventory();
      set({ inventory, status: 'ready' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '加载背包失败';
      set({ status: 'error', errorMessage: msg });
    }
  },

  reset: () => set({ inventory: null, status: 'idle', errorMessage: null }),
}));
