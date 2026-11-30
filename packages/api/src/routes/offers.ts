/**
 * Driver Offer routes
 *
 * POST  /trips/:tripId/offers          — driver submits an offer
 * GET   /trips/:tripId/offers          — rider views offers on their trip
 * POST  /offers/:offerId/respond       — rider accepts or rejects an offer
 */

import type { FastifyInstance } from 'fastify';
import {
  submitDriverOffer,
  riderRespondToOffer,
  createBooking,
  money,
  ZA,
} from '@hyke/core';
import type { Repos } from '@hyke/db';
import { serialiseOffer, serialiseBooking } from '../serialise.js';

export async function offerRoutes(
  app: FastifyInstance,
  opts: { repos: Repos },
) {
  const { trips, offers, bookings } = opts.repos;

  // ── POST /trips/:tripId/offers ─────────────────────────────────────────────
  app.post<{
    Params: { tripId: string };
    Body: {
      driverId: string;
      pricePerSeatCents: number;
      seatsOffered: number;
    };
  }>('/trips/:tripId/offers', {
    schema: {
      body: {
        type: 'object',
        required: ['driverId', 'pricePerSeatCents', 'seatsOffered'],
        properties: {
          driverId:          { type: 'string', minLength: 1 },
          pricePerSeatCents: { type: 'integer', minimum: 1 },
          seatsOffered:      { type: 'integer', minimum: 1 },
        },
        additionalProperties: false,
      },
    },
  }, async (req, reply) => {
    const trip = await trips.findById(req.params.tripId);
    if (!trip) return reply.status(404).send({ error: 'Trip not found' });

    const now = new Date();
    let offer;
    try {
      offer = submitDriverOffer({
        id:           crypto.randomUUID(),
        driverId:     req.body.driverId,
        request:      trip,
        pricePerSeat: money(BigInt(req.body.pricePerSeatCents), 'ZAR'),
        seatsOffered: req.body.seatsOffered,
        config:       ZA,
        now,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return reply.status(422).send({ error: msg });
    }

    await offers.insert(offer);

    // Move trip to 'negotiating' once it has its first offer
    if (trip.status === 'open') {
      await trips.updateStatus(trip.id, 'negotiating');
    }

    return reply.status(201).send(serialiseOffer(offer));
  });

  // ── GET /trips/:tripId/offers ──────────────────────────────────────────────
  app.get<{ Params: { tripId: string } }>(
    '/trips/:tripId/offers',
    async (req, reply) => {
      const list = await offers.findByTripId(req.params.tripId);
      return reply.send(list.map(serialiseOffer));
    },
  );

  // ── POST /offers/:offerId/respond ──────────────────────────────────────────
  app.post<{
    Params: { offerId: string };
    Body: {
      decision: 'accept' | 'reject';
      paymentMethod: 'card' | 'cash';
    };
  }>('/offers/:offerId/respond', {
    schema: {
      body: {
        type: 'object',
        required: ['decision', 'paymentMethod'],
        properties: {
          decision:      { type: 'string', enum: ['accept', 'reject'] },
          paymentMethod: { type: 'string', enum: ['card', 'cash'] },
        },
        additionalProperties: false,
      },
    },
  }, async (req, reply) => {
    const offer = await offers.findById(req.params.offerId);
    if (!offer) return reply.status(404).send({ error: 'Offer not found' });

    const trip = await trips.findById(offer.tripRequestId);
    if (!trip) return reply.status(404).send({ error: 'Trip not found' });

    const now = new Date();
    let result;
    try {
      result = riderRespondToOffer({ offer, decision: req.body.decision, now });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return reply.status(422).send({ error: msg });
    }

    if (result.accepted) {
      // Create booking FIRST while offer.status is still 'pending'.
      // updateStatus mutates the in-memory object, so calling it before
      // createBooking would make createBooking see status='accepted' and throw.
      let booking;
      try {
        booking = createBooking({
          id:            crypto.randomUUID(),
          request:       trip,
          offer,
          paymentMethod: req.body.paymentMethod,
          now,
        });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        return reply.status(422).send({ error: msg });
      }

      // Now persist — order: offer, trip, then booking insert
      await offers.updateStatus(offer.id, 'accepted');
      await trips.updateStatus(trip.id, 'booked');
      await bookings.insert(booking);

      return reply.send({ accepted: true, booking: serialiseBooking(booking) });
    }

    // Rejected
    await offers.updateStatus(offer.id, 'rejected');
    return reply.send({ accepted: false, booking: null });
  });
}
