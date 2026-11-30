/**
 * Zustand auth store — holds the JWT and the authenticated user.
 *
 * Token is persisted to Expo SecureStore so the user stays logged in
 * across app restarts.
 */

import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import type { ApiUser } from '@/api/client';

const TOKEN_KEY = 'hyke_jwt';

interface AuthState {
  token:   string | null;
  user:    ApiUser | null;
  loading: boolean;

  /** Call once on app start to restore a persisted session. */
  hydrate: () => Promise<void>;

  /** Store token + user after a successful verify-otp call. */
  signIn: (token: string, user: ApiUser) => Promise<void>;

  /** Clear session on sign-out. */
  signOut: () => Promise<void>;

  /** Update the user in-store (e.g. after PATCH /me). */
  setUser: (user: ApiUser) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  token:   null,
  user:    null,
  loading: true,

  hydrate: async () => {
    try {
      const stored = await SecureStore.getItemAsync(TOKEN_KEY);
      if (stored) {
        // Minimal decode — parse the payload to get the user fields we need
        // The full user is fetched by the root layout after hydration.
        set({ token: stored, loading: false });
        return;
      }
    } catch {
      // SecureStore unavailable (e.g. web) — stay signed out
    }
    set({ loading: false });
  },

  signIn: async (token, user) => {
    try {
      await SecureStore.setItemAsync(TOKEN_KEY, token);
    } catch {
      // Silently continue even if persistence fails
    }
    set({ token, user });
  },

  signOut: async () => {
    try {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
    } catch {
      // ignore
    }
    set({ token: null, user: null });
  },

  setUser: (user) => set({ user }),
}));
