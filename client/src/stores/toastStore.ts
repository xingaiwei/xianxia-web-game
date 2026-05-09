import { create } from 'zustand';

export interface ToastEntry {
  id: number;
  text: string;
  tone: 'info' | 'warn';
  expiresAt: number;
}

interface ToastState {
  toasts: ToastEntry[];
  push: (text: string, tone?: 'info' | 'warn') => void;
  dismiss: (id: number) => void;
}

let nextId = 1;
const TOAST_TTL = 2400;

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],
  push: (text, tone = 'info') => {
    const id = nextId++;
    const entry: ToastEntry = { id, text, tone, expiresAt: Date.now() + TOAST_TTL };
    set({ toasts: [...get().toasts, entry] });
    setTimeout(() => get().dismiss(id), TOAST_TTL);
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}));
