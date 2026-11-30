import { type Money, money } from './money.js';
import { type Posting, debit, credit, assertBalanced } from './ledger.js';
import {
  driverWallet,
  riderWallet,
  platformRevenue,
} from './accounts.js';
import { type RegionConfig } from './config.js';
import { splitByBasisPoints, percentOf } from './money.js';

export type CancelParty = 'rider' | 'driver';
export type TripKind = 'scheduled' | 'unscheduled';

export interface CancellationContext {
  id: string;
  occurredAt: Date;
  riderId: string;
  driverId: string;
  cancelledBy: CancelParty;
  kind: TripKind;
  /** Time between booking creation and cancellation (ms). */
  timeSinceBookingMs: number;
  /**
   * For unscheduled trips: has the driver both accepted and started moving
   * toward the pickup? Both conditions must be true for a cancellation fee.
   */
  isAcceptedAndMoving: boolean;
}

export interface CancellationAssessment {
  posting: Posting | null;    // null = no fee (free cancellation)
  riderFee: Money | null;
  driverPenalty: Money | null;
  reason: string;
}

/**
 * Assess and produce the cancellation posting (or null for free cancellations).
 */
export function assess(
  ctx: CancellationContext,
  config: RegionConfig,
): CancellationAssessment {
  const zero = money(0n, config.currency);

  /* ── RIDER CANCELS ──────────────────────────────────────────────── */
  if (ctx.cancelledBy === 'rider') {
    if (ctx.kind === 'scheduled') {
      // Free if within grace period; R25 fee if past grace period
      if (ctx.timeSinceBookingMs > config.scheduledRiderCancelGracePeriodMs) {
        const fee = money(config.scheduledRiderCancelFeeCents, config.currency);
        const [platformShare, driverShare] = splitByBasisPoints(
          fee,
          config.scheduledRiderCancelPlatformShareBps,
        );
        const p: Posting = {
          id: ctx.id,
          occurredAt: ctx.occurredAt,
          description: `Scheduled trip cancellation fee — rider ${ctx.riderId}`,
          legs: [
            debit(riderWallet(ctx.riderId), fee),
            credit(driverWallet(ctx.driverId), driverShare),
            credit(platformRevenue(), platformShare),
          ],
        };
        assertBalanced(p);
        return { posting: p, riderFee: fee, driverPenalty: null, reason: 'Late cancellation (past grace period)' };
      }
      return { posting: null, riderFee: null, driverPenalty: null, reason: 'Free (within grace period)' };
    }

    // Unscheduled: free unless driver has accepted AND is moving toward pickup
    if (!ctx.isAcceptedAndMoving) {
      return { posting: null, riderFee: null, driverPenalty: null, reason: 'Free (driver not yet en route)' };
    }
    const fee = money(config.unscheduledRiderCancelFeeCents, config.currency);
    const [platformShare, driverShare] = splitByBasisPoints(fee, config.scheduledRiderCancelPlatformShareBps);
    const p: Posting = {
      id: ctx.id,
      occurredAt: ctx.occurredAt,
      description: `Unscheduled trip cancellation fee — rider ${ctx.riderId}`,
      legs: [
        debit(riderWallet(ctx.riderId), fee),
        credit(driverWallet(ctx.driverId), driverShare),
        credit(platformRevenue(), platformShare),
      ],
    };
    assertBalanced(p);
    return { posting: p, riderFee: fee, driverPenalty: null, reason: 'Driver was en route' };
  }

  /* ── DRIVER CANCELS ─────────────────────────────────────────────── */
  if (ctx.kind === 'unscheduled') {
    // Always free for driver on unscheduled trips
    return { posting: null, riderFee: null, driverPenalty: null, reason: 'Free (unscheduled)' };
  }

  // Scheduled: free within grace period; R15 penalty if past grace period
  if (ctx.timeSinceBookingMs > config.scheduledDriverCancelGracePeriodMs) {
    const penalty = money(config.scheduledDriverCancelPenaltyCents, config.currency);
    const p: Posting = {
      id: ctx.id,
      occurredAt: ctx.occurredAt,
      description: `Scheduled trip driver cancellation penalty — driver ${ctx.driverId}`,
      legs: [
        debit(driverWallet(ctx.driverId), penalty),
        credit(platformRevenue(), penalty),
      ],
    };
    assertBalanced(p);
    return { posting: p, riderFee: null, driverPenalty: penalty, reason: 'Late driver cancellation (past grace period)' };
  }
  return { posting: null, riderFee: null, driverPenalty: null, reason: 'Free (within grace period)' };
}
