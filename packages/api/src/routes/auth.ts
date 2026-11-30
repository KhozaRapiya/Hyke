/**
 * Auth routes — phone-number OTP flow.
 *
 * POST /auth/request-otp   — issue (or re-issue) a 6-digit OTP for a phone
 * POST /auth/verify-otp    — consume the OTP and receive a signed JWT
 *
 * Dev / test mode: the OTP is returned in the response body so the caller
 * doesn't need a real SMS provider. In production, strip the `otp` field and
 * deliver the code via Africa's Talking or Twilio.
 */

import type { FastifyInstance } from 'fastify';
import { createUser, generateOtp, verifyOtp, OtpError, ZA } from '@hyke/core';
import type { Repos } from '@hyke/db';
import type { SmsService } from '../services/sms.js';
import { createConsoleSms } from '../services/sms.js';
import { serialiseUser } from '../serialise.js';

export async function authRoutes(
  app: FastifyInstance,
  opts: { repos: Repos; smsService?: SmsService },
) {
  const { users, otps } = opts.repos;
  const sms = opts.smsService ?? createConsoleSms();

  // ── POST /auth/request-otp ─────────────────────────────────────────────────
  app.post<{
    Body: { phone: string; role?: 'rider' | 'driver' };
  }>('/request-otp', {
    schema: {
      body: {
        type: 'object',
        required: ['phone'],
        properties: {
          phone: { type: 'string', minLength: 10, maxLength: 15 },
          role:  { type: 'string', enum: ['rider', 'driver'] },
        },
        additionalProperties: false,
      },
    },
  }, async (req, reply) => {
    const now = new Date();

    // Find or create user
    let user = await users.findByPhone(req.body.phone);
    if (!user) {
      user = createUser({
        id:    crypto.randomUUID(),
        phone: req.body.phone,
        role:  req.body.role ?? 'rider',
        now,
      });
      await users.insert(user);
    }

    // Generate and persist OTP
    const otp = generateOtp({
      id:     crypto.randomUUID(),
      userId: user.id,
      config: ZA,
      now,
    });
    await otps.insert(otp);

    // Send the code via SMS (real AT in production, console stub in dev)
    await sms.sendOtp(user.phone, otp.code);

    // Return the OTP in non-production environments so tests & dev can read it
    // without needing an actual phone.  In production the field is absent.
    const isProduction = process.env['NODE_ENV'] === 'production';
    return reply.status(200).send({
      userId: user.id,
      ...(isProduction ? {} : { otp: otp.code }),
    });
  });

  // ── POST /auth/verify-otp ──────────────────────────────────────────────────
  app.post<{
    Body: { phone: string; code: string };
  }>('/verify-otp', {
    schema: {
      body: {
        type: 'object',
        required: ['phone', 'code'],
        properties: {
          phone: { type: 'string', minLength: 10, maxLength: 15 },
          code:  { type: 'string', minLength: 6, maxLength: 6 },
        },
        additionalProperties: false,
      },
    },
  }, async (req, reply) => {
    const now = new Date();

    const user = await users.findByPhone(req.body.phone);
    if (!user) return reply.status(404).send({ error: 'Phone number not registered — request an OTP first' });

    const otp = await otps.findPending(user.id);
    if (!otp) return reply.status(422).send({ error: 'No pending OTP — request a new one' });

    try {
      verifyOtp({ otp, code: req.body.code, now });
    } catch (err: unknown) {
      const msg = err instanceof OtpError ? err.message : 'OTP verification failed';
      return reply.status(422).send({ error: msg });
    }

    // Consume OTP
    await otps.markUsed(otp.id, now);

    // Issue 24-hour access token
    const token = (app as unknown as { jwt: { sign(payload: object, opts?: object): string } })
      .jwt.sign({ sub: user.id, role: user.role }, { expiresIn: '24h' });

    return reply.send({ token, user: serialiseUser(user) });
  });
}
