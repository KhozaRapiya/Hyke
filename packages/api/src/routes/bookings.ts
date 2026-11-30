/**
 * Booking routes
 *
 * GET    /bookings/:id          — get a booking
 * PATCH  /bookings/:id/status   — transition booking status
 */

import type { FastifyInstance } from 'fastify';
import { transitionBooking, BookingError } from '@hyke/core';
import type { BookingStatus } from '@hyke/core';
import type { Repos } from '@hyke/db';
import { serialiseBooking } from '../serialise.js';

const VALID_STATUSES: BookingStatus[] = [
  'confirmed',
  'in_progress',
  'completed',
  'cancelled',
];

export async function bookingRoutes(
  app: FastifyInstance,
  opts: { repos: Repos },
) {
  const { bookings } = opts.repos;

  // ── GET /bookings/:id ──────────────────────────────────────────────────────
  app.get<{ Params: { id: string } }>('/:id', async (req, reply) => {
    const booking = await bookings.findById(req.params.id);
    if (!booking) return reply.status(404).send({ error: 'Booking not found' });
    return reply.send(serialiseBooking(booking));
  });

  // ── PATCH /bookings/:id/status ─────────────────────────────────────────────
  app.patch<{
    Params: { id: string };
    Body: { status: BookingStatus };
  }>('/:id/status', {
    schema: {
      body: {
        type: 'object',
        required: ['status'],
        properties: {
          status: { type: 'string', enum: VALID_STATUSES },
        },
        additionalProperties: false,
      },
    },
  }, async (req, reply) => {
    const booking = await bookings.findById(req.params.id);
    if (!booking) return reply.status(404).send({ error: 'Booking not found' });

    try {
      transitionBooking(booking, req.body.status);
    } catch (err) {
      if (err instanceof BookingError) {
        return reply.status(422).send({ error: err.message });
      }
      throw err;
    }

    await bookings.updateStatus(booking.id, booking.status);
    return reply.send(serialiseBooking(booking));
  });
}
