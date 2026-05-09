import { create } from 'zustand';
import type { ShopState } from '@xianxia/shared';
import { buyItem, fetchShop, mockTopup } from '../api/shop';
import { useCharacterStore } from './characterStore';
import { useCollectionStore } from './collectionStore';

type Status = 'idle' | 'loading' | 'ready' | 'error';

interface ShopStoreState {
  shop: ShopState | null;
  status: Status;
  errorMessage: string | null;
  refresh: () => Promise<void>;
  topup: (tierId: string) => Promise<void>;
  buy: (sku: string) => Promise<void>;
  reset: () => void;
}

export const useShopStore = create<ShopStoreState>((set) => ({
  shop: null,
  status: 'idle',
  errorMessage: null,

  refresh: async () => {
    set({ status: 'loading', errorMessage: null });
    try {
      const shop = await fetchShop();
      set({ shop, status: 'ready' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '加载商城失败';
      set({ status: 'error', errorMessage: msg });
    }
  },

  topup: async (tierId) => {
    const character = await mockTopup(tierId);
    useCharacterStore.setState({ character, status: 'ready' });
    // 充值不动收藏，但 shop 不变；只刷 character 即可
  },

  buy: async (sku) => {
    const character = await buyItem(sku);
    useCharacterStore.setState({ character, status: 'ready' });
    // collection 与 shop 都受影响：拥有标记需更新
    const [shop] = await Promise.all([
      fetchShop(),
      useCollectionStore.getState().refresh(),
    ]);
    set({ shop });
  },

  reset: () => set({ shop: null, status: 'idle', errorMessage: null }),
}));
