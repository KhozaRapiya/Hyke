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
  makeDriverVerificationRepo,
} from '@hyke/db';
import { buildApp } from './app.js';
import {
  createAfricasTalkingSms,
  createConsoleSms,
} from './services/sms.js';
import {
  createExpoNotifications,
  createConsoleNotifications,
} from './services/notifications.js';
import {
  createMieIdentityCheck,
  createConsoleIdentityCheck,
} from './services/identity-check.js';

const { Pool } = pg;

const pool = new Pool({ connectionString: process.env['DATABASE_URL'] });
const db   = drizzle(pool);

const repos = {
  trips:               makeTripRepo(db as Parameters<typeof makeTripRepo>[0]),
  offers:              makeOfferRepo(db as Parameters<typeof makeOfferRepo>[0]),
  bookings:            makeBookingRepo(db as Parameters<typeof makeBookingRepo>[0]),
  users:               makeUserRepo(db as Parameters<typeof makeUserRepo>[0]),
  otps:                makeOtpRepo(db as Parameters<typeof makeOtpRepo>[0]),
  paymentTokens:       makePaymentTokenRepo(db as Parameters<typeof makePaymentTokenRepo>[0]),
  driverVerifications: makeDriverVerificationRepo(db as Parameters<typeof makeDriverVerificationRepo>[0]),
};

// ── SMS provider ───────────────────────────────────────────────────────────────
const atApiKey   = process.env['AT_API_KEY'];
const atUsername = process.env['AT_USERNAME'];
const atSenderId = process.env['AT_SENDER_ID'];   // optional

let smsService;
if (atApiKey && atUsername) {
  // Real Africa's Talking — created async because the AT factory is async
  smsService = await createAfricasTalkingSms(atApiKey, atUsername, atSenderId);
  console.log('[SMS] Africa\'s Talking provider active (username:', atUsername, ')');
} else {
  smsService = createConsoleSms();
  console.warn('[SMS] AT_API_KEY / AT_USERNAME not set — using console stub. OTP codes will be logged to stdout.');
}

// ── Push notifications ─────────────────────────────────────────────────────────
// expo-server-sdk is installed — always use the real service.
// In dev, tokens will be missing so notifications silently no-op.
const notificationService = process.env['NODE_ENV'] === 'production'
  ? createExpoNotifications()
  : createConsoleNotifications();

console.log(
  `[Notifications] Provider: ${process.env['NODE_ENV'] === 'production' ? 'Expo (real)' : 'console stub'}`,
);

// ── Identity check ─────────────────────────────────────────────────────────────
const identityCheckService = process.env['MIE_API_KEY']
  ? createMieIdentityCheck()
  : createConsoleIdentityCheck();

console.log(
  `[IdentityCheck] Provider: ${process.env['MIE_API_KEY'] ? 'MIE (stub)' : 'console stub'}`,
);

const app  = buildApp(repos, { smsService, notificationService, identityCheckService });
const port = Number(process.env['PORT'] ?? 3000);

await app.listen({ port, host: '0.0.0.0' });
console.log(`Hyke API listening on port ${port}`);
