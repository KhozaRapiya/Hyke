import { type Money } from './money.js';
import { type RegionConfig } from './config.js';

export type TripStatus =
  | 'open'          // accepting driver offers
  | 'negotiating'   // at least one offer/counter in flight
  | 'booked'        // at least one booking confirmed
  | 'in_progress'   // trip underway
  | 'completed'
  | 'cancelled'
  | 'expired';      // no driver accepted before timeout

export interface Route {
  originCity: string;
  destinationCity: string;
  /** Approximate departure time. */
  departureAt: Date;
}

export interface TripRequest {
  readonly id: string;
  readonly riderId: string;
  readonly route: Route;
  /** Number of seats the rider wants (1–maxSeatsPerBooking). */
  readonly seatsWanted: number;
  /** Rider's opening offer — what they're willing to pay per seat. */
  readonly offerPerSeat: Money;
  /** Convenience: seatsWanted × offerPerSeat. */
  readonly totalOffer: Money;
  status: TripStatus;
  readonly createdAt: Date;
  /** Request auto-expires if no booking is confirmed by this time. */
  readonly expiresAt: Date;
}

export class TripRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TripRequestError';
  }
}

export interface CreateTripRequestInput {
  id: string;
  riderId: string;
  route: Route;
  seatsWanted: number;
  offerPerSeat: Money;
  config: RegionConfig;
  now?: Date;
}

/**
 * Create a new trip request.
 *
 * Validates:
 *  - seats in range [1, config.maxSeatsPerBooking]
 *  - offerPerSeat ≥ config.minOfferCents
 *  - departure is in the future
 */
export function createTripRequest(input: CreateTripRequestInput): TripRequest {
  const { id, riderId, route, seatsWanted, offerPerSeat, config } = input;
  const now = input.now ?? new Date();

  if (seatsWanted < 1 || seatsWanted > config.maxSeatsPerBooking) {
    throw new TripRequestError(
      `seatsWanted must be 1–${config.maxSeatsPerBooking}, got ${seatsWanted}`,
    );
  }
  if (offerPerSeat.cents <= 0n) {
    throw new TripRequestError('offerPerSeat must be greater than zero');
  }
  if (offerPerSeat.cents < config.minOfferCents) {
    throw new TripRequestError(
      `offerPerSeat R${offerPerSeat.cents / 100n} is below minimum R${config.minOfferCents / 100n}`,
    );
  }
  if (route.departureAt <= now) {
    throw new TripRequestError('departureAt must be in the future');
  }
  if (!route.originCity.trim() || !route.destinationCity.trim()) {
    throw new TripRequestError('Route cities must not be empty');
  }

  const totalOffer: Money = {
    cents: offerPerSeat.cents * BigInt(seatsWanted),
    currency: offerPerSeat.currency,
  };

  return {
    id,
    riderId,
    route,
    seatsWanted,
    offerPerSeat,
    totalOffer,
    status: 'open',
    createdAt: now,
    expiresAt: new Date(now.getTime() + config.tripRequestExpiryMs),
  };
}
