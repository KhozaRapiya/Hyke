import { type Money, splitByBasisPoints } from './money.js';
import {
  type Posting,
  debit,
  credit,
  assertBalanced,
} from './ledger.js';
import {
  gatewayClearing,
  driverWallet,
  platformRevenue,
} from './accounts.js';
import { type RegionConfig } from './config.js';

export type PaymentMethod = 'card' | 'cash';

export interface FareSettlementInput {
  id: string;
  occurredAt: Date;
  driverId: string;
  agreedFare: Money;
  paymentMethod: PaymentMethod;
}

export interface FareOutcome {
  posting: Posting;
  commission: Money;
  driverNet: Money;
}

/**
 * Settle a completed fare.
 *
 * Card: gateway captured funds → split to driver wallet + platform revenue.
 * Cash: driver kept cash → commission is a debit from driver wallet.
 */
export function settleFare(
  input: FareSettlementInput,
  config: RegionConfig,
): FareOutcome {
  const { id, occurredAt, driverId, agreedFare, paymentMethod } = input;
  const [commission, driverNet] = splitByBasisPoints(agreedFare, config.commissionBps);

  let posting: Posting;

  if (paymentMethod === 'card') {
    // Gateway owed us the full fare; we split it.
    posting = {
      id,
      occurredAt,
      description: `Card fare settlement — driver ${driverId}`,
      legs: [
        debit(gatewayClearing(), agreedFare),     // gateway owes full amount (+)
        credit(driverWallet(driverId), driverNet), // driver earns net (−)
        credit(platformRevenue(), commission),      // platform earns commission (−)
      ],
    };
  } else {
    // Driver collected cash; commission is a debt from driver's wallet.
    posting = {
      id,
      occurredAt,
      description: `Cash fare settlement — driver ${driverId}`,
      legs: [
        debit(driverWallet(driverId), commission), // driver owes commission (+)
        credit(platformRevenue(), commission),      // platform earns commission (−)
      ],
    };
  }

  assertBalanced(posting);
  return { posting, commission, driverNet };
}
