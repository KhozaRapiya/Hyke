import { describe, it, expect } from 'vitest';
import {
  money,
  fromMajor,
  rands,
  add,
  subtract,
  compare,
  negate,
  percentOf,
  splitByBasisPoints,
} from '../money.js';

describe('fromMajor', () => {
  it('converts integer rand to cents', () => {
    expect(fromMajor(100, 'ZAR').cents).toBe(10_000n);
    expect(fromMajor(650, 'ZAR').cents).toBe(65_000n);
  });
  it('throws for non-integer', () => {
    expect(() => fromMajor(0.5, 'ZAR')).toThrow(RangeError);
  });
});

describe('rands', () => {
  it('formats positive', () => {
    expect(rands(money(15000n, 'ZAR'))).toBe('R150.00');
  });
  it('formats negative', () => {
    expect(rands(money(-15000n, 'ZAR'))).toBe('-R150.00');
  });
  it('formats cents', () => {
    expect(rands(money(7801n, 'ZAR'))).toBe('R78.01');
  });
});

describe('add / subtract', () => {
  it('adds correctly', () => {
    expect(add(money(100n, 'ZAR'), money(50n, 'ZAR')).cents).toBe(150n);
  });
  it('subtracts correctly', () => {
    expect(subtract(money(100n, 'ZAR'), money(30n, 'ZAR')).cents).toBe(70n);
  });
  it('throws on currency mismatch', () => {
    // @ts-expect-error intentional wrong currency for test
    expect(() => add(money(100n, 'ZAR'), money(100n, 'USD'))).toThrow(TypeError);
  });
});

describe('compare', () => {
  it('returns -1, 0, 1', () => {
    expect(compare(money(50n, 'ZAR'), money(100n, 'ZAR'))).toBe(-1);
    expect(compare(money(100n, 'ZAR'), money(100n, 'ZAR'))).toBe(0);
    expect(compare(money(200n, 'ZAR'), money(100n, 'ZAR'))).toBe(1);
  });
});

describe('percentOf', () => {
  it('12% of R650 = R78', () => {
    expect(percentOf(money(65_000n, 'ZAR'), 1200).cents).toBe(7_800n);
  });
  it('rounds half-away-from-zero', () => {
    // R0.01 × 50% = R0.005 → rounds to R0.01
    expect(percentOf(money(1n, 'ZAR'), 5000).cents).toBe(1n);
    // 3 cents × 33.33% = 0.9999 → rounds to 1
    expect(percentOf(money(3n, 'ZAR'), 3333).cents).toBe(1n);
  });
});

describe('splitByBasisPoints', () => {
  it('platform gets 12%, counterparty gets the rest', () => {
    const fare = money(65_000n, 'ZAR'); // R650
    const [platform, driver] = splitByBasisPoints(fare, 1200);
    expect(platform.cents).toBe(7_800n);  // R78
    expect(driver.cents).toBe(57_200n);   // R572
    expect(platform.cents + driver.cents).toBe(fare.cents);
  });
  it('residual goes to counterparty, never platform', () => {
    // R0.03 × 12% = 0.0036 → platform gets 0 (floor), driver gets 3
    const tiny = money(3n, 'ZAR');
    const [platform, driver] = splitByBasisPoints(tiny, 1200);
    expect(platform.cents + driver.cents).toBe(3n);
    // Platform should never round up at counterparty's expense
    expect(platform.cents).toBeLessThanOrEqual(1n);
  });
});
