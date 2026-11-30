/**
 * MockSmsService — captures sent OTPs so tests can assert on them.
 *
 * Usage:
 *
 *   const sms = makeMockSms();
 *   const app = buildApp(repos, { jwtSecret: '...', smsService: sms });
 *
 *   // after calling /auth/request-otp
 *   const { phone, code } = sms.last();     // the most recent send
 *   const all = sms.all();                  // every send in order
 *   sms.reset();                            // clear between tests
 */

import type { SmsService } from '../../services/sms.js';

export interface SentOtp {
  phone: string;
  code:  string;
}

export interface MockSmsService extends SmsService {
  /** All messages sent since last reset, in order */
  all(): SentOtp[];
  /** The most recent message, or throws if none */
  last(): SentOtp;
  /** Clear captured messages */
  reset(): void;
}

export function makeMockSms(): MockSmsService {
  const sent: SentOtp[] = [];

  return {
    async sendOtp(phone, code) {
      sent.push({ phone, code });
    },
    all()  { return [...sent]; },
    last() {
      if (sent.length === 0) throw new Error('MockSmsService: no messages sent yet');
      return sent[sent.length - 1]!;
    },
    reset() { sent.length = 0; },
  };
}
