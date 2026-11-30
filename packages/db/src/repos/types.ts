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

// ── Convenience bundle ────────────────────────────────────────────────────────

export interface Repos {
  trips: TripRepo;
  offers: OfferRepo;
  bookings: BookingRepo;
}
