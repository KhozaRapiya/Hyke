import { describe, it, expect } from 'vitest';
import { createBooking, transitionBooking, BookingError } from '../booking.js';
import { createTripRequest } from '../trip.js';
import { submitDriverOffer } from '../offer.js';
import { money } from '../money.js';
import { ZA } from '../config.js';

const NOW = new Date('2026-12-01T08:00:00Z');
const FUTURE = new Date('2026-12-01T14:00:00Z');

function makeRequest() {
  return createTripRequest({
    id: 'tr1', riderId: 'r1',
    route: { originCity: 'Cape Town', destinationCity: 'George', departureAt: FUTURE },
    seatsWanted: 2,
    offerPerSeat: money(10_000n, 'ZAR'), // R100/seat
    config: ZA, now: NOW,
  });
}

function makeOffer(pricePerSeat = money(10_000n, 'ZAR'), seats = 2) {
  return submitDriverOffer({
    id: 'off1', driverId: 'd1', request: makeRequest(),
    pricePerSeat, seatsOffered: seats, config: ZA, now: NOW,
  });
}

describe('createBooking', () => {
  it('creates booking from direct-match offer', () => {
    const req = makeRequest();
    const offer = makeOffer();
    const booking = createBooking({ id: 'bk1', request: req, offer, paymentMethod: 'card', now: NOW });

    expect(booking.id).toBe('bk1');
    expect(booking.riderId).toBe('r1');
    expect(booking.driverId).toBe('d1');
    expect(booking.seatsBooked).toBe(2);
    expect(booking.agreedPricePerSeat.cents).toBe(10_000n);
    expect(booking.totalFare.cents).toBe(20_000n); // 2 × R100
    expect(booking.status).toBe('hold_pending');
    expect(booking.paymentMethod).toBe('card');
  });

  it('total fare uses agreed price (counter-offer price)', () => {
    const req = makeRequest();
    const counterOffer = makeOffer(money(12_000n, 'ZAR'), 2); // driver countered at R120
    const booking = createBooking({ id: 'bk2', request: req, offer: counterOffer, paymentMethod: 'cash' });
    expect(booking.totalFare.cents).toBe(24_000n); // 2 × R120
    expect(booking.agreedPricePerSeat.cents).toBe(12_000n);
  });

  it('1 seat booking', () => {
    const req = makeRequest();
    const offer = makeOffer(money(10_000n, 'ZAR'), 1);
    const booking = createBooking({ id: 'bk3', request: req, offer, paymentMethod: 'card' });
    expect(booking.seatsBooked).toBe(1);
    expect(booking.totalFare.cents).toBe(10_000n);
  });

  it('throws if offer not pending', () => {
    const req = makeRequest();
    const offer = makeOffer();
    offer.status = 'expired';
    expect(() => createBooking({ id: 'bk4', request: req, offer, paymentMethod: 'card' }))
      .toThrow(BookingError);
  });

  it('throws if offer belongs to different request', () => {
    const req = makeRequest();
    const offer = makeOffer();
    // @ts-expect-error patching readonly for test
    offer['tripRequestId'] = 'different-request-id';
    expect(() => createBooking({ id: 'bk5', request: req, offer, paymentMethod: 'card' }))
      .toThrow(BookingError);
  });
});

describe('transitionBooking', () => {
  function booking() {
    return createBooking({ id: 'bk1', request: makeRequest(), offer: makeOffer(), paymentMethod: 'card', now: NOW });
  }

  it('hold_pending → confirmed', () => {
    const b = booking();
    transitionBooking(b, 'confirmed');
    expect(b.status).toBe('confirmed');
  });

  it('confirmed → in_progress', () => {
    const b = booking();
    transitionBooking(b, 'confirmed');
    transitionBooking(b, 'in_progress');
    expect(b.status).toBe('in_progress');
  });

  it('in_progress → completed', () => {
    const b = booking();
    transitionBooking(b, 'confirmed');
    transitionBooking(b, 'in_progress');
    transitionBooking(b, 'completed');
    expect(b.status).toBe('completed');
  });

  it('can cancel from confirmed', () => {
    const b = booking();
    transitionBooking(b, 'confirmed');
    transitionBooking(b, 'cancelled');
    expect(b.status).toBe('cancelled');
  });

  it('throws on invalid transition', () => {
    const b = booking();
    expect(() => transitionBooking(b, 'completed')).toThrow(BookingError);
  });

  it('completed is terminal — cannot transition', () => {
    const b = booking();
    transitionBooking(b, 'confirmed');
    transitionBooking(b, 'in_progress');
    transitionBooking(b, 'completed');
    expect(() => transitionBooking(b, 'cancelled')).toThrow(BookingError);
  });
});

describe('full negotiation flow', () => {
  it('direct match: driver accepts at rider price → booking created', () => {
    const req = makeRequest();
    const offer = submitDriverOffer({
      id: 'off1', driverId: 'd1', request: req,
      pricePerSeat: money(10_000n, 'ZAR'), seatsOffered: 2, // matches rider offer exactly
      config: ZA, now: NOW,
    });
    expect(offer.isCounter).toBe(false);

    const booking = createBooking({ id: 'bk1', request: req, offer, paymentMethod: 'card' });
    expect(booking.totalFare.cents).toBe(20_000n);
  });

  it('counter-offer flow: driver counters → rider accepts → booking created', () => {
    const req = makeRequest();
    const counterOffer = submitDriverOffer({
      id: 'off2', driverId: 'd1', request: req,
      pricePerSeat: money(12_000n, 'ZAR'), seatsOffered: 2, // R120, rider offered R100
      config: ZA, now: NOW,
    });
    expect(counterOffer.isCounter).toBe(true);

    // Rider reviews and accepts
    const { accepted } = riderRespondToOffer({ offer: counterOffer, decision: 'accept', now: NOW });
    expect(accepted).toBe(true);

    const booking = createBooking({ id: 'bk2', request: req, offer: counterOffer, paymentMethod: 'cash' });
    expect(booking.agreedPricePerSeat.cents).toBe(12_000n);
    expect(booking.totalFare.cents).toBe(24_000n);
  });

  it('counter-offer flow: rider rejects → no booking', () => {
    const req = makeRequest();
    const counterOffer = submitDriverOffer({
      id: 'off3', driverId: 'd1', request: req,
      pricePerSeat: money(20_000n, 'ZAR'), seatsOffered: 2,
      config: ZA, now: NOW,
    });

    const { accepted } = riderRespondToOffer({ offer: counterOffer, decision: 'reject', now: NOW });
    expect(accepted).toBe(false);
    // No booking created; request remains open for other drivers
  });
});

// Need to import riderRespondToOffer for the full flow tests above
import { riderRespondToOffer } from '../offer.js';
