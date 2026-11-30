import { type Money } from './money.js';
import { type Route, type TripRequest } from './trip.js';
import { type DriverOffer } from './offer.js';

export type BookingStatus =
  | 'hold_pending'  // payment authorisation in progress at gateway
  | 'confirmed'     // hold placed; waiting for trip to start
  | 'in_progress'   // trip underway
  | 'completed'     // trip finished; fare settlement posted
  | 'cancelled';    // cancelled before or during trip

export type PaymentMethod = 'card' | 'cash';

export interface Booking {
  readonly id: string;
  readonly tripRequestId: string;
  readonly driverOfferId: string;
  readonly riderId: string;
  readonly driverId: string;
  readonly route: Route;
  readonly seatsBooked: number;
  /** Price per seat agreed between rider and driver. */
  readonly agreedPricePerSeat: Money;
  /** seatsBooked × agreedPricePerSeat. */
  readonly totalFare: Money;
  readonly paymentMethod: PaymentMethod;
  status: BookingStatus;
  readonly createdAt: Date;
}

export class BookingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BookingError';
  }
}

export interface CreateBookingInput {
  id: string;
  request: TripRequest;
  offer: DriverOffer;
  paymentMethod: PaymentMethod;
  now?: Date;
}

/**
 * Create a confirmed booking from an accepted offer.
 *
 * The offer must be in 'pending' status and must belong to the given request.
 * Initial status is 'hold_pending' — the caller is responsible for placing the
 * payment hold (card) or debiting the wallet (cash) before moving to 'confirmed'.
 */
export function createBooking(input: CreateBookingInput): Booking {
  const { id, request, offer, paymentMethod } = input;
  const now = input.now ?? new Date();

  if (offer.status !== 'pending') {
    throw new BookingError(
      `Offer must be in 'pending' status to create a booking, got '${offer.status}'`,
    );
  }
  if (offer.tripRequestId !== request.id) {
    throw new BookingError('Offer does not belong to this trip request');
  }

  const agreedPricePerSeat = offer.pricePerSeat;
  const totalFare: Money = {
    cents: agreedPricePerSeat.cents * BigInt(offer.seatsOffered),
    currency: agreedPricePerSeat.currency,
  };

  return {
    id,
    tripRequestId: request.id,
    driverOfferId: offer.id,
    riderId: request.riderId,
    driverId: offer.driverId,
    route: request.route,
    seatsBooked: offer.seatsOffered,
    agreedPricePerSeat,
    totalFare,
    paymentMethod,
    status: 'hold_pending',
    createdAt: now,
  };
}

/**
 * Transition a booking's status.
 * Enforces valid transitions:
 *   hold_pending → confirmed | cancelled
 *   confirmed    → in_progress | cancelled
 *   in_progress  → completed | cancelled
 */
export function transitionBooking(
  booking: Booking,
  newStatus: BookingStatus,
): void {
  const allowed: Record<BookingStatus, BookingStatus[]> = {
    hold_pending: ['confirmed', 'cancelled'],
    confirmed:    ['in_progress', 'cancelled'],
    in_progress:  ['completed', 'cancelled'],
    completed:    [],
    cancelled:    [],
  };

  const permittedNext = allowed[booking.status] ?? [];
  if (!permittedNext.includes(newStatus)) {
    throw new BookingError(
      `Invalid status transition: ${booking.status} → ${newStatus}`,
    );
  }
  booking.status = newStatus;
}
