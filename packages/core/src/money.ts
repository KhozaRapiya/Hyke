export type CurrencyCode = 'ZAR';

export interface Money {
  readonly cents: bigint;
  readonly currency: CurrencyCode;
}

export function money(cents: bigint, currency: CurrencyCode): Money {
  return { cents, currency };
}

/** Construct from major units (e.g. 150 → 15000 cents). Must be an integer. */
export function fromMajor(rand: number, currency: CurrencyCode): Money {
  if (!Number.isInteger(rand)) {
    throw new RangeError(`${rand} has more precision than ${currency} supports`);
  }
  return { cents: BigInt(rand) * 100n, currency };
}

export function rands(m: Money): string {
  const abs = m.cents < 0n ? -m.cents : m.cents;
  const sign = m.cents < 0n ? '-' : '';
  return `${sign}R${(abs / 100n).toString()}.${(abs % 100n).toString().padStart(2, '0')}`;
}

export function add(a: Money, b: Money): Money {
  assertSameCurrency(a, b);
  return { cents: a.cents + b.cents, currency: a.currency };
}

export function subtract(a: Money, b: Money): Money {
  assertSameCurrency(a, b);
  return { cents: a.cents - b.cents, currency: a.currency };
}

export function sum(ms: Money[]): Money {
  if (ms.length === 0) throw new RangeError('sum of empty array');
  const first = ms[0]!;
  return ms.reduce((acc, m) => add(acc, m));
}

export function compare(a: Money, b: Money): -1 | 0 | 1 {
  assertSameCurrency(a, b);
  if (a.cents < b.cents) return -1;
  if (a.cents > b.cents) return 1;
  return 0;
}

export function negate(m: Money): Money {
  return { cents: -m.cents, currency: m.currency };
}

export function abs(m: Money): Money {
  return { cents: m.cents < 0n ? -m.cents : m.cents, currency: m.currency };
}

/**
 * Returns `basisPoints / 10000` of `amount`, rounded half-away-from-zero.
 * E.g. percentOf({ cents: 650_00n, currency: 'ZAR' }, 1200) === 78_00n (12% of R650 = R78)
 */
export function percentOf(amount: Money, basisPoints: number): Money {
  const bps = BigInt(basisPoints);
  const raw = amount.cents * bps;
  // Half-away-from-zero: add 5000 before dividing by 10000 (for positive), subtract for negative
  const half = raw >= 0n ? 5000n : -5000n;
  return { cents: (raw + half) / 10000n, currency: amount.currency };
}

/**
 * Split `amount` into two parts by basis points.
 * First part = percentOf(amount, bps). Residual goes to the SECOND part (counterparty),
 * never to platform, so platform never gets more than its share.
 */
export function splitByBasisPoints(
  amount: Money,
  platformBps: number,
): [platform: Money, counterparty: Money] {
  const platform = percentOf(amount, platformBps);
  const counterparty = subtract(amount, platform);
  return [platform, counterparty];
}

function assertSameCurrency(a: Money, b: Money): void {
  if (a.currency !== b.currency) {
    throw new TypeError(`Currency mismatch: ${a.currency} vs ${b.currency}`);
  }
}
