import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';

describe('API Foundation & Health Endpoints', () => {
  const app = createApp();

  it('GET /api/v1/health returns system health and request correlation header', async () => {
    const res = await request(app).get('/api/v1/health').set('X-Request-Id', 'test-req-123');

    expect(res.status).toBe(200);
    expect(res.headers['x-request-id']).toBe('test-req-123');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.body.success).toBe(true);
    expect(res.body.data.service).toBeDefined();
    expect(['ok', 'degraded']).toContain(res.body.data.status);
    expect(['connected', 'disconnected', 'unconfigured']).toContain(res.body.data.checks.database);
  });

  it('GET /api/v1/system/modules returns all 12 planned/active modules', async () => {
    const res = await request(app).get('/api/v1/system/modules');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data).toHaveLength(12);
  });

  it('returns structured 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/api/v1/non-existent-route');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(res.body.requestId).toBeDefined();
  });
});
