import { describe, it, expect } from 'vitest';
import { assessRisk } from '../risk.js';
import { money } from '../money.js';
import { ZA } from '../config.js';

const SETTLED_DRIVER = {
  driverTripCount: 35,
  driverAgeDays: 20,
};
const NEW_DRIVER = {
  driverTripCount: 5,
  driverAgeDays: 3,
};
const BASE = {
  driverId: 'd1',
  riderId: 'r1',
  riderAccountAgeMinutes: 120,
  gpsTrackDiverged: false,
};

describe('assessRisk', () => {
  it('Tier 1: settled driver + small fare', () => {
    const result = assessRisk(
      { ...BASE, ...SETTLED_DRIVER, totalFare: money(50_000n, 'ZAR') },
      ZA,
    );
    expect(result.tier).toBe(1);
    expect(result.holdMs).toBe(0);
  });

  it('Tier 2: new driver', () => {
    const result = assessRisk(
      { ...BASE, ...NEW_DRIVER, totalFare: money(50_000n, 'ZAR') },
      ZA,
    );
    expect(result.tier).toBe(2);
    expect(result.holdMs).toBe(ZA.tier2HoldMs);
  });

  it('Tier 2: settled driver but fare above Tier 1 limit (≤ Tier 3)', () => {
    const result = assessRisk(
      { ...BASE, ...SETTLED_DRIVER, totalFare: money(100_000n, 'ZAR') },
      ZA,
    );
    expect(result.tier).toBe(2);
  });

  it('Tier 3: fare exceeds R1200', () => {
    const result = assessRisk(
      { ...BASE, ...SETTLED_DRIVER, totalFare: money(130_000n, 'ZAR') },
      ZA,
    );
    expect(result.tier).toBe(3);
    expect(result.holdMs).toBe(ZA.tier3HoldMs);
  });

  it('Tier 3: GPS diverged — overrides everything', () => {
    const result = assessRisk(
      { ...BASE, ...SETTLED_DRIVER, totalFare: money(10_000n, 'ZAR'), gpsTrackDiverged: true },
      ZA,
    );
    expect(result.tier).toBe(3);
    expect(result.reasons.some(r => r.includes('GPS'))).toBe(true);
  });

  it('Tier 3: new rider account', () => {
    const result = assessRisk(
      { ...BASE, ...SETTLED_DRIVER, totalFare: money(10_000n, 'ZAR'), riderAccountAgeMinutes: 30 },
      ZA,
    );
    expect(result.tier).toBe(3);
  });
});
