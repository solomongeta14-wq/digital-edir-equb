import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { errorHandler } from '../middleware/error-handler.js';
import { requestIdMiddleware } from '../middleware/request-id.js';
import { validateRequest } from '../middleware/validate.js';
import { sendSuccess } from '../utils/response.js';

describe('Request Validation Middleware', () => {
  const testApp = express();
  testApp.use(requestIdMiddleware);
  testApp.use(express.json());
  testApp.post(
    '/items',
    validateRequest({
      body: z.object({
        name: z.string().min(2),
        amount: z.number().positive(),
      }),
    }),
    (req, res) => {
      sendSuccess(res, req.body, 201);
    },
  );
  testApp.use(errorHandler);

  it('returns 400 VALIDATION_ERROR with field details on invalid payload', async () => {
    const res = await request(testApp).post('/items').send({ name: 'A', amount: -5 });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.length).toBeGreaterThanOrEqual(2);
  });

  it('passes valid payload through to route handler', async () => {
    const res = await request(testApp).post('/items').send({ name: 'Equb Pool', amount: 500 });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toEqual({ name: 'Equb Pool', amount: 500 });
  });
});
