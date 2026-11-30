import type { RegionConfig } from './config.js';

/**
 * A one-time password issued to verify phone ownership.
 *
 * Generated on `POST /auth/request-otp`, consumed on `POST /auth/verify-otp`.
 * One round only: expired or used OTPs are never retried.
 */
export interface Otp {
  readonly id: string;
  readonly userId: string;
  /** 6-digit numeric string, e.g. "483921" */
  readonly code: string;
  readonly expiresAt: Date;
  /** Set when the OTP was successfully consumed. */
  readonly usedAt: Date | null;
  readonly createdAt: Date;
}

export class OtpError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OtpError';
  }
}

export function generateOtp(input: {
  id: string;
  userId: string;
  config: RegionConfig;
  now?: Date;
}): Otp {
  const now = input.now ?? new Date();
  // Uniform 6-digit code (100000–999999)
  const code = String(Math.floor(100_000 + Math.random() * 900_000));

  return {
    id:        input.id,
    userId:    input.userId,
    code,
    expiresAt: new Date(now.getTime() + input.config.otpExpiryMs),
    usedAt:    null,
    createdAt: now,
  };
}

/**
 * Validate an OTP without side effects.
 * Throws OtpError if expired, already used, or the code doesn't match.
 * Caller is responsible for persisting the `usedAt` timestamp via the repo.
 */
export function verifyOtp(input: {
  otp: Otp;
  code: string;
  now?: Date;
}): void {
  const { otp, code } = input;
  const now = input.now ?? new Date();

  if (otp.usedAt !== null) {
    throw new OtpError('OTP has already been used');
  }
  if (now >= otp.expiresAt) {
    throw new OtpError('OTP has expired — request a new one');
  }
  if (otp.code !== code) {
    throw new OtpError('Invalid OTP code');
  }
}
