import { create } from 'zustand';
import type { Character, CharacterCreate } from '@xianxia/shared';
import { CharacterSchema } from '@xianxia/shared';
import { z } from 'zod';
import { ApiError, apiRequest } from '../api/client';

const CharacterEnvelope = z.object({ character: CharacterSchema });

export type CharacterFetchStatus = 'idle' | 'loading' | 'ready' | 'absent' | 'error';

interface CharacterState {
  character: Character | null;
  status: CharacterFetchStatus;
  errorMessage: string | null;
  refresh: () => Promise<void>;
  create: (input: CharacterCreate) => Promise<void>;
  reset: () => void;
}

export const useCharacterStore = create<CharacterState>((set) => ({
  character: null,
  status: 'idle',
  errorMessage: null,

  refresh: async () => {
    set({ status: 'loading', errorMessage: null });
    try {
      const data = await apiRequest<unknown>('GET', '/api/character/me');
      const parsed = CharacterEnvelope.parse(data);
      set({ character: parsed.character, status: 'ready' });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'NO_CHARACTER') {
        set({ character: null, status: 'absent' });
        return;
      }
      const msg = err instanceof Error ? err.message : '加载角色失败';
      set({ status: 'error', errorMessage: msg });
    }
  },

  create: async (input) => {
    set({ status: 'loading', errorMessage: null });
    try {
      const data = await apiRequest<unknown>('POST', '/api/character', { body: input });
      const parsed = CharacterEnvelope.parse(data);
      set({ character: parsed.character, status: 'ready' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '创建角色失败';
      set({ status: 'error', errorMessage: msg });
      throw err;
    }
  },

  reset: () => set({ character: null, status: 'idle', errorMessage: null }),
}));
