/**
 * Production entry point.
 *
 * Connects to Postgres, wires up Drizzle repos, starts Fastify.
 * Set DATABASE_URL in the environment before running.
 */

import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import {
  makeTripRepo,
  makeOfferRepo,
  makeBookingRepo,
  makeUserRepo,
  makeOtpRepo,
  makePaymentTokenRepo,
} from '@hyke/db';
import { buildApp } from './app.js';

const { Pool } = pg;

const pool = new Pool({ connectionString: process.env['DATABASE_URL'] });
const db   = drizzle(pool);

const repos = {
  trips:         makeTripRepo(db as Parameters<typeof makeTripRepo>[0]),
  offers:        makeOfferRepo(db as Parameters<typeof makeOfferRepo>[0]),
  bookings:      makeBookingRepo(db as Parameters<typeof makeBookingRepo>[0]),
  users:         makeUserRepo(db as Parameters<typeof makeUserRepo>[0]),
  otps:          makeOtpRepo(db as Parameters<typeof makeOtpRepo>[0]),
  paymentTokens: makePaymentTokenRepo(db as Parameters<typeof makePaymentTokenRepo>[0]),
};

const app  = buildApp(repos);
const port = Number(process.env['PORT'] ?? 3000);

await app.listen({ port, host: '0.0.0.0' });
console.log(`Hyke API listening on port ${port}`);
