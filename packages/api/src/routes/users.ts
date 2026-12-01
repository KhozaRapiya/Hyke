/**
 * User profile routes — requires a valid JWT.
 *
 * GET  /me             — return the authenticated user's profile
 * PATCH /me            — update name and/or role
 * POST /me/push-token  — register an Expo push token for this device
 */

import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import type { Repos } from '@hyke/db';
import type { UserRole } from '@hyke/core';
import { serialiseUser } from '../serialise.js';

export async function userRoutes(
  app: FastifyInstance,
  opts: { repos: Repos },
) {
  const { users } = opts.repos;

  // All routes in this plugin require a valid JWT
  const authenticate = (req: FastifyRequest, reply: FastifyReply) =>
    (app as unknown as { authenticate(req: FastifyRequest, reply: FastifyReply): Promise<void> })
      .authenticate(req, reply);

  // ── GET /me ────────────────────────────────────────────────────────────────
  app.get('/me', { preHandler: [authenticate] }, async (req, reply) => {
    const { sub } = req.user as { sub: string; role: string };
    const user = await users.findById(sub);
    if (!user) return reply.status(404).send({ error: 'User not found' });
    return reply.send(serialiseUser(user));
  });

  // ── PATCH /me ──────────────────────────────────────────────────────────────
  app.patch<{
    Body: { name?: string; role?: UserRole };
  }>('/me', {
    preHandler: [authenticate],
    schema: {
      body: {
        type: 'object',
        properties: {
          name: { type: 'string', minLength: 1, maxLength: 100 },
          role: { type: 'string', enum: ['rider', 'driver'] },
        },
        additionalProperties: false,
      },
    },
  }, async (req, reply) => {
    const { sub } = req.user as { sub: string; role: string };
    const user = await users.findById(sub);
    if (!user) return reply.status(404).send({ error: 'User not found' });

    const { name, role } = req.body;
    if (!name && !role) return reply.status(400).send({ error: 'Provide at least one of: name, role' });

    await users.update(sub, { name, role });

    // Apply patch to in-memory object to return updated values
    if (name !== undefined) user.name = name;
    if (role !== undefined) user.role = role;

    return reply.send(serialiseUser(user));
  });

  // ── POST /me/push-token ────────────────────────────────────────────────────
  app.post<{
    Body: { token: string };
  }>('/me/push-token', {
    preHandler: [authenticate],
    schema: {
      body: {
        type: 'object',
        required: ['token'],
        properties: {
          token: { type: 'string', minLength: 1, maxLength: 200 },
        },
        additionalProperties: false,
      },
    },
  }, async (req, reply) => {
    const { sub } = req.user as { sub: string };
    await users.savePushToken(sub, req.body.token);
    return reply.status(204).send();
  });
}
