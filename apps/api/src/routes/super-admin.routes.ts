import { Router } from 'express';
import {
  SystemRole,
  createPlatformTicketSchema,
  reviewOrgVerificationSchema,
  submitOrgVerificationSchema,
  updatePlatformTicketSchema,
  uuidParamSchema,
} from '@equb-edir/shared';
import { z } from 'zod';
import { requireAuth, requireSystemRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import type { SuperAdminService } from '../services/super-admin.service.js';
import { sendSuccess } from '../utils/response.js';

const orgParamsSchema = z.object({ orgId: z.string().uuid('Invalid organization ID') });

export function createSuperAdminRouter(superAdminService: SuperAdminService): Router {
  const router = Router();
  router.use(requireAuth);

  router.post(
    '/organizations/:orgId/verify',
    validateRequest({ params: orgParamsSchema, body: submitOrgVerificationSchema }),
    async (req, res, next) => {
      try {
        const created = await superAdminService.submitOrganizationVerification(
          String(req.params.orgId),
          req.user!.id,
          req.body.evidenceRef,
        );
        sendSuccess(res, created, 201, { message: 'Verification request submitted' });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/tickets',
    validateRequest({ body: createPlatformTicketSchema }),
    async (req, res, next) => {
      try {
        const created = await superAdminService.createTicket(req.user!.id, req.body);
        sendSuccess(res, created, 201, { message: 'Support ticket created' });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get('/tickets', async (req, res, next) => {
    try {
      const items = await superAdminService.listTickets(req.user!.id, req.user!.systemRole);
      sendSuccess(res, items);
    } catch (err) {
      next(err);
    }
  });

  // Platform Super Admin only routes below
  router.get('/overview', requireSystemRole(SystemRole.SUPER_ADMIN), async (_req, res, next) => {
    try {
      const overview = await superAdminService.getOverview();
      sendSuccess(res, overview);
    } catch (err) {
      next(err);
    }
  });

  router.get(
    '/verifications',
    requireSystemRole(SystemRole.SUPER_ADMIN),
    async (_req, res, next) => {
      try {
        const items = await superAdminService.listVerifications();
        sendSuccess(res, items);
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/verifications/:id',
    requireSystemRole(SystemRole.SUPER_ADMIN),
    validateRequest({ params: uuidParamSchema, body: reviewOrgVerificationSchema }),
    async (req, res, next) => {
      try {
        const updated = await superAdminService.reviewVerification(
          String(req.params.id),
          req.user!.id,
          req.body,
        );
        sendSuccess(res, updated, 200, { message: 'Organization verification reviewed' });
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/tickets/:id',
    requireSystemRole(SystemRole.SUPER_ADMIN),
    validateRequest({ params: uuidParamSchema, body: updatePlatformTicketSchema }),
    async (req, res, next) => {
      try {
        const updated = await superAdminService.updateTicket(
          String(req.params.id),
          req.user!.id,
          req.body,
        );
        sendSuccess(res, updated, 200, { message: 'Support ticket updated' });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get('/audit-logs', requireSystemRole(SystemRole.SUPER_ADMIN), async (_req, res, next) => {
    try {
      const logs = await superAdminService.listAuditLogs();
      sendSuccess(res, logs);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
