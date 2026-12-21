import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { connectDb, disconnectDb } from '../src/config/db.js';
import { Incident } from '../src/models/Incident.js';

const app = createApp();
const BASE = '/api/incidents';
const MISSING_ID = '507f1f77bcf86cd799439011';
const valid = { title: 'Checkout is failing', service: 'payments', severity: 'high' };
const fix = { status: 'resolved', rootCause: 'Bad config', resolution: 'Rolled back' };
let mongo;

const create = async (overrides = {}) =>
  (await request(app).post(BASE).send({ ...valid, ...overrides }).expect(201)).body;
const setStatus = (id, body) => request(app).post(`${BASE}/${id}/status`).send(body);

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await connectDb(mongo.getUri());
}, 180_000);
beforeEach(() => Incident.deleteMany({}));
afterAll(async () => {
  await disconnectDb();
  await mongo?.stop();
});

describe('security headers', () => {
  it('sets a content security policy that still works over plain HTTP', async () => {
    const { headers } = await request(app).get('/api/health').expect(200);
    expect(headers['content-security-policy']).toContain("default-src 'self'");
    expect(headers['content-security-policy']).not.toContain('upgrade-insecure-requests');
  });
});

describe('health', () => {
  it('returns ok and database connected when MongoDB is connected', async () => {
    const { body } = await request(app).get('/api/health').expect(200);
    expect(body).toEqual({ status: 'ok', database: 'connected' });
  });

  it('returns 503 and database disconnected when MongoDB is disconnected', async () => {
    await disconnectDb();
    try {
      const { body } = await request(app).get('/api/health').expect(503);
      expect(body).toEqual({ status: 'error', database: 'disconnected' });
    } finally {
      await connectDb(mongo.getUri());
    }
  });
});

describe('creating incidents', () => {
  it('creates an open incident with a first timeline entry', async () => {
    const incident = await create();
    expect(incident).toMatchObject({ ...valid, status: 'open', resolvedAt: null });
    expect(incident.timeline).toHaveLength(1);
  });

  it('reports every invalid field', async () => {
    const { body } = await request(app).post(BASE).send({ title: 'abc', severity: 'urgent' }).expect(400);
    expect(body.error.details.map((d) => d.field).sort()).toEqual(['service', 'severity', 'title']);
  });

  it('rejects whitespace-only text', async () => {
    await request(app).post(BASE).send({ ...valid, service: '   ' }).expect(400);
  });

  it('does not let clients set workflow fields', async () => {
    await request(app).post(BASE).send({ ...valid, status: 'resolved' }).expect(400);
  });

  it('returns 400 for malformed JSON', async () => {
    const { body } = await request(app).post(BASE).type('json').send('{"title":').expect(400);
    expect(body.error.message).toMatch(/not valid JSON/);
  });
});

describe('listing incidents', () => {
  it('combines filters and search', async () => {
    await create({ title: 'Payments are slow' });
    await create({ title: 'Payments are down', severity: 'critical' });
    await create({ title: 'Login is broken', service: 'auth', severity: 'critical' });
    const { body } = await request(app).get(BASE).query({ severity: 'critical', search: 'PAYMENTS' }).expect(200);
    expect(body.items.map((i) => i.title)).toEqual(['Payments are down']);
  });

  it('treats regex characters in search as plain text', async () => {
    await create();
    const { body } = await request(app).get(BASE).query({ search: '.*(' }).expect(200);
    expect(body.total).toBe(0);
  });

  it('paginates newest first', async () => {
    for (const n of [1, 2, 3]) await create({ title: `Incident ${n}` });
    const { body } = await request(app).get(BASE).query({ page: 2, limit: 2 }).expect(200);
    expect(body).toMatchObject({ total: 3, pages: 2, page: 2 });
    expect(body.items.map((i) => i.title)).toEqual(['Incident 1']);
  });

  it('rejects invalid query values', async () => {
    await request(app).get(`${BASE}?page=0`).expect(400);
    await request(app).get(`${BASE}?status=closed`).expect(400);
  });

  it('does not pass query operators to MongoDB', async () => {
    await create();
    // If $ne reached the database, this open incident would be filtered out.
    const { body } = await request(app).get(`${BASE}?status[$ne]=open`).expect(200);
    expect(body.total).toBe(1);
  });
});

describe('status workflow', () => {
  it('goes open -> investigating -> resolved', async () => {
    const { _id } = await create();
    await setStatus(_id, { status: 'investigating' }).expect(200);
    const { body } = await setStatus(_id, fix).expect(200);
    expect(body).toMatchObject(fix);
    expect(body.resolvedAt).toBeTruthy();
    expect(body.timeline).toHaveLength(3);
  });

  it('does not allow skipping investigation', async () => {
    const { _id } = await create();
    await setStatus(_id, fix).expect(409);
  });

  it('requires a root cause and resolution to resolve', async () => {
    const { _id } = await create();
    await setStatus(_id, { status: 'investigating' }).expect(200);
    const { body } = await setStatus(_id, { status: 'resolved' }).expect(400);
    expect(body.error.details.map((d) => d.field)).toEqual(['rootCause', 'resolution']);
  });

  it('clears resolution data on reopen but keeps it in the timeline', async () => {
    const { _id } = await create();
    await setStatus(_id, { status: 'investigating' });
    await setStatus(_id, fix);
    const { body } = await setStatus(_id, { status: 'investigating' }).expect(200);
    expect(body).toMatchObject({ rootCause: '', resolution: '', resolvedAt: null });
    expect(body.timeline.some((t) => t.message.includes('Bad config'))).toBe(true);
  });

  it('applies only one of two simultaneous changes', async () => {
    const { _id } = await create();
    const results = await Promise.all([1, 2].map(() => setStatus(_id, { status: 'investigating' })));
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  });
});

describe('editing, notes and deletion', () => {
  it('updates fields and logs a severity change', async () => {
    const { _id } = await create();
    const { body } = await request(app).patch(`${BASE}/${_id}`).send({ severity: 'low' }).expect(200);
    expect(body.severity).toBe('low');
    expect(body.title).toBe(valid.title);
    expect(body.timeline.at(-1).message).toBe('Changed severity from high to low');
  });

  it('rejects an empty update', async () => {
    const { _id } = await create();
    await request(app).patch(`${BASE}/${_id}`).send({}).expect(400);
  });

  it('adds a note and rejects an empty one', async () => {
    const { _id } = await create();
    const { body } = await request(app).post(`${BASE}/${_id}/notes`).send({ message: 'Checking logs', author: 'Asha' }).expect(201);
    expect(body.timeline.at(-1)).toMatchObject({ type: 'note', message: 'Checking logs', author: 'Asha' });
    await request(app).post(`${BASE}/${_id}/notes`).send({ message: ' ' }).expect(400);
  });

  it('deletes an incident', async () => {
    const { _id } = await create();
    await request(app).delete(`${BASE}/${_id}`).expect(204);
    await request(app).get(`${BASE}/${_id}`).expect(404);
  });

  it('separates malformed ids from missing incidents', async () => {
    await request(app).get(`${BASE}/not-an-id`).expect(400);
    await request(app).get(`${BASE}/${MISSING_ID}`).expect(404);
    await request(app).patch(`${BASE}/${MISSING_ID}`).send({ severity: 'low' }).expect(404);
    await setStatus(MISSING_ID, { status: 'investigating' }).expect(404);
  });
});

describe('stats', () => {
  it('returns zeros and no average when empty', async () => {
    const { body } = await request(app).get(`${BASE}/stats`).expect(200);
    expect(body).toEqual({
      counts: { open: 0, investigating: 0, resolved: 0 },
      unresolvedCritical: 0,
      avgResolutionMs: null,
    });
  });

  it('averages resolution time and counts unresolved critical incidents', async () => {
    const createdAt = new Date('2026-01-01T00:00:00Z');
    const resolved = (hours) => ({ ...valid, status: 'resolved', createdAt, resolvedAt: new Date(+createdAt + hours * 3_600_000) });
    await Incident.create([resolved(1), resolved(3), { ...valid, severity: 'critical' }]);
    const { body } = await request(app).get(`${BASE}/stats`).expect(200);
    expect(body).toMatchObject({ counts: { open: 1, resolved: 2 }, unresolvedCritical: 1, avgResolutionMs: 2 * 3_600_000 });
  });
});
