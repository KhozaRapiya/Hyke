/**
 * In-memory repo stubs for API tests.
 *
 * Returns a fresh set of repos for each test suite so state doesn't leak.
 */

import type {
  TripRequest,
  TripStatus,
  DriverOffer,
  OfferStatus,
  Booking,
  BookingStatus,
} from '@hyke/core';
import type { Repos } from '@hyke/db';

export function makeInMemoryRepos(): Repos {
  const tripMap    = new Map<string, TripRequest>();
  const offerMap   = new Map<string, DriverOffer>();
  const bookingMap = new Map<string, Booking>();

  return {
    trips: {
      async findById(id)       { return tripMap.get(id) ?? null; },
      async findOpen()         { return [...tripMap.values()].filter(t => t.status === 'open'); },
      async insert(trip)       { tripMap.set(trip.id, trip); },
      async updateStatus(id, status) {
        const t = tripMap.get(id);
        if (t) t.status = status as TripStatus;
      },
    },

    offers: {
      async findById(id)         { return offerMap.get(id) ?? null; },
      async findByTripId(tripId) {
        return [...offerMap.values()].filter(o => o.tripRequestId === tripId);
      },
      async insert(offer)        { offerMap.set(offer.id, offer); },
      async updateStatus(id, status) {
        const o = offerMap.get(id);
        if (o) o.status = status as OfferStatus;
      },
    },

    bookings: {
      async findById(id)       { return bookingMap.get(id) ?? null; },
      async insert(booking)    { bookingMap.set(booking.id, booking); },
      async updateStatus(id, status) {
        const b = bookingMap.get(id);
        if (b) b.status = status as BookingStatus;
      },
    },
  };
}
