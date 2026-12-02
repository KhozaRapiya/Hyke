/**
 * Driver onboarding & verification routes.
 *
 * POST /me/driver/documents           — submit verification documents (authenticated)
 * GET  /me/driver/status              — get current verification status (authenticated)
 * POST /admin/drivers/:driverId/review — approve / reject a driver (admin token)
 */

import { randomUUID } from 'crypto';
import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { createDriverVerification } from '@hyke/core';
import type { Repos } from '@hyke/db';
import type { NotificationService } from '../services/notifications.js';
import type { IdentityCheckService } from '../services/identity-check.js';
import { serialiseDriverVerification, serialiseUser } from '../serialise.js';

// ── Admin auth preHandler ─────────────────────────────────────────────────────

function makeAdminAuth() {
  return async function adminAuth(req: FastifyRequest, reply: FastifyReply) {
    const adminToken = process.env['ADMIN_TOKEN'];
    if (!adminToken) {
      // No ADMIN_TOKEN configured — block all admin requests
      return reply.status(503).send({ error: 'Admin access not configured' });
    }
    const authHeader = req.headers['authorization'] ?? '';
    const provided   = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
    if (!provided || provided !== adminToken) {
      return reply.status(401).send({ error: 'Invalid admin token' });
    }
  };
}

// ── Route plugin ──────────────────────────────────────────────────────────────

export async function driverRoutes(
  app: FastifyInstance,
  opts: {
    repos:               Repos;
    notificationService: NotificationService;
    identityCheckService: IdentityCheckService;
  },
) {
  const { repos, notificationService, identityCheckService } = opts;
  const { users, driverVerifications } = repos;

  const authenticate = (req: FastifyRequest, reply: FastifyReply) =>
    (app as unknown as { authenticate(req: FastifyRequest, reply: FastifyReply): Promise<void> })
      .authenticate(req, reply);

  const adminAuth = makeAdminAuth();

  // ── POST /me/driver/documents ───────────────────────────────────────────────
  //
  // The mobile app handles file upload (to S3 / Cloudinary / etc.) and sends
  // the resulting URLs here.  We store the URLs, run an identity check, and
  // move the submission to 'under_review' (or 'rejected' if check fails).

  app.post<{
    Body: {
      idDocumentUrl:   string;
      licenceUrl:      string;
      vehiclePhotoUrl: string;
      selfieUrl:       string;
      idNumber:        string;
    };
  }>('/me/driver/documents', {
    preHandler: [authenticate],
    schema: {
      body: {
        type: 'object',
        required: ['idDocumentUrl', 'licenceUrl', 'vehiclePhotoUrl', 'selfieUrl', 'idNumber'],
        properties: {
          idDocumentUrl:   { type: 'string', minLength: 1 },
          licenceUrl:      { type: 'string', minLength: 1 },
          vehiclePhotoUrl: { type: 'string', minLength: 1 },
          selfieUrl:       { type: 'string', minLength: 1 },
          idNumber:        { type: 'string', minLength: 1, maxLength: 50 },
        },
        additionalProperties: false,
      },
    },
  }, async (req, reply) => {
    const { sub } = req.user as { sub: string };

    // Reject if the driver already has a pending or under-review submission
    const existing = await driverVerifications.findByDriverId(sub);
    if (existing && (existing.status === 'pending' || existing.status === 'under_review')) {
      return reply.status(409).send({
        error: 'A verification submission is already under review',
        status: existing.status,
      });
    }

    const now          = new Date();
    const verification = createDriverVerification({
      id:              randomUUID(),
      driverId:        sub,
      idDocumentUrl:   req.body.idDocumentUrl,
      licenceUrl:      req.body.licenceUrl,
      vehiclePhotoUrl: req.body.vehiclePhotoUrl,
      selfieUrl:       req.body.selfieUrl,
      idNumber:        req.body.idNumber,
      now,
    });

    await driverVerifications.insert(verification);
    await users.updateDriverStatus(sub, 'pending');

    // Run identity check — determines whether we move to under_review or reject
    let identityResult;
    try {
      identityResult = await identityCheckService.check(req.body.idNumber);
    } catch (err) {
      console.error('[IdentityCheck] Unexpected error:', err);
      identityResult = { verified: false, reason: 'Identity service unavailable' };
    }

    let finalStatus: 'under_review' | 'rejected';
    let notes: string | null = null;

    if (identityResult.verified) {
      finalStatus = 'under_review';
    } else {
      finalStatus = 'rejected';
      notes       = identityResult.reason ?? 'Identity check failed';
    }

    const reviewedAt = finalStatus === 'rejected' ? now : null;
    await driverVerifications.updateStatus(verification.id, finalStatus, notes, reviewedAt);
    await users.updateDriverStatus(sub, finalStatus);

    // Return the final state
    verification.status     = finalStatus;
    verification.notes      = notes;
    verification.reviewedAt = reviewedAt;

    return reply.status(201).send(serialiseDriverVerification(verification));
  });

  // ── GET /me/driver/status ───────────────────────────────────────────────────

  app.get('/me/driver/status', { preHandler: [authenticate] }, async (req, reply) => {
    const { sub } = req.user as { sub: string };

    const user         = await users.findById(sub);
    if (!user) return reply.status(404).send({ error: 'User not found' });

    const verification = await driverVerifications.findByDriverId(sub);

    return reply.send({
      driverStatus:  user.driverStatus,
      verification:  verification ? serialiseDriverVerification(verification) : null,
    });
  });

  // ── POST /admin/drivers/:driverId/review ────────────────────────────────────

  app.post<{
    Params: { driverId: string };
    Body:   { decision: 'approved' | 'rejected'; notes?: string };
  }>('/admin/drivers/:driverId/review', {
    preHandler: [adminAuth],
    schema: {
      params: {
        type: 'object',
        required: ['driverId'],
        properties: {
          driverId: { type: 'string' },
        },
      },
      body: {
        type: 'object',
        required: ['decision'],
        properties: {
          decision: { type: 'string', enum: ['approved', 'rejected'] },
          notes:    { type: 'string', minLength: 1, maxLength: 500 },
        },
        additionalProperties: false,
      },
    },
  }, async (req, reply) => {
    const { driverId }         = req.params;
    const { decision, notes }  = req.body;

    // Find the latest verification for this driver
    const verification = await driverVerifications.findByDriverId(driverId);
    if (!verification) {
      return reply.status(404).send({ error: 'No verification submission found for this driver' });
    }

    // Only allow review of under_review submissions
    if (verification.status !== 'under_review') {
      return reply.status(409).send({
        error: `Cannot review a submission with status '${verification.status}'`,
        status: verification.status,
      });
    }

    const reviewedAt = new Date();
    await driverVerifications.updateStatus(
      verification.id,
      decision,
      notes ?? null,
      reviewedAt,
    );
    await users.updateDriverStatus(driverId, decision);

    // Push-notify the driver about the outcome (fire-and-forget — never crash the request)
    const driver = await users.findById(driverId);
    if (driver?.pushToken) {
      const title   = decision === 'approved' ? 'You\'re verified! 🎉' : 'Verification update';
      const message = decision === 'approved'
        ? 'Your driver profile has been approved. You can now go online and start accepting trips.'
        : `Your verification was not approved. ${notes ? notes : 'Please check the app for details.'}`;

      notificationService.sendPushNotification(driver.pushToken, title, message).catch(err => {
        console.error('[Notifications] Failed to notify driver:', err);
      });
    }

    return reply.send({
      driverId,
      verificationId: verification.id,
      decision,
      notes:          notes ?? null,
      reviewedAt:     reviewedAt.toISOString(),
    });
  });
}
