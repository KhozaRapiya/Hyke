import { describe, it, expect, beforeEach } from 'vitest';
import { buildApp } from '../app.js';
import { makeInMemoryRepos } from './helpers/in-memory-repos.js';
import type { FastifyInstance } from 'fastify';

const DEPARTURE = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

const TRIP_BODY = {
  riderId:           'rider-1',
  originCity:        'Johannesburg',
  destinationCity:   'Durban',
  departureAt:       DEPARTURE,
  seatsWanted:       2,
  offerPerSeatCents: 20_000,  // R200/seat
};

let app: FastifyInstance;
let tripId: string;

beforeEach(async () => {
  app = buildApp(makeInMemoryRepos());
  await app.ready();

  // Create a trip to offer against
  const res = await app.inject({ method: 'POST', url: '/trips', payload: TRIP_BODY });
  tripId = res.json().id;
});

describe('POST /trips/:tripId/offers', () => {
  it('driver submits a direct-match offer (not a counter)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: `/trips/${tripId}/offers`,
      payload: { driverId: 'driver-1', pricePerSeatCents: 20_000, seatsOffered: 2 },
    });
    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.isCounter).toBe(false);
    expect(body.status).toBe('pending');
    expect(body.tripRequestId).toBe(tripId);
    expect(body.pricePerSeat.cents).toBe(20_000);
  });

  it('driver submits a counter-offer (higher price)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: `/trips/${tripId}/offers`,
      payload: { driverId: 'driver-1', pricePerSeatCents: 25_000, seatsOffered: 2 },
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().isCounter).toBe(true);
  });

  it('returns 404 for unknown trip', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/trips/no-such-trip/offers',
      payload: { driverId: 'driver-1', pricePerSeatCents: 20_000, seatsOffered: 2 },
    });
    expect(res.statusCode).toBe(404);
  });

  it('returns 422 when seatsOffered exceeds seatsWanted', async () => {
    const res = await app.inject({
      method: 'POST',
      url: `/trips/${tripId}/offers`,
      payload: { driverId: 'driver-1', pricePerSeatCents: 20_000, seatsOffered: 3 },
    });
    expect(res.statusCode).toBe(422);
  });

  it('marks trip as negotiating after first offer', async () => {
    await app.inject({
      method: 'POST',
      url: `/trips/${tripId}/offers`,
      payload: { driverId: 'driver-1', pricePerSeatCents: 20_000, seatsOffered: 2 },
    });
    const trip = await app.inject({ method: 'GET', url: `/trips/${tripId}` });
    expect(trip.json().status).toBe('negotiating');
  });
});

describe('GET /trips/:tripId/offers', () => {
  it('returns empty list when no offers', async () => {
    const res = await app.inject({ method: 'GET', url: `/trips/${tripId}/offers` });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual([]);
  });

  it('returns offers after they are submitted', async () => {
    await app.inject({
      method: 'POST', url: `/trips/${tripId}/offers`,
      payload: { driverId: 'driver-1', pricePerSeatCents: 20_000, seatsOffered: 2 },
    });
    const res = await app.inject({ method: 'GET', url: `/trips/${tripId}/offers` });
    expect(res.json()).toHaveLength(1);
  });
});

describe('POST /offers/:offerId/respond', () => {
  async function submitOffer(pricePerSeatCents = 20_000) {
    const res = await app.inject({
      method: 'POST', url: `/trips/${tripId}/offers`,
      payload: { driverId: 'driver-1', pricePerSeatCents, seatsOffered: 2 },
    });
    return res.json().id as string;
  }

  it('rider accepts a direct-match offer → booking created', async () => {
    const offerId = await submitOffer(20_000);
    const res = await app.inject({
      method: 'POST', url: `/offers/${offerId}/respond`,
      payload: { decision: 'accept', paymentMethod: 'card' },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.accepted).toBe(true);
    expect(body.booking).not.toBeNull();
    expect(body.booking.totalFare.cents).toBe(40_000); // 2 × R200
    expect(body.booking.paymentMethod).toBe('card');
  });

  it('rider accepts counter-offer → booking uses counter price', async () => {
    const offerId = await submitOffer(25_000); // R250 counter
    const res = await app.inject({
      method: 'POST', url: `/offers/${offerId}/respond`,
      payload: { decision: 'accept', paymentMethod: 'cash' },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.booking.agreedPricePerSeat.cents).toBe(25_000);
    expect(body.booking.totalFare.cents).toBe(50_000); // 2 × R250
  });

  it('rider rejects offer → no booking created', async () => {
    const offerId = await submitOffer(25_000);
    const res = await app.inject({
      method: 'POST', url: `/offers/${offerId}/respond`,
      payload: { decision: 'reject', paymentMethod: 'card' },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.accepted).toBe(false);
    expect(body.booking).toBeNull();
  });

  it('trip status becomes booked on acceptance', async () => {
    const offerId = await submitOffer(20_000);
    await app.inject({
      method: 'POST', url: `/offers/${offerId}/respond`,
      payload: { decision: 'accept', paymentMethod: 'card' },
    });
    const trip = await app.inject({ method: 'GET', url: `/trips/${tripId}` });
    expect(trip.json().status).toBe('booked');
  });

  it('returns 404 for unknown offer', async () => {
    const res = await app.inject({
      method: 'POST', url: '/offers/no-such-offer/respond',
      payload: { decision: 'accept', paymentMethod: 'card' },
    });
    expect(res.statusCode).toBe(404);
  });

  it('returns 400 for invalid decision', async () => {
    const offerId = await submitOffer();
    const res = await app.inject({
      method: 'POST', url: `/offers/${offerId}/respond`,
      payload: { decision: 'maybe', paymentMethod: 'card' },
    });
    expect(res.statusCode).toBe(400);
  });
});
