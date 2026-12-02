/**
 * Drizzle ORM schema — Hyke core tables.
 *
 * All monetary amounts are stored as bigint cents (ZAR minor units).
 * IDs are UUIDs generated server-side.
 */

import {
  pgTable,
  text,
  integer,
  boolean,
  timestamp,
  bigint,
} from 'drizzle-orm/pg-core';

// ── Users ────────────────────────────────────────────────────────────────────

export const users = pgTable('users', {
  id:           text('id').primaryKey(),
  phone:        text('phone').notNull().unique(),
  name:         text('name'),
  /** UserRole: 'rider' | 'driver' */
  role:         text('role').notNull().default('rider'),
  /** Expo push notification token — null until the user registers from a device. */
  pushToken:    text('push_token'),
  /**
   * Denormalised driver verification status for fast online-checks.
   * DriverVerificationStatus: 'unverified' | 'pending' | 'under_review' | 'approved' | 'rejected'
   */
  driverStatus: text('driver_status').notNull().default('unverified'),
  createdAt:    timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// ── Driver Verifications ──────────────────────────────────────────────────────

export const driverVerifications = pgTable('driver_verifications', {
  id:              text('id').primaryKey(),
  driverId:        text('driver_id').notNull().references(() => users.id),
  idDocumentUrl:   text('id_document_url').notNull(),
  licenceUrl:      text('licence_url').notNull(),
  vehiclePhotoUrl: text('vehicle_photo_url').notNull(),
  selfieUrl:       text('selfie_url').notNull(),
  idNumber:        text('id_number').notNull(),
  /**
   * DriverVerificationStatus (excluding 'unverified'):
   * 'pending' | 'under_review' | 'approved' | 'rejected'
   */
  status:          text('status').notNull().default('pending'),
  /** Admin notes — required when rejecting, optional on approval. */
  notes:           text('notes'),
  submittedAt:     timestamp('submitted_at', { withTimezone: true }).notNull().defaultNow(),
  reviewedAt:      timestamp('reviewed_at', { withTimezone: true }),
});

// ── OTPs ─────────────────────────────────────────────────────────────────────

export const otps = pgTable('otps', {
  id:        text('id').primaryKey(),
  userId:    text('user_id').notNull().references(() => users.id),
  code:      text('code').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  usedAt:    timestamp('used_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// ── Payment Methods (tokenized) ───────────────────────────────────────────────

export const paymentMethods = pgTable('payment_methods', {
  id:        text('id').primaryKey(),
  userId:    text('user_id').notNull().references(() => users.id),
  /** 'peach' | 'stitch' | 'ozow' | 'capitec_pay' */
  gateway:   text('gateway').notNull(),
  /** Gateway-issued tokenized card/bank reference — never raw card numbers. */
  token:     text('token').notNull(),
  last4:     text('last4'),
  /** 'visa' | 'mastercard' | 'eft' */
  scheme:    text('scheme'),
  isDefault: boolean('is_default').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// ── Trip Requests ────────────────────────────────────────────────────────────

export const tripRequests = pgTable('trip_requests', {
  id:                  text('id').primaryKey(),
  riderId:             text('rider_id').notNull(),
  originCity:          text('origin_city').notNull(),
  destinationCity:     text('destination_city').notNull(),
  departureAt:         timestamp('departure_at', { withTimezone: true }).notNull(),
  seatsWanted:         integer('seats_wanted').notNull(),
  offerPerSeatCents:   bigint('offer_per_seat_cents', { mode: 'bigint' }).notNull(),
  currency:            text('currency').notNull().default('ZAR'),
  /** TripStatus */
  status:              text('status').notNull().default('open'),
  expiresAt:           timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt:           timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// ── Driver Offers ────────────────────────────────────────────────────────────

export const driverOffers = pgTable('driver_offers', {
  id:                  text('id').primaryKey(),
  tripRequestId:       text('trip_request_id').notNull()
                         .references(() => tripRequests.id),
  driverId:            text('driver_id').notNull(),
  pricePerSeatCents:   bigint('price_per_seat_cents', { mode: 'bigint' }).notNull(),
  currency:            text('currency').notNull().default('ZAR'),
  seatsOffered:        integer('seats_offered').notNull(),
  isCounter:           boolean('is_counter').notNull(),
  /** OfferStatus */
  status:              text('status').notNull().default('pending'),
  expiresAt:           timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt:           timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// ── Bookings ─────────────────────────────────────────────────────────────────

export const bookings = pgTable('bookings', {
  id:                       text('id').primaryKey(),
  tripRequestId:            text('trip_request_id').notNull()
                              .references(() => tripRequests.id),
  driverOfferId:            text('driver_offer_id').notNull()
                              .references(() => driverOffers.id),
  riderId:                  text('rider_id').notNull(),
  driverId:                 text('driver_id').notNull(),
  originCity:               text('origin_city').notNull(),
  destinationCity:          text('destination_city').notNull(),
  departureAt:              timestamp('departure_at', { withTimezone: true }).notNull(),
  seatsBooked:              integer('seats_booked').notNull(),
  agreedPricePerSeatCents:  bigint('agreed_price_per_seat_cents', { mode: 'bigint' }).notNull(),
  currency:                 text('currency').notNull().default('ZAR'),
  /** 'card' | 'cash' */
  paymentMethod:            text('payment_method').notNull(),
  /** BookingStatus */
  status:                   text('status').notNull().default('hold_pending'),
  createdAt:                timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
