/**
 * SMS service abstraction.
 *
 * SmsService is a simple interface so we can swap implementations:
 *   - AfricasTalkingSms  — real SMS via Africa's Talking (production)
 *   - ConsoleSms         — logs to console (dev / local)
 *
 * Tests should use the MockSmsService from test/helpers/mock-sms.ts.
 *
 * Africa's Talking credentials required:
 *   AT_API_KEY   — your AT API key
 *   AT_USERNAME  — your AT username (use "sandbox" for sandbox mode)
 *   AT_SENDER_ID — optional short-code / sender ID (e.g. "HYKE")
 */

// ── Interface ──────────────────────────────────────────────────────────────

export interface SmsService {
  /**
   * Send a one-time code to the given E.164 phone number.
   * Implementations must not throw on transient errors — log and swallow.
   */
  sendOtp(phone: string, code: string): Promise<void>;
}

// ── Africa's Talking ───────────────────────────────────────────────────────

interface AtSdk {
  SMS: {
    send(opts: {
      to: string[];
      message: string;
      from?: string;
    }): Promise<unknown>;
  };
}

/**
 * Production SMS via Africa's Talking.
 *
 * @param apiKey   - AT API key
 * @param username - AT username ("sandbox" for the sandbox environment)
 * @param senderId - Optional sender ID / short-code shown to recipients
 */
export async function createAfricasTalkingSms(
  apiKey:    string,
  username:  string,
  senderId?: string,
): Promise<SmsService> {
  // Dynamic import so the module is only resolved when actually used
  // (avoids import errors if the package isn't installed in test environments)
  const { default: AfricasTalking } = await import('africastalking') as {
    default: (cfg: { apiKey: string; username: string }) => AtSdk;
  };

  const at  = AfricasTalking({ apiKey, username });
  const sms = at.SMS;

  return {
    async sendOtp(phone, code) {
      try {
        await sms.send({
          to:      [phone],
          message: `Your Hyke verification code is ${code}. Valid for 10 minutes. Do not share this code.`,
          ...(senderId ? { from: senderId } : {}),
        });
      } catch (err) {
        // Never let SMS failure crash the request; operator should monitor logs
        console.error('[SMS] Failed to send OTP to', phone, err);
      }
    },
  };
}

// ── Console / dev stub ─────────────────────────────────────────────────────

/**
 * Development SMS stub — prints the OTP to the server console.
 * Never use this in production.
 */
export function createConsoleSms(): SmsService {
  return {
    async sendOtp(phone, code) {
      console.log(`\n[SMS DEV] ─────────────────────────────`);
      console.log(`  To:   ${phone}`);
      console.log(`  Code: ${code}`);
      console.log(`────────────────────────────────────────\n`);
    },
  };
}
