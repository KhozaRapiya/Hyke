import { describe, it, expect } from 'vitest';
import { createTripRequest, TripRequestError } from '../trip.js';
import { money } from '../money.js';
import { ZA } from '../config.js';

const NOW = new Date('2026-12-01T08:00:00Z');
const FUTURE = new Date('2026-12-01T14:00:00Z');

const VALID: Parameters<typeof createTripRequest>[0] = {
  id: 'tr1',
  riderId: 'r1',
  route: {
    originCity: 'Johannesburg',
    destinationCity: 'Durban',
    departureAt: FUTURE,
  },
  seatsWanted: 2,
  offerPerSeat: money(15_000n, 'ZAR'), // R150/seat
  config: ZA,
  now: NOW,
};

describe('createTripRequest', () => {
  it('creates a valid request', () => {
    const req = createTripRequest(VALID);
    expect(req.id).toBe('tr1');
    expect(req.status).toBe('open');
    expect(req.totalOffer.cents).toBe(30_000n); // 2 × R150
    expect(req.expiresAt.getTime()).toBe(NOW.getTime() + ZA.tripRequestExpiryMs);
  });

  it('rejects seats out of range', () => {
    expect(() => createTripRequest({ ...VALID, seatsWanted: 0 })).toThrow(TripRequestError);
    expect(() => createTripRequest({ ...VALID, seatsWanted: 5 })).toThrow(TripRequestError);
  });

  it('rejects offer below minimum', () => {
    expect(() => createTripRequest({ ...VALID, offerPerSeat: money(1_000n, 'ZAR') }))
      .toThrow(TripRequestError);
  });

  it('rejects zero offer', () => {
    expect(() => createTripRequest({ ...VALID, offerPerSeat: money(0n, 'ZAR') }))
      .toThrow(TripRequestError);
  });

  it('rejects departure in the past', () => {
    expect(() => createTripRequest({
      ...VALID,
      route: { ...VALID.route, departureAt: new Date('2026-11-30T08:00:00Z') },
    })).toThrow(TripRequestError);
  });

  it('rejects empty city names', () => {
    expect(() => createTripRequest({
      ...VALID,
      route: { ...VALID.route, originCity: '  ' },
    })).toThrow(TripRequestError);
  });

  it('allows 1 seat and 4 seats', () => {
    expect(createTripRequest({ ...VALID, seatsWanted: 1 }).seatsWanted).toBe(1);
    expect(createTripRequest({ ...VALID, seatsWanted: 4 }).seatsWanted).toBe(4);
  });
});
