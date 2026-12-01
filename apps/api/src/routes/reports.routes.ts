import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import type { ReportsService } from '../services/reports.service.js';
import { sendSuccess } from '../utils/response.js';

const orgParamsSchema = z.object({ orgId: z.string().uuid('Invalid organization ID') });

export function createReportsRouter(reportsService: ReportsService): Router {
  const router = Router();
  router.use(requireAuth);

  router.get(
    '/:orgId/summary',
    validateRequest({ params: orgParamsSchema }),
    async (req, res, next) => {
      try {
        const summary = await reportsService.getOrganizationSummary(
          String(req.params.orgId),
          req.user!.id,
          req.user!.systemRole,
        );
        sendSuccess(res, summary);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/:orgId/export.csv',
    validateRequest({ params: orgParamsSchema }),
    async (req, res, next) => {
      try {
        const csv = await reportsService.exportOrganizationLedgerCsv(
          String(req.params.orgId),
          req.user!.id,
          req.user!.systemRole,
        );
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="ledger-export.csv"');
        res.status(200).send(csv);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
