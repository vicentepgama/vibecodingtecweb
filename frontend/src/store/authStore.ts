'use client';
import { create } from 'zustand';

interface Organizer {
  id: number;
  email: string;
  name: string;
}

interface AuthState {
  organizer: Organizer | null;
  token: string | null;
  setAuth: (organizer: Organizer, token: string) => void;
  logout: () => void;
  loadFromStorage: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  organizer: null,
  token: null,
  setAuth: (organizer, token) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('poker_token', token);
      localStorage.setItem('poker_organizer', JSON.stringify(organizer));
    }
    set({ organizer, token });
  },
  logout: () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('poker_token');
      localStorage.removeItem('poker_organizer');
    }
    set({ organizer: null, token: null });
  },
  loadFromStorage: () => {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('poker_token');
      const org = localStorage.getItem('poker_organizer');
      if (token && org) {
        set({ token, organizer: JSON.parse(org) });
      }
    }
  },
}));
