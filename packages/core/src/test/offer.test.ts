import { describe, it, expect } from 'vitest';
import { submitDriverOffer, riderRespondToOffer, OfferError } from '../offer.js';
import { createTripRequest } from '../trip.js';
import { money } from '../money.js';
import { ZA } from '../config.js';

const NOW = new Date('2026-12-01T08:00:00Z');
const FUTURE = new Date('2026-12-01T14:00:00Z');

function makeRequest(overrides: object = {}) {
  return createTripRequest({
    id: 'tr1',
    riderId: 'r1',
    route: { originCity: 'Johannesburg', destinationCity: 'Durban', departureAt: FUTURE },
    seatsWanted: 2,
    offerPerSeat: money(15_000n, 'ZAR'),
    config: ZA,
    now: NOW,
    ...overrides,
  });
}

describe('submitDriverOffer', () => {
  it('direct match when driver accepts at rider price', () => {
    const req = makeRequest();
    const offer = submitDriverOffer({
      id: 'off1',
      driverId: 'd1',
      request: req,
      pricePerSeat: money(15_000n, 'ZAR'), // same as rider's offer
      seatsOffered: 2,
      config: ZA,
      now: NOW,
    });
    expect(offer.isCounter).toBe(false);
    expect(offer.status).toBe('pending');
    expect(offer.seatsOffered).toBe(2);
  });

  it('counter when driver offers a higher price', () => {
    const req = makeRequest();
    const offer = submitDriverOffer({
      id: 'off2',
      driverId: 'd1',
      request: req,
      pricePerSeat: money(18_000n, 'ZAR'), // R180 > R150
      seatsOffered: 2,
      config: ZA,
      now: NOW,
    });
    expect(offer.isCounter).toBe(true);
  });

  it('counter when driver offers a lower price', () => {
    const req = makeRequest();
    const offer = submitDriverOffer({
      id: 'off3',
      driverId: 'd1',
      request: req,
      pricePerSeat: money(12_000n, 'ZAR'), // R120 < R150
      seatsOffered: 2,
      config: ZA,
      now: NOW,
    });
    expect(offer.isCounter).toBe(true);
  });

  it('rejects offer on non-open request', () => {
    const req = makeRequest();
    req.status = 'booked';
    expect(() =>
      submitDriverOffer({ id: 'off4', driverId: 'd1', request: req, pricePerSeat: money(15_000n, 'ZAR'), seatsOffered: 2, config: ZA, now: NOW }),
    ).toThrow(OfferError);
  });

  it('rejects offer on expired request', () => {
    const req = makeRequest();
    const expiredNow = new Date(req.expiresAt.getTime() + 1);
    expect(() =>
      submitDriverOffer({ id: 'off5', driverId: 'd1', request: req, pricePerSeat: money(15_000n, 'ZAR'), seatsOffered: 2, config: ZA, now: expiredNow }),
    ).toThrow(OfferError);
  });

  it('rejects seatsOffered > seatsWanted', () => {
    const req = makeRequest();
    expect(() =>
      submitDriverOffer({ id: 'off6', driverId: 'd1', request: req, pricePerSeat: money(15_000n, 'ZAR'), seatsOffered: 3, config: ZA, now: NOW }),
    ).toThrow(OfferError);
  });

  it('sets correct expiry', () => {
    const req = makeRequest();
    const offer = submitDriverOffer({
      id: 'off7', driverId: 'd1', request: req,
      pricePerSeat: money(15_000n, 'ZAR'), seatsOffered: 1, config: ZA, now: NOW,
    });
    expect(offer.expiresAt.getTime()).toBe(NOW.getTime() + ZA.driverOfferExpiryMs);
  });
});

describe('riderRespondToOffer', () => {
  function makeOffer() {
    return submitDriverOffer({
      id: 'off1', driverId: 'd1', request: makeRequest(),
      pricePerSeat: money(18_000n, 'ZAR'), seatsOffered: 2, config: ZA, now: NOW,
    });
  }

  it('accepted returns true', () => {
    const offer = makeOffer();
    const result = riderRespondToOffer({ offer, decision: 'accept', now: NOW });
    expect(result.accepted).toBe(true);
  });

  it('rejected returns false', () => {
    const offer = makeOffer();
    const result = riderRespondToOffer({ offer, decision: 'reject', now: NOW });
    expect(result.accepted).toBe(false);
  });

  it('throws if offer already accepted', () => {
    const offer = makeOffer();
    offer.status = 'accepted';
    expect(() => riderRespondToOffer({ offer, decision: 'accept', now: NOW })).toThrow(OfferError);
  });

  it('throws if offer expired', () => {
    const offer = makeOffer();
    const afterExpiry = new Date(offer.expiresAt.getTime() + 1);
    expect(() => riderRespondToOffer({ offer, decision: 'accept', now: afterExpiry })).toThrow(OfferError);
  });
});
