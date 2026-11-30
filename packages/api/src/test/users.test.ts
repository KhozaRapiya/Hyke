import { describe, it, expect, beforeEach } from 'vitest';
import { buildApp } from '../app.js';
import { makeInMemoryRepos } from './helpers/in-memory-repos.js';
import type { FastifyInstance } from 'fastify';

const TEST_JWT_SECRET = 'test-secret-must-be-at-least-32-chars-ok!!';
const PHONE = '+27831234567';

let app: FastifyInstance;
let bearerToken: string;
let userId: string;

beforeEach(async () => {
  app = buildApp(makeInMemoryRepos(), { jwtSecret: TEST_JWT_SECRET });
  await app.ready();

  // Register + verify OTP to get a fresh token for every test
  const otpRes = await app.inject({
    method: 'POST',
    url: '/auth/request-otp',
    payload: { phone: PHONE },
  });
  const { userId: uid, otp } = otpRes.json() as { userId: string; otp: string };
  userId = uid;

  const verifyRes = await app.inject({
    method: 'POST',
    url: '/auth/verify-otp',
    payload: { phone: PHONE, code: otp },
  });
  bearerToken = verifyRes.json().token as string;
});

// ── GET /me ────────────────────────────────────────────────────────────────

describe('GET /me', () => {
  it('returns the authenticated user profile', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/me',
      headers: { Authorization: `Bearer ${bearerToken}` },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.id).toBe(userId);
    expect(body.phone).toBe(PHONE);
    expect(body.role).toBe('rider');
    expect(body.createdAt).toBeTruthy();
  });

  it('returns 401 without a token', async () => {
    const res = await app.inject({ method: 'GET', url: '/me' });
    expect(res.statusCode).toBe(401);
  });

  it('returns 401 with a malformed token', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/me',
      headers: { Authorization: 'Bearer not.a.valid.jwt' },
    });
    expect(res.statusCode).toBe(401);
  });

  it('returns 401 with a token signed by a different secret', async () => {
    // Build a second app with a different secret and get a token from it
    const otherApp = buildApp(makeInMemoryRepos(), { jwtSecret: 'other-secret-at-least-32-chars-xx!!' });
    await otherApp.ready();

    const otherOtp = await otherApp.inject({
      method: 'POST', url: '/auth/request-otp', payload: { phone: PHONE },
    });
    const { otp: otp2 } = otherOtp.json() as { otp: string };
    const otherVerify = await otherApp.inject({
      method: 'POST', url: '/auth/verify-otp', payload: { phone: PHONE, code: otp2 },
    });
    const foreignToken = otherVerify.json().token as string;

    const res = await app.inject({
      method: 'GET',
      url: '/me',
      headers: { Authorization: `Bearer ${foreignToken}` },
    });
    expect(res.statusCode).toBe(401);
  });
});

// ── PATCH /me ──────────────────────────────────────────────────────────────

describe('PATCH /me', () => {
  it('updates the user name and returns updated profile', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/me',
      headers: { Authorization: `Bearer ${bearerToken}` },
      payload: { name: 'Lerato Dlamini' },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.name).toBe('Lerato Dlamini');
    expect(body.id).toBe(userId);
  });

  it('updates the user role', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/me',
      headers: { Authorization: `Bearer ${bearerToken}` },
      payload: { role: 'driver' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().role).toBe('driver');
  });

  it('updates name and role together', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/me',
      headers: { Authorization: `Bearer ${bearerToken}` },
      payload: { name: 'Sipho Ndlovu', role: 'driver' },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.name).toBe('Sipho Ndlovu');
    expect(body.role).toBe('driver');
  });

  it('update persists — GET /me reflects new name', async () => {
    await app.inject({
      method: 'PATCH',
      url: '/me',
      headers: { Authorization: `Bearer ${bearerToken}` },
      payload: { name: 'Thandi Mokoena' },
    });

    const res = await app.inject({
      method: 'GET',
      url: '/me',
      headers: { Authorization: `Bearer ${bearerToken}` },
    });
    expect(res.json().name).toBe('Thandi Mokoena');
  });

  it('returns 400 for empty body (no updatable fields)', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/me',
      headers: { Authorization: `Bearer ${bearerToken}` },
      payload: {},
    });
    expect(res.statusCode).toBe(400);
  });

  it('returns 400 for invalid role value', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/me',
      headers: { Authorization: `Bearer ${bearerToken}` },
      payload: { role: 'admin' },
    });
    expect(res.statusCode).toBe(400);
  });

  it('returns 401 without a token', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/me',
      payload: { name: 'Ghost' },
    });
    expect(res.statusCode).toBe(401);
  });
});
