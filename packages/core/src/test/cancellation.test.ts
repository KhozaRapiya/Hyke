import { describe, it, expect } from 'vitest';
import { assess } from '../cancellation.js';
import { ZA } from '../config.js';
import { assertBalanced } from '../ledger.js';

const BASE = {
  id: 'can1',
  occurredAt: new Date(),
  riderId: 'r1',
  driverId: 'd1',
  isAcceptedAndMoving: false,
};

const GRACE = ZA.scheduledRiderCancelGracePeriodMs;

describe('rider cancels scheduled trip', () => {
  it('free if within grace period', () => {
    const result = assess({ ...BASE, cancelledBy: 'rider', kind: 'scheduled', timeSinceBookingMs: GRACE }, ZA);
    expect(result.posting).toBeNull();
  });

  it('fee if past grace period', () => {
    const result = assess({ ...BASE, cancelledBy: 'rider', kind: 'scheduled', timeSinceBookingMs: GRACE + 1 }, ZA);
    expect(result.riderFee?.cents).toBe(2_500n);
    assertBalanced(result.posting!);
  });
});

describe('rider cancels unscheduled trip', () => {
  it('free if driver not en route', () => {
    const result = assess({ ...BASE, cancelledBy: 'rider', kind: 'unscheduled', timeSinceBookingMs: 0, isAcceptedAndMoving: false }, ZA);
    expect(result.posting).toBeNull();
  });

  it('fee if driver accepted and moving', () => {
    const result = assess({ ...BASE, cancelledBy: 'rider', kind: 'unscheduled', timeSinceBookingMs: 0, isAcceptedAndMoving: true }, ZA);
    expect(result.riderFee?.cents).toBe(1_500n);
    assertBalanced(result.posting!);
  });
});

describe('driver cancels', () => {
  it('always free for unscheduled', () => {
    const result = assess({ ...BASE, cancelledBy: 'driver', kind: 'unscheduled', timeSinceBookingMs: 0 }, ZA);
    expect(result.posting).toBeNull();
  });

  it('free scheduled if within grace period', () => {
    const result = assess({ ...BASE, cancelledBy: 'driver', kind: 'scheduled', timeSinceBookingMs: GRACE }, ZA);
    expect(result.posting).toBeNull();
  });

  it('penalty if past grace period', () => {
    const result = assess({ ...BASE, cancelledBy: 'driver', kind: 'scheduled', timeSinceBookingMs: GRACE + 1 }, ZA);
    expect(result.driverPenalty?.cents).toBe(1_500n);
    assertBalanced(result.posting!);
  });
});
