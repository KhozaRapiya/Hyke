import { type Money, add } from './money.js';
import { type Account } from './accounts.js';

export interface Leg {
  readonly account: Account;
  /** Positive = debit, negative = credit. */
  readonly amount: Money;
}

export interface Posting {
  readonly id: string;
  readonly occurredAt: Date;
  readonly description: string;
  readonly legs: readonly Leg[];
}

export class UnbalancedPostingError extends Error {
  constructor(public readonly offBy: bigint) {
    super(`Posting is unbalanced by ${offBy} cents`);
    this.name = 'UnbalancedPostingError';
  }
}

/** Debit leg — positive amount. */
export function debit(account: Account, amount: Money): Leg {
  if (amount.cents < 0n) throw new RangeError('debit amount must be non-negative');
  return { account, amount };
}

/** Credit leg — stored as negative amount. */
export function credit(account: Account, amount: Money): Leg {
  if (amount.cents < 0n) throw new RangeError('credit amount must be non-negative');
  return { account, amount: { cents: -amount.cents, currency: amount.currency } };
}

/**
 * Throws UnbalancedPostingError if the legs do not sum to zero.
 * Always called before persisting.
 */
export function assertBalanced(posting: Posting): void {
  const total = posting.legs.reduce(
    (acc, leg) => acc + leg.amount.cents,
    0n,
  );
  if (total !== 0n) throw new UnbalancedPostingError(total);
}

/** Convenience factory — asserts balance on construction. */
export function posting(draft: Omit<Posting, never>): Posting {
  assertBalanced(draft);
  return draft;
}
