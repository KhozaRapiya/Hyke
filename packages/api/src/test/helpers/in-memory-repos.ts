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
  User,
  UserRole,
  Otp,
  DriverVerification,
  DriverVerificationStatus,
} from '@hyke/core';
import type { Repos, PaymentToken } from '@hyke/db';

export function makeInMemoryRepos(): Repos {
  const tripMap                = new Map<string, TripRequest>();
  const offerMap               = new Map<string, DriverOffer>();
  const bookingMap             = new Map<string, Booking>();
  const userMap                = new Map<string, User>();
  const userByPhone            = new Map<string, string>();       // phone → id
  const otpMap                 = new Map<string, Otp>();
  const paymentTokenMap        = new Map<string, PaymentToken>();
  const driverVerificationMap  = new Map<string, DriverVerification>();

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

    users: {
      async findById(id)       { return userMap.get(id) ?? null; },
      async findByPhone(phone) {
        const id = userByPhone.get(phone);
        return id ? (userMap.get(id) ?? null) : null;
      },
      async insert(user) {
        userMap.set(user.id, user);
        userByPhone.set(user.phone, user.id);
      },
      async update(id, fields) {
        const u = userMap.get(id);
        if (!u) return;
        if (fields.name !== undefined) u.name = fields.name;
        if (fields.role !== undefined) u.role = fields.role as UserRole;
      },
      async savePushToken(id, token) {
        const u = userMap.get(id);
        if (u) u.pushToken = token;
      },
      async updateDriverStatus(id, status) {
        const u = userMap.get(id);
        if (u) u.driverStatus = status;
      },
    },

    otps: {
      async insert(otp) { otpMap.set(otp.id, otp); },
      async findPending(userId) {
        const now = new Date();
        const pending = [...otpMap.values()].find(
          o => o.userId === userId && o.usedAt === null && now < o.expiresAt,
        );
        return pending ?? null;
      },
      async markUsed(id, usedAt) {
        const o = otpMap.get(id);
        // Otp is readonly; replace the entry with an updated copy
        if (o) otpMap.set(id, { ...o, usedAt });
      },
    },

    paymentTokens: {
      async findByUserId(userId) {
        return [...paymentTokenMap.values()].filter(pt => pt.userId === userId);
      },
      async insert(pt) { paymentTokenMap.set(pt.id, pt); },
    },

    driverVerifications: {
      async findByDriverId(driverId) {
        const all = [...driverVerificationMap.values()]
          .filter(v => v.driverId === driverId)
          .sort((a, b) => a.submittedAt.getTime() - b.submittedAt.getTime());
        return all[all.length - 1] ?? null;
      },
      async findById(id) {
        return driverVerificationMap.get(id) ?? null;
      },
      async insert(verification) {
        driverVerificationMap.set(verification.id, { ...verification });
      },
      async updateStatus(id, status, notes, reviewedAt) {
        const v = driverVerificationMap.get(id);
        if (v) {
          v.status     = status as Exclude<DriverVerificationStatus, 'unverified'>;
          v.notes      = notes ?? null;
          v.reviewedAt = reviewedAt ?? null;
        }
      },
    },
  };
}
