import { describe, it, expect, beforeEach } from 'vitest';
import { buildApp } from '../app.js';
import { makeInMemoryRepos } from './helpers/in-memory-repos.js';
import type { FastifyInstance } from 'fastify';

// A departure time well in the future
const DEPARTURE = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

const VALID_BODY = {
  riderId:           'rider-1',
  originCity:        'Cape Town',
  destinationCity:   'George',
  departureAt:       DEPARTURE,
  seatsWanted:       2,
  offerPerSeatCents: 15_000,   // R150
};

let app: FastifyInstance;

beforeEach(async () => {
  app = buildApp(makeInMemoryRepos());
  await app.ready();
});

describe('POST /trips', () => {
  it('creates a trip and returns 201', async () => {
    const res = await app.inject({ method: 'POST', url: '/trips', payload: VALID_BODY });
    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.id).toBeTruthy();
    expect(body.status).toBe('open');
    expect(body.riderId).toBe('rider-1');
    expect(body.seatsWanted).toBe(2);
    expect(body.offerPerSeat.cents).toBe(15_000);
    expect(body.totalOffer.cents).toBe(30_000);
  });

  it('returns 422 for past departure', async () => {
    const res = await app.inject({
      method: 'POST', url: '/trips',
      payload: { ...VALID_BODY, departureAt: '2020-01-01T00:00:00Z' },
    });
    expect(res.statusCode).toBe(422);
    expect(res.json().error).toMatch(/departure/i);
  });

  it('returns 422 for offer below R50/seat', async () => {
    const res = await app.inject({
      method: 'POST', url: '/trips',
      payload: { ...VALID_BODY, offerPerSeatCents: 1_000 },
    });
    expect(res.statusCode).toBe(422);
  });

  it('returns 400 for missing required field', async () => {
    const { riderId: _removed, ...incomplete } = VALID_BODY;
    const res = await app.inject({ method: 'POST', url: '/trips', payload: incomplete });
    expect(res.statusCode).toBe(400);
  });
});

describe('GET /trips/:id', () => {
  it('returns 404 for unknown id', async () => {
    const res = await app.inject({ method: 'GET', url: '/trips/nonexistent' });
    expect(res.statusCode).toBe(404);
  });

  it('returns trip after creation', async () => {
    const create = await app.inject({ method: 'POST', url: '/trips', payload: VALID_BODY });
    const { id } = create.json();
    const get = await app.inject({ method: 'GET', url: `/trips/${id}` });
    expect(get.statusCode).toBe(200);
    expect(get.json().id).toBe(id);
  });
});

describe('GET /trips', () => {
  it('returns empty list when no trips', async () => {
    const res = await app.inject({ method: 'GET', url: '/trips' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual([]);
  });

  it('returns open trips', async () => {
    await app.inject({ method: 'POST', url: '/trips', payload: VALID_BODY });
    await app.inject({ method: 'POST', url: '/trips', payload: { ...VALID_BODY, riderId: 'rider-2' } });
    const res = await app.inject({ method: 'GET', url: '/trips' });
    expect(res.json()).toHaveLength(2);
  });
});
