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
import type { NotificationService } from '../services/notifications.js';
import { serialiseOffer, serialiseBooking } from '../serialise.js';

export async function offerRoutes(
  app: FastifyInstance,
  opts: { repos: Repos; notificationService?: NotificationService },
) {
  const { trips, offers, bookings, users } = opts.repos;
  const notifications = opts.notificationService;

  /** Fire-and-forget helper — notification failures never crash the request. */
  async function notify(userId: string, title: string, body: string, data?: Record<string, unknown>) {
    if (!notifications) return;
    try {
      const user = await users.findById(userId);
      if (user?.pushToken) {
        await notifications.sendNotification(user.pushToken, title, body, data);
      }
    } catch {
      // Swallow — notifications are best-effort
    }
  }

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

    // Notify the rider that a driver made an offer
    void notify(
      trip.riderId,
      '🚗 New offer on your Hyke!',
      `A driver offered R${req.body.pricePerSeatCents / 100}/seat for your ` +
        `${trip.route.originCity} → ${trip.route.destinationCity} trip`,
      { screen: 'trip', tripId: trip.id, offerId: offer.id },
    );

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

      // Notify the driver that their offer was accepted
      void notify(
        offer.driverId,
        '✅ Your offer was accepted!',
        `Ride booked: ${trip.route.originCity} → ${trip.route.destinationCity}`,
        { screen: 'booking', bookingId: booking.id },
      );

      return reply.send({ accepted: true, booking: serialiseBooking(booking) });
    }

    // Rejected — notify driver
    await offers.updateStatus(offer.id, 'rejected');

    void notify(
      offer.driverId,
      '❌ Offer not taken',
      `The rider passed on your offer for ${trip.route.originCity} → ${trip.route.destinationCity}`,
      { screen: 'trips' },
    );

    return reply.send({ accepted: false, booking: null });
  });
}
