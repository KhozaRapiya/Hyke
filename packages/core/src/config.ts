/**
 * RegionConfig — all monetary thresholds and policy constants for one market.
 * No amount is hard-coded anywhere else; a second country is a second object.
 */
export interface RegionConfig {
  currency: 'ZAR';

  /* ── Commission ─────────────────────────────────────────────────── */
  commissionBps: number;              // 1200 = 12 %

  /* ── Wallet ─────────────────────────────────────────────────────── */
  activationDepositCents: bigint;     // 10_000  = R100  (required to go live)
  lockedCushionCents: bigint;         // 5_000   = R50   (always reserved)
  walletFloorCents: bigint;           // −15_000 = −R150 (minimum allowed balance)

  /* ── Payout ─────────────────────────────────────────────────────── */
  minPayoutCents: bigint;             // 10_000  = R100
  instantPayoutFeeCents: bigint;      // 1_000   = R10

  /* ── Cancellation ───────────────────────────────────────────────── */
  scheduledRiderCancelGracePeriodMs: number;   // 12 hours in ms
  scheduledRiderCancelFeeCents: bigint;         // 2_500 = R25
  scheduledRiderCancelPlatformShareBps: number; // 1200 = R3 / R25
  unscheduledRiderCancelFeeCents: bigint;       // 1_500 = R15
  scheduledDriverCancelGracePeriodMs: number;   // 12 hours in ms
  scheduledDriverCancelPenaltyCents: bigint;    // 1_500 = R15

  /* ── Risk tiers ─────────────────────────────────────────────────── */
  tier1MaxCents: bigint;              // 80_000  = R800  (≤ this → Tier 1 if settled driver)
  tier3MinCents: bigint;              // 120_000 = R1200 (> this → Tier 3 regardless)
  settledTripCount: number;           // 30 trips
  settledAgeDays: number;             // 14 days
  tier2HoldMs: number;                // 12 hours
  tier3HoldMs: number;                // 48 hours

  /* ── Negotiation / Trip ─────────────────────────────────────────── */
  tripRequestExpiryMs: number;        // 7_200_000  = 2 hours
  driverOfferExpiryMs: number;        // 900_000    = 15 minutes
  maxSeatsPerBooking: number;         // 4
  minOfferCents: bigint;              // 5_000 = R50 minimum fare per seat

  /* Auth / OTP */
  otpExpiryMs: number;                // 600_000 = 10 minutes
}

export const ZA: RegionConfig = {
  currency: 'ZAR',

  commissionBps: 1200,

  activationDepositCents: 10_000n,
  lockedCushionCents: 5_000n,
  walletFloorCents: -15_000n,

  minPayoutCents: 10_000n,
  instantPayoutFeeCents: 1_000n,

  scheduledRiderCancelGracePeriodMs: 12 * 60 * 60 * 1000,
  scheduledRiderCancelFeeCents: 2_500n,
  scheduledRiderCancelPlatformShareBps: 1200,
  unscheduledRiderCancelFeeCents: 1_500n,
  scheduledDriverCancelGracePeriodMs: 12 * 60 * 60 * 1000,
  scheduledDriverCancelPenaltyCents: 1_500n,

  tier1MaxCents: 80_000n,
  tier3MinCents: 120_000n,
  settledTripCount: 30,
  settledAgeDays: 14,
  tier2HoldMs: 12 * 60 * 60 * 1000,
  tier3HoldMs: 48 * 60 * 60 * 1000,

  tripRequestExpiryMs: 2 * 60 * 60 * 1000,
  driverOfferExpiryMs: 15 * 60 * 1000,
  maxSeatsPerBooking: 4,
  minOfferCents: 5_000n,

  otpExpiryMs: 10 * 60 * 1000,       // 10 minutes
};

const regions: Record<string, RegionConfig> = { ZA };

export function configFor(region: string): RegionConfig {
  const cfg = regions[region];
  if (!cfg) throw new Error(`Unknown region: ${region}`);
  return cfg;
}
