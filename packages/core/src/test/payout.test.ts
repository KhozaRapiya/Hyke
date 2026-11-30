import { describe, it, expect } from 'vitest';
import { checkEligibility, buildPayout, reversePayout, nextScheduledRun } from '../payout.js';
import { money } from '../money.js';
import { ZA } from '../config.js';
import { assertBalanced } from '../ledger.js';

describe('checkEligibility', () => {
  it('eligible with sufficient balance', () => {
    // R200 display = −20_000n raw; need R50 cushion + R100 min = R150 → eligible for R150
    const result = checkEligibility({
      driverId: 'd1',
      rawBalance: money(-20_000n, 'ZAR'),
      identityVerified: true,
      config: ZA,
    });
    expect(result.eligible).toBe(true);
    if (result.eligible) {
      expect(result.maxPayoutAmount.cents).toBe(15_000n); // R200 − R50 cushion
    }
  });

  it('ineligible without identity verification', () => {
    const result = checkEligibility({
      driverId: 'd1',
      rawBalance: money(-50_000n, 'ZAR'),
      identityVerified: false,
      config: ZA,
    });
    expect(result.eligible).toBe(false);
  });

  it('ineligible if balance too low', () => {
    // R130 display but need R150 (R50 cushion + R100 min)
    const result = checkEligibility({
      driverId: 'd1',
      rawBalance: money(-13_000n, 'ZAR'),
      identityVerified: true,
      config: ZA,
    });
    expect(result.eligible).toBe(false);
  });
});

describe('buildPayout', () => {
  it('instant payout deducts R10 fee', () => {
    const result = buildPayout({
      id: 'pay1',
      occurredAt: new Date(),
      driverId: 'd1',
      amount: money(15_000n, 'ZAR'),
      method: 'instant',
      config: ZA,
    });
    expect(result.fee.cents).toBe(1_000n);
    expect(result.netPaid.cents).toBe(14_000n);
    assertBalanced(result.posting);
  });

  it('scheduled payout has no fee', () => {
    const result = buildPayout({
      id: 'pay2',
      occurredAt: new Date(),
      driverId: 'd1',
      amount: money(10_000n, 'ZAR'),
      method: 'scheduled',
      config: ZA,
    });
    expect(result.fee.cents).toBe(0n);
    expect(result.netPaid.cents).toBe(10_000n);
    assertBalanced(result.posting);
  });

  it('reversal of payout is balanced', () => {
    const result = buildPayout({
      id: 'pay3',
      occurredAt: new Date(),
      driverId: 'd1',
      amount: money(10_000n, 'ZAR'),
      method: 'scheduled',
      config: ZA,
    });
    const rev = reversePayout('rev1', new Date(), result.posting);
    assertBalanced(rev);
  });
});

describe('nextScheduledRun', () => {
  it('returns a future Tuesday at 03:00 SAST', () => {
    // Monday 2026-12-07 10:00 UTC
    const from = new Date('2026-12-07T10:00:00Z');
    const next = nextScheduledRun(from);
    // Should be Tuesday 2026-12-08 01:00 UTC (03:00 SAST)
    expect(next.getUTCDay()).toBe(2); // Tuesday
    expect(next.getUTCHours()).toBe(1);
    expect(next > from).toBe(true);
  });
});
