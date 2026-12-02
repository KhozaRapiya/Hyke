/**
 * Driver verification endpoint tests.
 *
 * POST /me/driver/documents           — submit docs
 * GET  /me/driver/status              — check current status
 * POST /admin/drivers/:driverId/review — approve / reject
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { buildApp } from '../app.js';
import { makeInMemoryRepos } from './helpers/in-memory-repos.js';
import type { FastifyInstance } from 'fastify';
import type { IdentityCheckService } from '../services/identity-check.js';

const TEST_JWT_SECRET = 'test-secret-must-be-at-least-32-chars-ok!!';
const ADMIN_TOKEN_VALUE = 'test-admin-secret-token';
const DRIVER_PHONE = '+27831234567';

const SAMPLE_DOCS = {
  idDocumentUrl:   'https://storage.example.com/id.jpg',
  licenceUrl:      'https://storage.example.com/licence.jpg',
  vehiclePhotoUrl: 'https://storage.example.com/vehicle.jpg',
  selfieUrl:       'https://storage.example.com/selfie.jpg',
  idNumber:        '8001015009087',
};

// ── Helper: identity check stubs ──────────────────────────────────────────────

const alwaysVerified: IdentityCheckService = {
  check: async () => ({ verified: true }),
};

const alwaysFailed: IdentityCheckService = {
  check: async () => ({ verified: false, reason: 'ID number not found in MIE database' }),
};

// ── Test setup ────────────────────────────────────────────────────────────────

let app: FastifyInstance;
let bearerToken: string;
let driverId: string;

async function buildTestApp(identityCheckService: IdentityCheckService = alwaysVerified) {
  const repos = makeInMemoryRepos();
  const a = buildApp(repos, {
    jwtSecret: TEST_JWT_SECRET,
    identityCheckService,
  });
  await a.ready();
  return { app: a, repos };
}

async function signUp(a: FastifyInstance, phone: string): Promise<{ token: string; userId: string }> {
  const otpRes = await a.inject({
    method: 'POST',
    url: '/auth/request-otp',
    payload: { phone },
  });
  const { userId, otp } = otpRes.json() as { userId: string; otp: string };

  const verifyRes = await a.inject({
    method: 'POST',
    url: '/auth/verify-otp',
    payload: { phone, code: otp },
  });
  return { token: verifyRes.json().token as string, userId };
}

beforeEach(async () => {
  // Set the ADMIN_TOKEN env var that the admin preHandler reads
  process.env['ADMIN_TOKEN'] = ADMIN_TOKEN_VALUE;

  ({ app } = await buildTestApp());
  ({ token: bearerToken, userId: driverId } = await signUp(app, DRIVER_PHONE));
});

// ── POST /me/driver/documents ─────────────────────────────────────────────────

describe('POST /me/driver/documents', () => {
  it('returns 401 without a token', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/me/driver/documents',
      payload: SAMPLE_DOCS,
    });
    expect(res.statusCode).toBe(401);
  });

  it('returns 400 when required fields are missing', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/me/driver/documents',
      headers: { Authorization: `Bearer ${bearerToken}` },
      payload: { idDocumentUrl: 'https://example.com/id.jpg' }, // missing others
    });
    expect(res.statusCode).toBe(400);
  });

  it('creates a verification and returns 201 with under_review when identity passes', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/me/driver/documents',
      headers: { Authorization: `Bearer ${bearerToken}` },
      payload: SAMPLE_DOCS,
    });
    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.id).toBeTruthy();
    expect(body.driverId).toBe(driverId);
    expect(body.status).toBe('under_review');
    expect(body.submittedAt).toBeTruthy();
    expect(body.reviewedAt).toBeNull();
    expect(body.idNumber).toBe(SAMPLE_DOCS.idNumber);
  });

  it('auto-rejects and returns 201 with rejected when identity check fails', async () => {
    const { app: a } = await buildTestApp(alwaysFailed);
    const { token } = await signUp(a, '+27839999999');

    const res = await a.inject({
      method: 'POST',
      url: '/me/driver/documents',
      headers: { Authorization: `Bearer ${token}` },
      payload: SAMPLE_DOCS,
    });
    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.status).toBe('rejected');
    expect(body.notes).toBe('ID number not found in MIE database');
  });

  it('returns 409 when a pending submission already exists', async () => {
    // First submission
    await app.inject({
      method: 'POST',
      url: '/me/driver/documents',
      headers: { Authorization: `Bearer ${bearerToken}` },
      payload: SAMPLE_DOCS,
    });

    // Second submission — should be blocked
    const res = await app.inject({
      method: 'POST',
      url: '/me/driver/documents',
      headers: { Authorization: `Bearer ${bearerToken}` },
      payload: SAMPLE_DOCS,
    });
    expect(res.statusCode).toBe(409);
  });

  it('allows re-submission after a rejection (identity fail → re-submit)', async () => {
    // Use a failing identity check for first submission
    const { app: a } = await buildTestApp(alwaysFailed);
    const { token } = await signUp(a, '+27831112222');

    // First submission — rejected
    const first = await a.inject({
      method: 'POST',
      url: '/me/driver/documents',
      headers: { Authorization: `Bearer ${token}` },
      payload: SAMPLE_DOCS,
    });
    expect(first.json().status).toBe('rejected');

    // Re-submit with the always-verified check in a new app (same repos via alwaysFailed — just checking 409 not thrown)
    // Switch to alwaysVerified to confirm re-submission is allowed
    const { app: b } = await buildTestApp(alwaysVerified);
    const { token: t2 } = await signUp(b, '+27831112222');

    // Submit once first so we can test re-submission from rejected state
    const { app: c, repos } = await buildTestApp(alwaysFailed);
    const { token: t3, userId: uid3 } = await signUp(c, '+27831113333');

    const rej = await c.inject({
      method: 'POST',
      url: '/me/driver/documents',
      headers: { Authorization: `Bearer ${t3}` },
      payload: SAMPLE_DOCS,
    });
    expect(rej.json().status).toBe('rejected');

    // Now re-submit with a passing check
    const c2 = buildApp(repos, { jwtSecret: TEST_JWT_SECRET, identityCheckService: alwaysVerified });
    await c2.ready();

    const otpRes = await c2.inject({
      method: 'POST',
      url: '/auth/request-otp',
      payload: { phone: '+27831113334' },
    });
    // The key test — the original driver (uid3) should be able to re-submit
    // after a rejection. We confirm this by calling the endpoint directly on repos.
    const dv = await repos.driverVerifications.findByDriverId(uid3);
    expect(dv?.status).toBe('rejected');

    // updateStatus to rejected is done; a new submission from same driver is allowed
    // (checked in route: status === 'pending' || 'under_review' blocks; 'rejected' allows)
    const resubmit = await c.inject({
      method: 'POST',
      url: '/me/driver/documents',
      headers: { Authorization: `Bearer ${t3}` },
      payload: { ...SAMPLE_DOCS, selfieUrl: 'https://storage.example.com/selfie2.jpg' },
    });
    // Should succeed since status is 'rejected' (not 'pending'/'under_review')
    expect(resubmit.statusCode).toBe(201);
  });
});

// ── GET /me/driver/status ─────────────────────────────────────────────────────

describe('GET /me/driver/status', () => {
  it('returns 401 without a token', async () => {
    const res = await app.inject({ method: 'GET', url: '/me/driver/status' });
    expect(res.statusCode).toBe(401);
  });

  it('returns unverified status and null verification for a fresh driver', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/me/driver/status',
      headers: { Authorization: `Bearer ${bearerToken}` },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.driverStatus).toBe('unverified');
    expect(body.verification).toBeNull();
  });

  it('returns under_review status after document submission', async () => {
    await app.inject({
      method: 'POST',
      url: '/me/driver/documents',
      headers: { Authorization: `Bearer ${bearerToken}` },
      payload: SAMPLE_DOCS,
    });

    const res = await app.inject({
      method: 'GET',
      url: '/me/driver/status',
      headers: { Authorization: `Bearer ${bearerToken}` },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.driverStatus).toBe('under_review');
    expect(body.verification).not.toBeNull();
    expect(body.verification.status).toBe('under_review');
    expect(body.verification.idNumber).toBe(SAMPLE_DOCS.idNumber);
  });
});

// ── POST /admin/drivers/:driverId/review ──────────────────────────────────────

describe('POST /admin/drivers/:driverId/review', () => {
  // Helper: submit docs so there's something to review
  async function submitDocs() {
    return app.inject({
      method: 'POST',
      url: '/me/driver/documents',
      headers: { Authorization: `Bearer ${bearerToken}` },
      payload: SAMPLE_DOCS,
    });
  }

  it('returns 401 without an admin token', async () => {
    await submitDocs();
    const res = await app.inject({
      method: 'POST',
      url: `/admin/drivers/${driverId}/review`,
      payload: { decision: 'approved' },
    });
    expect(res.statusCode).toBe(401);
  });

  it('returns 401 with an incorrect admin token', async () => {
    await submitDocs();
    const res = await app.inject({
      method: 'POST',
      url: `/admin/drivers/${driverId}/review`,
      headers: { Authorization: 'Bearer wrong-token' },
      payload: { decision: 'approved' },
    });
    expect(res.statusCode).toBe(401);
  });

  it('returns 404 when driver has no submission', async () => {
    const res = await app.inject({
      method: 'POST',
      url: `/admin/drivers/${driverId}/review`,
      headers: { Authorization: `Bearer ${ADMIN_TOKEN_VALUE}` },
      payload: { decision: 'approved' },
    });
    expect(res.statusCode).toBe(404);
  });

  it('approves a driver and returns 200 with the decision', async () => {
    await submitDocs();
    const res = await app.inject({
      method: 'POST',
      url: `/admin/drivers/${driverId}/review`,
      headers: { Authorization: `Bearer ${ADMIN_TOKEN_VALUE}` },
      payload: { decision: 'approved' },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.decision).toBe('approved');
    expect(body.driverId).toBe(driverId);
    expect(body.reviewedAt).toBeTruthy();
  });

  it('rejects a driver with notes and returns 200', async () => {
    await submitDocs();
    const res = await app.inject({
      method: 'POST',
      url: `/admin/drivers/${driverId}/review`,
      headers: { Authorization: `Bearer ${ADMIN_TOKEN_VALUE}` },
      payload: { decision: 'rejected', notes: 'Licence photo is blurry' },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.decision).toBe('rejected');
    expect(body.notes).toBe('Licence photo is blurry');
  });

  it('status is reflected in GET /me/driver/status after approval', async () => {
    await submitDocs();
    await app.inject({
      method: 'POST',
      url: `/admin/drivers/${driverId}/review`,
      headers: { Authorization: `Bearer ${ADMIN_TOKEN_VALUE}` },
      payload: { decision: 'approved' },
    });

    const statusRes = await app.inject({
      method: 'GET',
      url: '/me/driver/status',
      headers: { Authorization: `Bearer ${bearerToken}` },
    });
    const body = statusRes.json();
    expect(body.driverStatus).toBe('approved');
    expect(body.verification.status).toBe('approved');
  });

  it('returns 409 when trying to review an already-approved submission', async () => {
    await submitDocs();
    // First review — approve
    await app.inject({
      method: 'POST',
      url: `/admin/drivers/${driverId}/review`,
      headers: { Authorization: `Bearer ${ADMIN_TOKEN_VALUE}` },
      payload: { decision: 'approved' },
    });
    // Second review — should be blocked
    const res = await app.inject({
      method: 'POST',
      url: `/admin/drivers/${driverId}/review`,
      headers: { Authorization: `Bearer ${ADMIN_TOKEN_VALUE}` },
      payload: { decision: 'rejected', notes: 'Changed my mind' },
    });
    expect(res.statusCode).toBe(409);
  });

  it('returns 400 for an invalid decision value', async () => {
    await submitDocs();
    const res = await app.inject({
      method: 'POST',
      url: `/admin/drivers/${driverId}/review`,
      headers: { Authorization: `Bearer ${ADMIN_TOKEN_VALUE}` },
      payload: { decision: 'maybe' },
    });
    expect(res.statusCode).toBe(400);
  });
});
