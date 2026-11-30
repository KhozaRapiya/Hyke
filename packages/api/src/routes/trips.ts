/**
 * Trip Request routes
 *
 * POST   /trips                 — rider creates a trip request
 * GET    /trips?status=open     — list open trips (drivers browse)
 * GET    /trips/:id             — get a single trip request
 */

import type { FastifyInstance } from 'fastify';
import { createTripRequest, money } from '@hyke/core';
import { ZA } from '@hyke/core';
import type { Repos } from '@hyke/db';
import { serialiseTrip } from '../serialise.js';

export async function tripRoutes(
  app: FastifyInstance,
  opts: { repos: Repos },
) {
  const { trips } = opts.repos;

  // ── POST /trips ────────────────────────────────────────────────────────────
  app.post<{
    Body: {
      riderId: string;
      originCity: string;
      destinationCity: string;
      departureAt: string;        // ISO 8601
      seatsWanted: number;
      offerPerSeatCents: number;
    };
  }>('/', {
    schema: {
      body: {
        type: 'object',
        required: ['riderId', 'originCity', 'destinationCity', 'departureAt', 'seatsWanted', 'offerPerSeatCents'],
        properties: {
          riderId:           { type: 'string', minLength: 1 },
          originCity:        { type: 'string', minLength: 1 },
          destinationCity:   { type: 'string', minLength: 1 },
          departureAt:       { type: 'string' },
          seatsWanted:       { type: 'integer', minimum: 1 },
          offerPerSeatCents: { type: 'integer', minimum: 1 },
        },
        additionalProperties: false,
      },
    },
  }, async (req, reply) => {
    const b = req.body;
    const now = new Date();

    let trip;
    try {
      trip = createTripRequest({
        id:          crypto.randomUUID(),
        riderId:     b.riderId,
        route: {
          originCity:      b.originCity,
          destinationCity: b.destinationCity,
          departureAt:     new Date(b.departureAt),
        },
        seatsWanted:   b.seatsWanted,
        offerPerSeat:  money(BigInt(b.offerPerSeatCents), 'ZAR'),
        config:        ZA,
        now,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return reply.status(422).send({ error: msg });
    }

    await trips.insert(trip);
    return reply.status(201).send(serialiseTrip(trip));
  });

  // ── GET /trips ─────────────────────────────────────────────────────────────
  app.get<{ Querystring: { status?: string } }>('/', async (req, reply) => {
    // For now only ?status=open is supported (the driver browse list)
    const open = await trips.findOpen();
    return reply.send(open.map(serialiseTrip));
  });

  // ── GET /trips/:id ─────────────────────────────────────────────────────────
  app.get<{ Params: { id: string } }>('/:id', async (req, reply) => {
    const trip = await trips.findById(req.params.id);
    if (!trip) return reply.status(404).send({ error: 'Trip not found' });
    return reply.send(serialiseTrip(trip));
  });
}
