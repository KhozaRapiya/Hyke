/**
 * Chart of accounts for the Hyke double-entry ledger.
 *
 * Sign convention: debits positive, credits negative; legs on a balanced posting sum to zero.
 * Raw liability/wallet balances sit negative; walletBalanceFromRaw() flips sign for display.
 */

export interface Account {
  readonly id: string;
}

/* ── Global accounts ──────────────────────────────────────────────────── */

/** Funds held at our banking partner (physical or virtual account). */
export const PLATFORM_BANK: Account = { id: 'platform_bank' };

/** Amount the payment gateway owes us (authorization / settlement in transit). */
export const GATEWAY_CLEARING: Account = { id: 'gateway_clearing' };

/** Platform revenue: commission earned on each settled fare. */
export const PLATFORM_REVENUE: Account = { id: 'platform_revenue' };

/** Convenience aliases for callers who prefer function-call style. */
export function platformBank(): Account { return PLATFORM_BANK; }
export function gatewayClearing(): Account { return GATEWAY_CLEARING; }
export function platformRevenue(): Account { return PLATFORM_REVENUE; }

/* ── Party-scoped accounts ────────────────────────────────────────────── */

/** Driver's earnings wallet (net of commission). Negative raw = owed to driver. */
export function driverWallet(driverId: string): Account {
  return { id: `driver_wallet:${driverId}` };
}

/** Rider's prepaid or escrow balance. Negative raw = owed to rider. */
export function riderWallet(riderId: string): Account {
  return { id: `rider_wallet:${riderId}` };
}

/** Rider's debt account for cash-trip commission shortfalls. Positive = rider owes platform. */
export function riderDebt(riderId: string): Account {
  return { id: `rider_debt:${riderId}` };
}
