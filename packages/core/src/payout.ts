import { type Money, money, subtract, compare } from './money.js';
import { type Posting, debit, credit, assertBalanced } from './ledger.js';
import { driverWallet, platformBank, platformRevenue } from './accounts.js';
import { type RegionConfig } from './config.js';

export type PayoutMethod = 'instant' | 'scheduled';

export interface PayoutEligibilityInput {
  driverId: string;
  /** Raw ledger balance — negative = owed to driver (available to pay out). */
  rawBalance: Money;
  identityVerified: boolean;
  config: RegionConfig;
}

export type PayoutEligibility =
  | { eligible: true; maxPayoutAmount: Money }
  | { eligible: false; reason: string };

/**
 * Check whether a driver can request a payout and how much.
 *
 * Rules:
 *  - Identity must be verified
 *  - Display balance (−rawBalance) must exceed lockedCushion + minPayout
 *  - Maximum payout = displayBalance − lockedCushion
 */
export function checkEligibility(input: PayoutEligibilityInput): PayoutEligibility {
  const { rawBalance, identityVerified, config } = input;

  if (!identityVerified) {
    return { eligible: false, reason: 'Identity not verified' };
  }

  // displayBalance = −rawBalance (flip sign)
  const displayBalance = money(-rawBalance.cents, config.currency);
  const cushion = money(config.lockedCushionCents, config.currency);
  const minPayout = money(config.minPayoutCents, config.currency);

  // Must have at least cushion + minPayout available
  const required = money(cushion.cents + minPayout.cents, config.currency);
  if (compare(displayBalance, required) < 0) {
    return {
      eligible: false,
      reason: `Balance R${displayBalance.cents / 100n} insufficient (need R${required.cents / 100n}: R${cushion.cents / 100n} cushion + R${minPayout.cents / 100n} minimum)`,
    };
  }

  const maxPayoutAmount = subtract(displayBalance, cushion);
  return { eligible: true, maxPayoutAmount };
}

export interface BuildPayoutInput {
  id: string;
  occurredAt: Date;
  driverId: string;
  amount: Money;
  method: PayoutMethod;
  config: RegionConfig;
}

export interface PayoutResult {
  posting: Posting;
  fee: Money;
  netPaid: Money;
}

/** Build the double-entry posting for a driver payout. */
export function buildPayout(input: BuildPayoutInput): PayoutResult {
  const { id, occurredAt, driverId, amount, method, config } = input;

  const fee = method === 'instant'
    ? money(config.instantPayoutFeeCents, config.currency)
    : money(0n, config.currency);

  const netPaid = subtract(amount, fee);

  let posting: Posting;

  if (fee.cents > 0n) {
    posting = {
      id,
      occurredAt,
      description: `Instant payout — driver ${driverId} (R${fee.cents / 100n} fee)`,
      legs: [
        debit(driverWallet(driverId), amount),
        credit(platformBank(), netPaid),
        credit(platformRevenue(), fee),
      ],
    };
  } else {
    posting = {
      id,
      occurredAt,
      description: `Scheduled payout — driver ${driverId}`,
      legs: [
        debit(driverWallet(driverId), amount),
        credit(platformBank(), amount),
      ],
    };
  }

  assertBalanced(posting);
  return { posting, fee, netPaid };
}

/** Reversal posting for a failed bank transfer. */
export function reversePayout(
  id: string,
  occurredAt: Date,
  original: Posting,
): Posting {
  const reversed: Posting = {
    id,
    occurredAt,
    description: `Reversal of: ${original.description}`,
    legs: original.legs.map(leg => ({
      account: leg.account,
      amount: { cents: -leg.amount.cents, currency: leg.amount.currency },
    })),
  };
  assertBalanced(reversed);
  return reversed;
}

/**
 * Next Tuesday at 03:00 SAST (UTC+2) after the given date.
 */
export function nextScheduledRun(from: Date): Date {
  const d = new Date(from);
  const sastOffsetMin = 2 * 60;

  // Shift to SAST
  d.setUTCMinutes(d.getUTCMinutes() + sastOffsetMin);

  // Find next Tuesday (at least 1 day ahead)
  const dow = d.getUTCDay(); // 0=Sun, 2=Tue
  const daysUntilTuesday = ((2 - dow + 7) % 7) || 7;
  d.setUTCDate(d.getUTCDate() + daysUntilTuesday);
  d.setUTCHours(3, 0, 0, 0); // 03:00 SAST

  // Shift back to UTC
  d.setUTCMinutes(d.getUTCMinutes() - sastOffsetMin);
  return d;
}
