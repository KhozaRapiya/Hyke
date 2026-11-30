/**
 * Fastify application factory.
 *
 * Accepts the repo bundle as a dependency so tests can inject in-memory stubs
 * and production code can inject real Drizzle repos — no mocking framework needed.
 */

import Fastify from 'fastify';
import sensible from '@fastify/sensible';
import type { Repos } from '@hyke/db';
import { tripRoutes } from './routes/trips.js';
import { offerRoutes } from './routes/offers.js';
import { bookingRoutes } from './routes/bookings.js';

export function buildApp(repos: Repos) {
  const app = Fastify({ logger: false });

  // sensible adds: reply.notFound(), reply.badRequest(), etc., plus a
  // default 404 handler and proper error serialisation.
  app.register(sensible);

  // Routes
  app.register(tripRoutes,    { prefix: '/trips',    repos });
  app.register(offerRoutes,   { prefix: '/',         repos });
  app.register(bookingRoutes, { prefix: '/bookings', repos });

  // Health check
  app.get('/health', async () => ({ ok: true }));

  return app;
}
