import { describe, it, expect, beforeEach } from 'vitest';
import { buildApp } from '../app.js';
import { makeInMemoryRepos } from './helpers/in-memory-repos.js';
import type { FastifyInstance } from 'fastify';

const DEPARTURE = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

let app: FastifyInstance;
let bookingId: string;

/** Create a trip, submit a matching offer, and have the rider accept it. */
async function createBooking(paymentMethod: 'card' | 'cash' = 'card') {
  const trip = await app.inject({
    method: 'POST', url: '/trips',
    payload: {
      riderId: 'rider-1', originCity: 'Pretoria', destinationCity: 'Bloemfontein',
      departureAt: DEPARTURE, seatsWanted: 1, offerPerSeatCents: 18_000,
    },
  });
  const tripId = trip.json().id;

  const offer = await app.inject({
    method: 'POST', url: `/trips/${tripId}/offers`,
    payload: { driverId: 'driver-1', pricePerSeatCents: 18_000, seatsOffered: 1 },
  });
  const offerId = offer.json().id;

  const respond = await app.inject({
    method: 'POST', url: `/offers/${offerId}/respond`,
    payload: { decision: 'accept', paymentMethod },
  });
  return respond.json().booking.id as string;
}

beforeEach(async () => {
  app = buildApp(makeInMemoryRepos());
  await app.ready();
  bookingId = await createBooking();
});

describe('GET /bookings/:id', () => {
  it('returns booking details', async () => {
    const res = await app.inject({ method: 'GET', url: `/bookings/${bookingId}` });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.id).toBe(bookingId);
    expect(body.status).toBe('hold_pending');
    expect(body.riderId).toBe('rider-1');
    expect(body.driverId).toBe('driver-1');
    expect(body.seatsBooked).toBe(1);
    expect(body.totalFare.cents).toBe(18_000);
  });

  it('returns 404 for unknown booking', async () => {
    const res = await app.inject({ method: 'GET', url: '/bookings/no-such-booking' });
    expect(res.statusCode).toBe(404);
  });
});

describe('PATCH /bookings/:id/status', () => {
  it('transitions hold_pending → confirmed', async () => {
    const res = await app.inject({
      method: 'PATCH', url: `/bookings/${bookingId}/status`,
      payload: { status: 'confirmed' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().status).toBe('confirmed');
  });

  it('full journey: hold_pending → confirmed → in_progress → completed', async () => {
    for (const status of ['confirmed', 'in_progress', 'completed'] as const) {
      const res = await app.inject({
        method: 'PATCH', url: `/bookings/${bookingId}/status`,
        payload: { status },
      });
      expect(res.statusCode).toBe(200);
      expect(res.json().status).toBe(status);
    }
  });

  it('returns 422 for invalid transition (hold_pending → completed)', async () => {
    const res = await app.inject({
      method: 'PATCH', url: `/bookings/${bookingId}/status`,
      payload: { status: 'completed' },
    });
    expect(res.statusCode).toBe(422);
  });

  it('returns 400 for unknown status', async () => {
    const res = await app.inject({
      method: 'PATCH', url: `/bookings/${bookingId}/status`,
      payload: { status: 'flying' },
    });
    expect(res.statusCode).toBe(400);
  });

  it('returns 404 for unknown booking', async () => {
    const res = await app.inject({
      method: 'PATCH', url: '/bookings/ghost/status',
      payload: { status: 'confirmed' },
    });
    expect(res.statusCode).toBe(404);
  });
});
