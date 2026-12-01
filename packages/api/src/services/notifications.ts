/**
 * Push notification service.
 *
 * NotificationService is an interface so tests can inject a no-op stub and
 * production code can inject the real Expo implementation.
 *
 * Usage — production:
 *   const notifications = createExpoNotifications();
 *
 * Usage — tests / dev:
 *   const notifications = createConsoleNotifications();
 */

// ── Interface ─────────────────────────────────────────────────────────────────

export interface NotificationService {
  /**
   * Send a push notification to a device identified by its Expo push token.
   *
   * Silently swallows errors (network outage, invalid token, etc.) so a
   * notification failure never crashes the request that triggered it.
   */
  sendNotification(
    pushToken: string,
    title: string,
    body: string,
    data?: Record<string, unknown>,
  ): Promise<void>;
}

// ── Expo SDK implementation ───────────────────────────────────────────────────

/**
 * Real implementation using expo-server-sdk.
 *
 * Uses a dynamic import so the module is not required in test environments
 * where the SDK may not be installed.
 */
export function createExpoNotifications(): NotificationService {
  return {
    async sendNotification(pushToken, title, body, data) {
      try {
        const { Expo } = await import('expo-server-sdk');
        const expo = new Expo();

        if (!Expo.isExpoPushToken(pushToken)) {
          console.warn('[Notifications] Invalid Expo push token:', pushToken);
          return;
        }

        const messages = [{
          to:    pushToken,
          sound: 'default' as const,
          title,
          body,
          data:  data ?? {},
        }];

        const chunks   = expo.chunkPushNotifications(messages);
        const tickets  = [];

        for (const chunk of chunks) {
          const chunkTickets = await expo.sendPushNotificationsAsync(chunk);
          tickets.push(...chunkTickets);
        }

        // Log any error tickets for observability (non-blocking)
        for (const ticket of tickets) {
          if (ticket.status === 'error') {
            console.error('[Notifications] Ticket error:', ticket.message, ticket.details);
          }
        }
      } catch (err) {
        // Never let a notification failure propagate up and break the request
        console.error('[Notifications] Failed to send push notification:', err);
      }
    },
  };
}

// ── Console stub (dev / tests) ────────────────────────────────────────────────

/**
 * Dev stub — logs the notification to the console instead of sending it.
 * Used when no Expo credentials are configured.
 */
export function createConsoleNotifications(): NotificationService {
  return {
    async sendNotification(pushToken, title, body, data) {
      console.log(
        `[Notifications] Push → ${pushToken}\n  Title: ${title}\n  Body: ${body}`,
        data ? `\n  Data: ${JSON.stringify(data)}` : '',
      );
    },
  };
}
