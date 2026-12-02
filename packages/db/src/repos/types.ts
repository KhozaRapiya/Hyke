/**
 * Repository interfaces — the boundary between the HTTP layer and storage.
 *
 * The API package depends only on these interfaces; real Drizzle implementations
 * live in drizzle.ts, and in-memory stubs live in the test helpers.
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

// ── Trip Requests ─────────────────────────────────────────────────────────────

export interface TripRepo {
  findById(id: string): Promise<TripRequest | null>;
  /** Open trips available for drivers to browse. */
  findOpen(): Promise<TripRequest[]>;
  insert(trip: TripRequest): Promise<void>;
  updateStatus(id: string, status: TripStatus): Promise<void>;
}

// ── Driver Offers ─────────────────────────────────────────────────────────────

export interface OfferRepo {
  findById(id: string): Promise<DriverOffer | null>;
  findByTripId(tripRequestId: string): Promise<DriverOffer[]>;
  insert(offer: DriverOffer): Promise<void>;
  updateStatus(id: string, status: OfferStatus): Promise<void>;
}

// ── Bookings ──────────────────────────────────────────────────────────────────

export interface BookingRepo {
  findById(id: string): Promise<Booking | null>;
  insert(booking: Booking): Promise<void>;
  updateStatus(id: string, status: BookingStatus): Promise<void>;
}

// ── Users ─────────────────────────────────────────────────────────────────────

export interface UserRepo {
  findById(id: string): Promise<User | null>;
  findByPhone(phone: string): Promise<User | null>;
  insert(user: User): Promise<void>;
  update(id: string, fields: Partial<Pick<User, 'name' | 'role'>>): Promise<void>;
  /** Store or replace the Expo push token for this user. */
  savePushToken(id: string, token: string): Promise<void>;
  /** Sync the denormalised driver verification status on the user row. */
  updateDriverStatus(id: string, status: DriverVerificationStatus): Promise<void>;
}

// ── Driver Verifications ──────────────────────────────────────────────────────

export interface DriverVerificationRepo {
  /** Most recent verification submission for this driver (or null). */
  findByDriverId(driverId: string): Promise<DriverVerification | null>;
  findById(id: string): Promise<DriverVerification | null>;
  insert(verification: DriverVerification): Promise<void>;
  updateStatus(
    id: string,
    status: Exclude<DriverVerificationStatus, 'unverified'>,
    notes?: string | null,
    reviewedAt?: Date | null,
  ): Promise<void>;
}

export type { DriverVerification, DriverVerificationStatus };

// ── OTPs ──────────────────────────────────────────────────────────────────────

export interface OtpRepo {
  insert(otp: Otp): Promise<void>;
  /** Latest unexpired, unused OTP for this user (or null). */
  findPending(userId: string): Promise<Otp | null>;
  markUsed(id: string, usedAt: Date): Promise<void>;
}

// ── Payment Tokens (schema-only in Phase 1b — no routes yet) ─────────────────

export interface PaymentToken {
  id: string;
  userId: string;
  gateway: string;
  token: string;
  last4: string | null;
  scheme: string | null;
  isDefault: boolean;
  createdAt: Date;
}

export interface PaymentTokenRepo {
  findByUserId(userId: string): Promise<PaymentToken[]>;
  insert(pt: PaymentToken): Promise<void>;
}

// Re-export UserRole for consumers that only import from @hyke/db
export type { UserRole };

// ── Convenience bundle ────────────────────────────────────────────────────────

export interface Repos {
  trips: TripRepo;
  offers: OfferRepo;
  bookings: BookingRepo;
  users: UserRepo;
  otps: OtpRepo;
  paymentTokens: PaymentTokenRepo;
  driverVerifications: DriverVerificationRepo;
}
