/**
 * Fastify application factory.
 *
 * Accepts the repo bundle as a dependency so tests can inject in-memory stubs
 * and production code can inject real Drizzle repos — no mocking framework needed.
 */

import Fastify from 'fastify';
import sensible from '@fastify/sensible';
import jwt from '@fastify/jwt';
import type { FastifyRequest, FastifyReply } from 'fastify';
import type { Repos } from '@hyke/db';
import type { SmsService } from './services/sms.js';
import type { NotificationService } from './services/notifications.js';
import type { IdentityCheckService } from './services/identity-check.js';
import { tripRoutes }    from './routes/trips.js';
import { offerRoutes }   from './routes/offers.js';
import { bookingRoutes } from './routes/bookings.js';
import { authRoutes }    from './routes/auth.js';
import { userRoutes }    from './routes/users.js';
import { driverRoutes }  from './routes/driver.js';

const DEFAULT_JWT_SECRET = 'hyke-dev-jwt-secret-32-chars-min!!';

export function buildApp(
  repos: Repos,
  opts?: {
    jwtSecret?:            string;
    smsService?:           SmsService;
    notificationService?:  NotificationService;
    identityCheckService?: IdentityCheckService;
  },
) {
  const app = Fastify({ logger: false });

  // sensible adds: reply.notFound(), reply.badRequest(), etc., plus a
  // default 404 handler and proper error serialisation.
  app.register(sensible);

  // JWT — used by /auth/verify-otp (sign) and protected routes (verify)
  app.register(jwt, {
    secret: opts?.jwtSecret ?? process.env['JWT_SECRET'] ?? DEFAULT_JWT_SECRET,
  });

  // Reusable authenticate preHandler — throws 401 if token missing/invalid
  app.decorate('authenticate', async function (req: FastifyRequest, reply: FastifyReply) {
    try {
      await req.jwtVerify();
    } catch {
      reply.status(401).send({ error: 'Unauthorised' });
    }
  });

  // Routes
  app.register(tripRoutes,    { prefix: '/trips',    repos });
  app.register(offerRoutes,   { prefix: '/',         repos, notificationService: opts?.notificationService });
  app.register(bookingRoutes, { prefix: '/bookings', repos });
  app.register(authRoutes,    { prefix: '/auth',     repos, smsService: opts?.smsService });
  app.register(userRoutes,    { prefix: '/',         repos });
  app.register(driverRoutes,  {
    prefix: '/',
    repos,
    notificationService:  opts?.notificationService  ?? { sendPushNotification: async () => {} },
    identityCheckService: opts?.identityCheckService ?? { check: async () => ({ verified: true }) },
  });

  // Health check
  app.get('/health', async () => ({ ok: true }));

  return app;
}
