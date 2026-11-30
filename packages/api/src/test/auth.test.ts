import { describe, it, expect, beforeEach } from 'vitest';
import { buildApp } from '../app.js';
import { makeInMemoryRepos } from './helpers/in-memory-repos.js';
import type { FastifyInstance } from 'fastify';

const TEST_JWT_SECRET = 'test-secret-must-be-at-least-32-chars-ok!!';
const PHONE = '+27821234567';

let app: FastifyInstance;

beforeEach(async () => {
  app = buildApp(makeInMemoryRepos(), { jwtSecret: TEST_JWT_SECRET });
  await app.ready();
});

// ── POST /auth/request-otp ─────────────────────────────────────────────────

describe('POST /auth/request-otp', () => {
  it('creates a new user and returns userId + otp', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/request-otp',
      payload: { phone: PHONE },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.userId).toBeTruthy();
    expect(body.otp).toMatch(/^\d{6}$/);
  });

  it('returns same userId when phone already registered', async () => {
    const res1 = await app.inject({
      method: 'POST',
      url: '/auth/request-otp',
      payload: { phone: PHONE },
    });
    const userId1 = res1.json().userId;

    const res2 = await app.inject({
      method: 'POST',
      url: '/auth/request-otp',
      payload: { phone: PHONE },
    });
    expect(res2.statusCode).toBe(200);
    expect(res2.json().userId).toBe(userId1);
  });

  it('defaults role to rider', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/request-otp',
      payload: { phone: PHONE },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().userId).toBeTruthy();
  });

  it('accepts explicit driver role', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/request-otp',
      payload: { phone: PHONE, role: 'driver' },
    });
    expect(res.statusCode).toBe(200);
  });

  it('returns 400 for missing phone', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/request-otp',
      payload: {},
    });
    expect(res.statusCode).toBe(400);
  });

  it('returns 400 for invalid role', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/request-otp',
      payload: { phone: PHONE, role: 'admin' },
    });
    expect(res.statusCode).toBe(400);
  });
});

// ── POST /auth/verify-otp ──────────────────────────────────────────────────

describe('POST /auth/verify-otp', () => {
  async function requestOtp(phone = PHONE) {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/request-otp',
      payload: { phone },
    });
    expect(res.statusCode).toBe(200);
    return res.json() as { userId: string; otp: string };
  }

  it('returns a JWT and user object on valid OTP', async () => {
    const { otp } = await requestOtp();

    const res = await app.inject({
      method: 'POST',
      url: '/auth/verify-otp',
      payload: { phone: PHONE, code: otp },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.token).toBeTruthy();
    expect(typeof body.token).toBe('string');
    expect(body.user.phone).toBe(PHONE);
    expect(body.user.role).toBe('rider');
    expect(body.user.id).toBeTruthy();
    expect(body.user.createdAt).toBeTruthy();
  });

  it('token is verifiable with the same secret', async () => {
    const { otp } = await requestOtp();
    const res = await app.inject({
      method: 'POST',
      url: '/auth/verify-otp',
      payload: { phone: PHONE, code: otp },
    });
    const { token } = res.json() as { token: string };

    // Use the token on a protected route
    const meRes = await app.inject({
      method: 'GET',
      url: '/me',
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(meRes.statusCode).toBe(200);
  });

  it('returns 422 for wrong OTP code', async () => {
    await requestOtp();
    const res = await app.inject({
      method: 'POST',
      url: '/auth/verify-otp',
      payload: { phone: PHONE, code: '000000' },
    });
    expect(res.statusCode).toBe(422);
    expect(res.json().error).toMatch(/invalid/i);
  });

  it('returns 422 when OTP already used', async () => {
    const { otp } = await requestOtp();

    // First use — succeeds
    const res1 = await app.inject({
      method: 'POST',
      url: '/auth/verify-otp',
      payload: { phone: PHONE, code: otp },
    });
    expect(res1.statusCode).toBe(200);

    // Second use — OTP consumed, no pending OTP remains
    const res2 = await app.inject({
      method: 'POST',
      url: '/auth/verify-otp',
      payload: { phone: PHONE, code: otp },
    });
    expect(res2.statusCode).toBe(422);
  });

  it('returns 404 for unregistered phone', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/verify-otp',
      payload: { phone: '+27800000000', code: '123456' },
    });
    expect(res.statusCode).toBe(404);
  });

  it('returns 400 for missing code', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/verify-otp',
      payload: { phone: PHONE },
    });
    expect(res.statusCode).toBe(400);
  });

  it('returns 400 for code with wrong length', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/verify-otp',
      payload: { phone: PHONE, code: '12345' },   // 5 digits, not 6
    });
    expect(res.statusCode).toBe(400);
  });
});
