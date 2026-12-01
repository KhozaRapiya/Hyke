/**
 * Drizzle ORM implementations of the repo interfaces.
 *
 * These are used in production. Tests use in-memory stubs instead.
 */

import { eq, and, isNull, gt } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import type {
  TripRequest,
  TripStatus,
  DriverOffer,
  OfferStatus,
  Booking,
  BookingStatus,
  PaymentMethod,
  User,
  UserRole,
  Otp,
} from '@hyke/core';
import { money } from '@hyke/core';
import { tripRequests, driverOffers, bookings, users, otps, paymentMethods } from '../schema.js';
import type { TripRepo, OfferRepo, BookingRepo, UserRepo, OtpRepo, PaymentTokenRepo, PaymentToken } from './types.js';

type DB = NodePgDatabase<Record<string, never>>;

// ── Helpers ───────────────────────────────────────────────────────────────────

function rowToTrip(row: typeof tripRequests.$inferSelect): TripRequest {
  return {
    id:             row.id,
    riderId:        row.riderId,
    route: {
      originCity:      row.originCity,
      destinationCity: row.destinationCity,
      departureAt:     row.departureAt,
    },
    seatsWanted:    row.seatsWanted,
    offerPerSeat:   money(row.offerPerSeatCents, 'ZAR'),
    totalOffer:     money(row.offerPerSeatCents * BigInt(row.seatsWanted), 'ZAR'),
    status:         row.status as TripStatus,
    createdAt:      row.createdAt,
    expiresAt:      row.expiresAt,
  };
}

function rowToOffer(row: typeof driverOffers.$inferSelect): DriverOffer {
  return {
    id:             row.id,
    tripRequestId:  row.tripRequestId,
    driverId:       row.driverId,
    pricePerSeat:   money(row.pricePerSeatCents, 'ZAR'),
    seatsOffered:   row.seatsOffered,
    isCounter:      row.isCounter,
    status:         row.status as OfferStatus,
    createdAt:      row.createdAt,
    expiresAt:      row.expiresAt,
  };
}

function rowToBooking(row: typeof bookings.$inferSelect): Booking {
  return {
    id:                  row.id,
    tripRequestId:       row.tripRequestId,
    driverOfferId:       row.driverOfferId,
    riderId:             row.riderId,
    driverId:            row.driverId,
    route: {
      originCity:      row.originCity,
      destinationCity: row.destinationCity,
      departureAt:     row.departureAt,
    },
    seatsBooked:         row.seatsBooked,
    agreedPricePerSeat:  money(row.agreedPricePerSeatCents, 'ZAR'),
    totalFare:           money(row.agreedPricePerSeatCents * BigInt(row.seatsBooked), 'ZAR'),
    paymentMethod:       row.paymentMethod as PaymentMethod,
    status:              row.status as BookingStatus,
    createdAt:           row.createdAt,
  };
}

// ── TripRepo ──────────────────────────────────────────────────────────────────

export function makeTripRepo(db: DB): TripRepo {
  return {
    async findById(id) {
      const rows = await db.select().from(tripRequests).where(eq(tripRequests.id, id));
      return rows[0] ? rowToTrip(rows[0]) : null;
    },

    async findOpen() {
      const rows = await db.select().from(tripRequests)
        .where(eq(tripRequests.status, 'open'));
      return rows.map(rowToTrip);
    },

    async insert(trip) {
      await db.insert(tripRequests).values({
        id:                trip.id,
        riderId:           trip.riderId,
        originCity:        trip.route.originCity,
        destinationCity:   trip.route.destinationCity,
        departureAt:       trip.route.departureAt,
        seatsWanted:       trip.seatsWanted,
        offerPerSeatCents: trip.offerPerSeat.cents,
        currency:          trip.offerPerSeat.currency,
        status:            trip.status,
        expiresAt:         trip.expiresAt,
        createdAt:         trip.createdAt,
      });
    },

    async updateStatus(id, status) {
      await db.update(tripRequests)
        .set({ status })
        .where(eq(tripRequests.id, id));
    },
  };
}

// ── OfferRepo ─────────────────────────────────────────────────────────────────

export function makeOfferRepo(db: DB): OfferRepo {
  return {
    async findById(id) {
      const rows = await db.select().from(driverOffers).where(eq(driverOffers.id, id));
      return rows[0] ? rowToOffer(rows[0]) : null;
    },

    async findByTripId(tripRequestId) {
      const rows = await db.select().from(driverOffers)
        .where(eq(driverOffers.tripRequestId, tripRequestId));
      return rows.map(rowToOffer);
    },

    async insert(offer) {
      await db.insert(driverOffers).values({
        id:                offer.id,
        tripRequestId:     offer.tripRequestId,
        driverId:          offer.driverId,
        pricePerSeatCents: offer.pricePerSeat.cents,
        currency:          offer.pricePerSeat.currency,
        seatsOffered:      offer.seatsOffered,
        isCounter:         offer.isCounter,
        status:            offer.status,
        expiresAt:         offer.expiresAt,
        createdAt:         offer.createdAt,
      });
    },

    async updateStatus(id, status) {
      await db.update(driverOffers)
        .set({ status })
        .where(eq(driverOffers.id, id));
    },
  };
}

// ── BookingRepo ───────────────────────────────────────────────────────────────

export function makeBookingRepo(db: DB): BookingRepo {
  return {
    async findById(id) {
      const rows = await db.select().from(bookings).where(eq(bookings.id, id));
      return rows[0] ? rowToBooking(rows[0]) : null;
    },

    async insert(booking) {
      await db.insert(bookings).values({
        id:                      booking.id,
        tripRequestId:           booking.tripRequestId,
        driverOfferId:           booking.driverOfferId,
        riderId:                 booking.riderId,
        driverId:                booking.driverId,
        originCity:              booking.route.originCity,
        destinationCity:         booking.route.destinationCity,
        departureAt:             booking.route.departureAt,
        seatsBooked:             booking.seatsBooked,
        agreedPricePerSeatCents: booking.agreedPricePerSeat.cents,
        currency:                booking.agreedPricePerSeat.currency,
        paymentMethod:           booking.paymentMethod,
        status:                  booking.status,
        createdAt:               booking.createdAt,
      });
    },

    async updateStatus(id, status) {
      await db.update(bookings)
        .set({ status })
        .where(eq(bookings.id, id));
    },
  };
}

// ── UserRepo ──────────────────────────────────────────────────────────────────

function rowToUser(row: typeof users.$inferSelect): User {
  return {
    id:        row.id,
    phone:     row.phone,
    name:      row.name ?? null,
    role:      row.role as UserRole,
    pushToken: row.pushToken ?? null,
    createdAt: row.createdAt,
  };
}

export function makeUserRepo(db: DB): UserRepo {
  return {
    async findById(id) {
      const rows = await db.select().from(users).where(eq(users.id, id));
      return rows[0] ? rowToUser(rows[0]) : null;
    },

    async findByPhone(phone) {
      const rows = await db.select().from(users).where(eq(users.phone, phone));
      return rows[0] ? rowToUser(rows[0]) : null;
    },

    async insert(user) {
      await db.insert(users).values({
        id:        user.id,
        phone:     user.phone,
        name:      user.name ?? undefined,
        role:      user.role,
        createdAt: user.createdAt,
      });
    },

    async update(id, fields) {
      const patch: Record<string, unknown> = {};
      if (fields.name !== undefined) patch['name'] = fields.name;
      if (fields.role !== undefined) patch['role'] = fields.role;
      if (Object.keys(patch).length) {
        await db.update(users).set(patch).where(eq(users.id, id));
      }
    },

    async savePushToken(id, token) {
      await db.update(users).set({ pushToken: token }).where(eq(users.id, id));
    },
  };
}

// ── OtpRepo ───────────────────────────────────────────────────────────────────

function rowToOtp(row: typeof otps.$inferSelect): Otp {
  return {
    id:        row.id,
    userId:    row.userId,
    code:      row.code,
    expiresAt: row.expiresAt,
    usedAt:    row.usedAt ?? null,
    createdAt: row.createdAt,
  };
}

export function makeOtpRepo(db: DB): OtpRepo {
  return {
    async insert(otp) {
      await db.insert(otps).values({
        id:        otp.id,
        userId:    otp.userId,
        code:      otp.code,
        expiresAt: otp.expiresAt,
        createdAt: otp.createdAt,
      });
    },

    async findPending(userId) {
      const now = new Date();
      const rows = await db.select().from(otps).where(
        and(
          eq(otps.userId, userId),
          isNull(otps.usedAt),
          gt(otps.expiresAt, now),
        ),
      );
      return rows[0] ? rowToOtp(rows[0]) : null;
    },

    async markUsed(id, usedAt) {
      await db.update(otps).set({ usedAt }).where(eq(otps.id, id));
    },
  };
}

// ── PaymentTokenRepo ──────────────────────────────────────────────────────────

function rowToPaymentToken(row: typeof paymentMethods.$inferSelect): PaymentToken {
  return {
    id:        row.id,
    userId:    row.userId,
    gateway:   row.gateway,
    token:     row.token,
    last4:     row.last4 ?? null,
    scheme:    row.scheme ?? null,
    isDefault: row.isDefault,
    createdAt: row.createdAt,
  };
}

export function makePaymentTokenRepo(db: DB): PaymentTokenRepo {
  return {
    async findByUserId(userId) {
      const rows = await db.select().from(paymentMethods)
        .where(eq(paymentMethods.userId, userId));
      return rows.map(rowToPaymentToken);
    },

    async insert(pt) {
      await db.insert(paymentMethods).values({
        id:        pt.id,
        userId:    pt.userId,
        gateway:   pt.gateway,
        token:     pt.token,
        last4:     pt.last4 ?? undefined,
        scheme:    pt.scheme ?? undefined,
        isDefault: pt.isDefault,
        createdAt: pt.createdAt,
      });
    },
  };
}
