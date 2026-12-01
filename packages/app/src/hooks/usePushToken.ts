/**
 * usePushToken — register this device for Expo push notifications.
 *
 * Call once after the user signs in. The hook:
 *   1. Requests notification permissions (iOS: shows a dialog; Android: auto-granted).
 *   2. Retrieves the Expo push token for this device.
 *   3. POSTs it to /me/push-token so the server can target this device.
 *
 * The whole flow is best-effort — any failure is logged and swallowed so it
 * never blocks the user's session.
 */

import { useEffect } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { savePushToken } from '@/api/client';
import { useAuthStore } from '@/store/auth';

export function usePushToken() {
  const token = useAuthStore((s) => s.token);

  useEffect(() => {
    if (!token) return;   // not signed in — do nothing

    void registerForPushNotifications(token);
  }, [token]);
}

async function registerForPushNotifications(authToken: string) {
  try {
    // Android requires a notification channel to be set
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Hyke',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#FF7A00',
      });
    }

    // Request permission
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      console.log('[PushToken] Permission not granted — notifications disabled');
      return;
    }

    // Get the Expo push token
    // projectId comes from app.json extra.eas.projectId (set during EAS build)
    const projectId =
      Constants.expoConfig?.extra?.['eas']?.['projectId'] ??
      (Constants as unknown as { easConfig?: { projectId?: string } }).easConfig?.projectId;

    const tokenData = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined,
    );

    // Ship it to the server
    await savePushToken(authToken, tokenData.data);
    console.log('[PushToken] Registered:', tokenData.data.slice(0, 24) + '…');
  } catch (err) {
    // Swallow — this is best-effort, never block the session
    console.warn('[PushToken] Registration failed:', err);
  }
}
