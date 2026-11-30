import { type Money, money, subtract, compare } from './money.js';
import { type Posting, debit, credit, assertBalanced } from './ledger.js';
import { driverWallet, platformBank, platformRevenue } from './accounts.js';
import { type RegionConfig } from './config.js';

export type WalletStanding = 'ok' | 'blocked';

export interface WalletState {
  driverId: string;
  /** Raw ledger balance — negative means driver is owed money, positive means driver owes us. */
  rawBalance: Money;
}

/**
 * Returns the display balance (what the driver sees in the app).
 * We flip the sign because a negative raw balance = positive display balance.
 */
export function walletBalanceFromRaw(raw: Money): Money {
  return { cents: -raw.cents, currency: raw.currency };
}

/**
 * Is the driver allowed to go online / accept new trips?
 * Blocked if raw balance > |walletFloor| (i.e. they're too deep in debt).
 */
export function standing(state: WalletState, config: RegionConfig): WalletStanding {
  // walletFloorCents is negative (e.g. −15_000n)
  // driver is blocked if rawBalance > |floor| (more negative = deeper in debt)
  if (state.rawBalance.cents < config.walletFloorCents) {
    return 'blocked';
  }
  return 'ok';
}

/** Activation deposit posting — R100 from driver into platform bank, R50 locked in wallet. */
export function activateWallet(
  id: string,
  occurredAt: Date,
  driverId: string,
  config: RegionConfig,
): Posting {
  const deposit = money(config.activationDepositCents, config.currency);
  const p: Posting = {
    id,
    occurredAt,
    description: `Wallet activation — driver ${driverId}`,
    legs: [
      debit(platformBank(), deposit),
      credit(driverWallet(driverId), deposit),
    ],
  };
  assertBalanced(p);
  return p;
}

/** Driver tops up their wallet via card or EFT. */
export function topUp(
  id: string,
  occurredAt: Date,
  driverId: string,
  amount: Money,
): Posting {
  const p: Posting = {
    id,
    occurredAt,
    description: `Wallet top-up — driver ${driverId}`,
    legs: [
      debit(platformBank(), amount),
      credit(driverWallet(driverId), amount),
    ],
  };
  assertBalanced(p);
  return p;
}

/** Penalty posting — debited from driver wallet (e.g. cancellation penalty). */
export function penalise(
  id: string,
  occurredAt: Date,
  driverId: string,
  amount: Money,
  reason: string,
): Posting {
  const p: Posting = {
    id,
    occurredAt,
    description: `Penalty — driver ${driverId}: ${reason}`,
    legs: [
      debit(driverWallet(driverId), amount),
      credit(platformRevenue(), amount),
    ],
  };
  assertBalanced(p);
  return p;
}
