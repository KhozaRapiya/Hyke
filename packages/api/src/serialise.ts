/**
 * JSON-safe representations of domain types.
 *
 * BigInt and Date are not JSON-serialisable by default.
 * Routes convert domain objects to these shapes before replying.
 */

import type {
  TripRequest,
  DriverOffer,
  Booking,
  User,
  DriverVerification,
} from '@hyke/core';

/** Convert bigint cents → number. Safe for all realistic ZAR amounts. */
function cents(c: bigint): number {
  return Number(c);
}

export function serialiseTrip(t: TripRequest) {
  return {
    id:              t.id,
    riderId:         t.riderId,
    route: {
      originCity:      t.route.originCity,
      destinationCity: t.route.destinationCity,
      departureAt:     t.route.departureAt.toISOString(),
    },
    seatsWanted:     t.seatsWanted,
    offerPerSeat:    { cents: cents(t.offerPerSeat.cents), currency: t.offerPerSeat.currency },
    totalOffer:      { cents: cents(t.totalOffer.cents),   currency: t.totalOffer.currency },
    status:          t.status,
    expiresAt:       t.expiresAt.toISOString(),
    createdAt:       t.createdAt.toISOString(),
  };
}

export function serialiseOffer(o: DriverOffer) {
  return {
    id:             o.id,
    tripRequestId:  o.tripRequestId,
    driverId:       o.driverId,
    pricePerSeat:   { cents: cents(o.pricePerSeat.cents), currency: o.pricePerSeat.currency },
    seatsOffered:   o.seatsOffered,
    isCounter:      o.isCounter,
    status:         o.status,
    expiresAt:      o.expiresAt.toISOString(),
    createdAt:      o.createdAt.toISOString(),
  };
}

export function serialiseUser(u: User) {
  return {
    id:           u.id,
    phone:        u.phone,
    name:         u.name,
    role:         u.role,
    driverStatus: u.driverStatus,
    createdAt:    u.createdAt.toISOString(),
  };
}

export function serialiseDriverVerification(v: DriverVerification) {
  return {
    id:              v.id,
    driverId:        v.driverId,
    idDocumentUrl:   v.idDocumentUrl,
    licenceUrl:      v.licenceUrl,
    vehiclePhotoUrl: v.vehiclePhotoUrl,
    selfieUrl:       v.selfieUrl,
    idNumber:        v.idNumber,
    status:          v.status,
    notes:           v.notes,
    submittedAt:     v.submittedAt.toISOString(),
    reviewedAt:      v.reviewedAt ? v.reviewedAt.toISOString() : null,
  };
}

export function serialiseBooking(b: Booking) {
  return {
    id:                  b.id,
    tripRequestId:       b.tripRequestId,
    driverOfferId:       b.driverOfferId,
    riderId:             b.riderId,
    driverId:            b.driverId,
    route: {
      originCity:      b.route.originCity,
      destinationCity: b.route.destinationCity,
      departureAt:     b.route.departureAt.toISOString(),
    },
    seatsBooked:         b.seatsBooked,
    agreedPricePerSeat:  { cents: cents(b.agreedPricePerSeat.cents), currency: b.agreedPricePerSeat.currency },
    totalFare:           { cents: cents(b.totalFare.cents),          currency: b.totalFare.currency },
    paymentMethod:       b.paymentMethod,
    status:              b.status,
    createdAt:           b.createdAt.toISOString(),
  };
}
