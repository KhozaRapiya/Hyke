/**
 * Root layout — sets up QueryClient, restores auth session, guards routes.
 */

import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore } from '@/store/auth';
import { getMe } from '@/api/client';
import { colors } from '@/theme';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style="light" backgroundColor={colors.bg} />
      <RootNavigator />
    </QueryClientProvider>
  );
}

function RootNavigator() {
  const { hydrate, token, setUser } = useAuthStore();

  // Restore persisted token and fetch the user profile on first mount
  useEffect(() => {
    void (async () => {
      await hydrate();
      const { token: t } = useAuthStore.getState();
      if (t) {
        try {
          const user = await getMe(t);
          setUser(user);
        } catch {
          // Token expired — signOut clears it
          await useAuthStore.getState().signOut();
        }
      }
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Stack
      screenOptions={{
        headerStyle:      { backgroundColor: colors.bg },
        headerTintColor:  colors.text,
        headerTitleStyle: { fontWeight: '600', color: colors.text },
        contentStyle:     { backgroundColor: colors.bg },
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen name="index"       options={{ headerShown: false }} />
      <Stack.Screen name="auth/phone"  options={{ headerShown: false }} />
      <Stack.Screen name="auth/otp"    options={{ title: 'Enter code', headerBackTitle: 'Back' }} />
      <Stack.Screen name="(tabs)"      options={{ headerShown: false }} />
    </Stack>
  );
}
