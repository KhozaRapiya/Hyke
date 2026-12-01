/**
 * Root layout — sets up QueryClient, restores auth session, guards routes,
 * and wires up Expo push notifications.
 */

import React, { useEffect, useRef } from 'react';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { useAuthStore } from '@/store/auth';
import { getMe } from '@/api/client';
import { usePushToken } from '@/hooks/usePushToken';
import { colors } from '@/theme';

// Show incoming notifications as banners even when the app is foregrounded
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge:  false,
  }),
});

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

/** Navigates to the right screen based on notification data. */
function useNotificationNavigation() {
  const router = useRouter();
  const responseListener = useRef<Notifications.EventSubscription>();

  useEffect(() => {
    // Handle tapping a notification (foreground or background)
    responseListener.current = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as Record<string, unknown>;
      const screen = data?.['screen'];

      if (screen === 'trip' && data?.['tripId']) {
        router.push(`/(tabs)/rider/${data['tripId']}`);
      } else if (screen === 'booking' && data?.['bookingId']) {
        // Navigate to booking detail if that screen exists
        // For now, go to the rider tab which shows active trips
        router.push('/(tabs)/rider');
      } else if (screen === 'trips') {
        router.push('/(tabs)/driver');
      }
    });

    return () => {
      responseListener.current?.remove();
    };
  }, [router]);
}

function RootNavigator() {
  const { hydrate, token, setUser } = useAuthStore();

  // Register this device for push notifications whenever signed in
  usePushToken();

  // Handle notification taps → navigate to the right screen
  useNotificationNavigation();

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
