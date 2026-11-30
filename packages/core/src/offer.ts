import { type Money } from './money.js';
import { type TripRequest } from './trip.js';
import { type RegionConfig } from './config.js';

export type OfferStatus =
  | 'pending'    // in flight — awaiting rider response
  | 'accepted'   // rider accepted; booking being created
  | 'rejected'   // rider rejected the counter-offer
  | 'expired'    // rider did not respond in time
  | 'withdrawn'; // driver withdrew before rider responded

/**
 * A driver's response to a TripRequest.
 *
 * If pricePerSeat === request.offerPerSeat → direct match (no rider action needed).
 * If pricePerSeat !== request.offerPerSeat → counter-offer; rider must accept or reject.
 *
 * One round only: rider cannot counter back.
 */
export interface DriverOffer {
  readonly id: string;
  readonly tripRequestId: string;
  readonly driverId: string;
  readonly pricePerSeat: Money;
  /** How many of the rider's requested seats the driver is offering. */
  readonly seatsOffered: number;
  /**
   * True when the driver's price differs from the rider's offer.
   * A counter requires explicit rider acceptance before a booking is created.
   */
  readonly isCounter: boolean;
  status: OfferStatus;
  readonly createdAt: Date;
  readonly expiresAt: Date;
}

export class OfferError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OfferError';
  }
}

export interface SubmitOfferInput {
  id: string;
  driverId: string;
  request: TripRequest;
  pricePerSeat: Money;
  seatsOffered: number;
  config: RegionConfig;
  now?: Date;
}

/**
 * Submit a driver offer against an open (or negotiating) trip request.
 *
 * Validates:
 *  - Request is still open/negotiating and not expired
 *  - seatsOffered ∈ [1, request.seatsWanted]
 *  - pricePerSeat > 0 and same currency as the request
 */
export function submitDriverOffer(input: SubmitOfferInput): DriverOffer {
  const { id, driverId, request, pricePerSeat, seatsOffered, config } = input;
  const now = input.now ?? new Date();

  if (request.status !== 'open' && request.status !== 'negotiating') {
    throw new OfferError(
      `Cannot submit offer on request with status '${request.status}'`,
    );
  }
  if (now >= request.expiresAt) {
    throw new OfferError('Trip request has expired');
  }
  if (seatsOffered < 1 || seatsOffered > request.seatsWanted) {
    throw new OfferError(
      `seatsOffered (${seatsOffered}) must be 1–${request.seatsWanted}`,
    );
  }
  if (pricePerSeat.currency !== request.offerPerSeat.currency) {
    throw new OfferError(
      `Currency mismatch: driver offers ${pricePerSeat.currency}, request is ${request.offerPerSeat.currency}`,
    );
  }
  if (pricePerSeat.cents <= 0n) {
    throw new OfferError('pricePerSeat must be positive');
  }

  const isCounter = pricePerSeat.cents !== request.offerPerSeat.cents;

  return {
    id,
    tripRequestId: request.id,
    driverId,
    pricePerSeat,
    seatsOffered,
    isCounter,
    status: 'pending',
    createdAt: now,
    expiresAt: new Date(now.getTime() + config.driverOfferExpiryMs),
  };
}

export type RiderDecision = 'accept' | 'reject';

export interface RiderResponseInput {
  offer: DriverOffer;
  decision: RiderDecision;
  now?: Date;
}

export interface RiderResponseResult {
  accepted: boolean;
}

/**
 * Rider responds to a counter-offer.
 * Returns { accepted: true } if the rider accepted, { accepted: false } if rejected.
 * Throws if the offer is not in a respondable state or has expired.
 */
export function riderRespondToOffer(input: RiderResponseInput): RiderResponseResult {
  const { offer, decision } = input;
  const now = input.now ?? new Date();

  if (offer.status !== 'pending') {
    throw new OfferError(
      `Cannot respond to offer with status '${offer.status}'`,
    );
  }
  if (now >= offer.expiresAt) {
    throw new OfferError('Offer has expired — driver must resubmit');
  }

  return { accepted: decision === 'accept' };
}
