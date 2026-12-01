import { Router } from 'express';
import {
  createEdirEventSchema,
  createHouseholdSchema,
  distributeAssistanceSchema,
  reviewSupportRequestSchema,
} from '@equb-edir/shared';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import type { EdirAdminService } from '../services/edir-admin.service.js';
import { sendSuccess } from '../utils/response.js';

const orgParamsSchema = z.object({ orgId: z.string().uuid('Invalid organization ID') });
const orgReqParamsSchema = z.object({ orgId: z.string().uuid(), requestId: z.string().uuid() });

export function createEdirAdminRouter(edirAdminService: EdirAdminService): Router {
  const router = Router();
  router.use(requireAuth);

  router.get(
    '/:orgId/overview',
    validateRequest({ params: orgParamsSchema }),
    async (req, res, next) => {
      try {
        const overview = await edirAdminService.getOverview(
          String(req.params.orgId),
          req.user!.id,
          req.user!.systemRole,
        );
        sendSuccess(res, overview);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/:orgId/households',
    validateRequest({ params: orgParamsSchema }),
    async (req, res, next) => {
      try {
        const rows = await edirAdminService.listHouseholds(
          String(req.params.orgId),
          req.user!.id,
          req.user!.systemRole,
        );
        sendSuccess(res, rows);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/:orgId/households',
    validateRequest({ params: orgParamsSchema, body: createHouseholdSchema }),
    async (req, res, next) => {
      try {
        const created = await edirAdminService.createHousehold(
          String(req.params.orgId),
          req.user!.id,
          req.user!.systemRole,
          req.body,
        );
        sendSuccess(res, created, 201, { message: 'Household registered' });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/:orgId/events',
    validateRequest({ params: orgParamsSchema, body: createEdirEventSchema }),
    async (req, res, next) => {
      try {
        const created = await edirAdminService.createEvent(
          String(req.params.orgId),
          req.user!.id,
          req.user!.systemRole,
          req.body,
        );
        sendSuccess(res, created, 201, { message: 'Edir event created' });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/:orgId/support-requests',
    validateRequest({ params: orgParamsSchema }),
    async (req, res, next) => {
      try {
        const rows = await edirAdminService.listSupportRequests(
          String(req.params.orgId),
          req.user!.id,
          req.user!.systemRole,
        );
        sendSuccess(res, rows);
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/:orgId/support-requests/:requestId',
    validateRequest({ params: orgReqParamsSchema, body: reviewSupportRequestSchema }),
    async (req, res, next) => {
      try {
        const updated = await edirAdminService.reviewSupportRequest(
          String(req.params.orgId),
          String(req.params.requestId),
          req.user!.id,
          req.user!.systemRole,
          req.body,
        );
        sendSuccess(res, updated, 200, { message: 'Support request reviewed' });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/:orgId/support-requests/:requestId/distribute',
    validateRequest({ params: orgReqParamsSchema, body: distributeAssistanceSchema }),
    async (req, res, next) => {
      try {
        const updated = await edirAdminService.distributeAssistance(
          String(req.params.orgId),
          String(req.params.requestId),
          req.user!.id,
          req.user!.systemRole,
          req.body,
        );
        sendSuccess(res, updated, 200, { message: 'Assistance distributed' });
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
