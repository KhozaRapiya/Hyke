import { type Money } from './money.js';
import { type RegionConfig } from './config.js';

export type RiskTier = 1 | 2 | 3;

export interface RiskInput {
  driverId: string;
  riderId: string;
  totalFare: Money;
  /** Total completed trips by this driver. */
  driverTripCount: number;
  /** Days since the driver's account was created. */
  driverAgeDays: number;
  /** Account age of the rider in minutes. */
  riderAccountAgeMinutes: number;
  /** True if GPS track diverged from expected route during this trip. */
  gpsTrackDiverged: boolean;
}

export interface RiskAssessment {
  tier: RiskTier;
  reasons: string[];
  holdMs: number;   // 0 for Tier 1
}

/**
 * GPS divergence always forces Tier 3 — manual review regardless of driver history or fare.
 * Otherwise: driver history outranks fare size.
 */
export function assessRisk(input: RiskInput, config: RegionConfig): RiskAssessment {
  const reasons: string[] = [];

  // Tier 3 triggers — any one of these is enough
  if (input.gpsTrackDiverged) {
    reasons.push('GPS track diverged from expected route');
    return { tier: 3, reasons, holdMs: config.tier3HoldMs };
  }
  if (input.totalFare.cents > config.tier3MinCents) {
    reasons.push(`Fare ${input.totalFare.cents} cents exceeds Tier 3 threshold`);
    return { tier: 3, reasons, holdMs: config.tier3HoldMs };
  }
  if (input.riderAccountAgeMinutes < 60) {
    reasons.push('Rider account less than 60 minutes old');
    return { tier: 3, reasons, holdMs: config.tier3HoldMs };
  }

  const isSettledDriver = isSettled(input, config);

  // Tier 1: settled driver + fare within limit
  if (isSettledDriver && input.totalFare.cents <= config.tier1MaxCents) {
    return { tier: 1, reasons: ['Settled driver, fare within Tier 1 limit'], holdMs: 0 };
  }

  // Tier 2: everything else
  if (!isSettledDriver) reasons.push('New driver (< 30 trips or < 14 days)');
  if (input.totalFare.cents > config.tier1MaxCents) {
    reasons.push(`Fare exceeds Tier 1 limit (R${config.tier1MaxCents / 100n})`);
  }
  return { tier: 2, reasons, holdMs: config.tier2HoldMs };
}

export function isSettled(input: RiskInput, config: RegionConfig): boolean {
  return (
    input.driverTripCount >= config.settledTripCount &&
    input.driverAgeDays >= config.settledAgeDays
  );
}
