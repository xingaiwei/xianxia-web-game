import { create } from 'zustand';

const TOKEN_KEY = 'xianxia.token';
const ACCOUNT_KEY = 'xianxia.account';

interface AuthSnapshot {
  token: string;
  accountId: number;
  email: string;
}

interface AuthState extends Partial<AuthSnapshot> {
  hydrate: () => void;
  setSession: (s: AuthSnapshot) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: undefined,
  accountId: undefined,
  email: undefined,

  hydrate: () => {
    const token = localStorage.getItem(TOKEN_KEY) ?? undefined;
    const accountRaw = localStorage.getItem(ACCOUNT_KEY);
    if (!token || !accountRaw) return;
    try {
      const parsed = JSON.parse(accountRaw) as { accountId: number; email: string };
      set({ token, accountId: parsed.accountId, email: parsed.email });
    } catch {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(ACCOUNT_KEY);
    }
  },

  setSession: (s) => {
    localStorage.setItem(TOKEN_KEY, s.token);
    localStorage.setItem(ACCOUNT_KEY, JSON.stringify({ accountId: s.accountId, email: s.email }));
    set({ token: s.token, accountId: s.accountId, email: s.email });
  },

  logout: () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ACCOUNT_KEY);
    set({ token: undefined, accountId: undefined, email: undefined });
  },
}));
