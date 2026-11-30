import { describe, it, expect } from 'vitest';
import { settleFare } from '../fares.js';
import { money } from '../money.js';
import { ZA } from '../config.js';
import { assertBalanced } from '../ledger.js';

const BASE = { id: 'p1', occurredAt: new Date(), driverId: 'd1' };

describe('settleFare — card', () => {
  it('splits fare correctly between driver and platform', () => {
    const result = settleFare(
      { ...BASE, agreedFare: money(65_000n, 'ZAR'), paymentMethod: 'card' },
      ZA,
    );
    expect(result.commission.cents).toBe(7_800n); // R78 = 12% of R650
    expect(result.driverNet.cents).toBe(57_200n); // R572
    assertBalanced(result.posting);
  });

  it('posting has correct accounts', () => {
    const result = settleFare(
      { ...BASE, agreedFare: money(10_000n, 'ZAR'), paymentMethod: 'card' },
      ZA,
    );
    const ids = result.posting.legs.map(l => l.account.id);
    expect(ids).toContain('gateway_clearing');
    expect(ids).toContain('driver_wallet:d1');
    expect(ids).toContain('platform_revenue');
  });
});

describe('settleFare — cash', () => {
  it('debits driver wallet for commission only', () => {
    const result = settleFare(
      { ...BASE, agreedFare: money(65_000n, 'ZAR'), paymentMethod: 'cash' },
      ZA,
    );
    expect(result.commission.cents).toBe(7_800n);
    assertBalanced(result.posting);
    // Cash posting: driver wallet debit + platform revenue credit only
    expect(result.posting.legs).toHaveLength(2);
  });

  it('cash posting does not touch gateway_clearing', () => {
    const result = settleFare(
      { ...BASE, agreedFare: money(50_000n, 'ZAR'), paymentMethod: 'cash' },
      ZA,
    );
    const ids = result.posting.legs.map(l => l.account.id);
    expect(ids).not.toContain('gateway_clearing');
  });
});
