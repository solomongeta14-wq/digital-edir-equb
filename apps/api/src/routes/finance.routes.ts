import { Router } from 'express';
import { createLedgerEntrySchema, reverseLedgerEntrySchema } from '@equb-edir/shared';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import type { FinanceService } from '../services/finance.service.js';
import { sendSuccess } from '../utils/response.js';

const orgParamsSchema = z.object({ orgId: z.string().uuid('Invalid organization ID') });
const orgEntryParamsSchema = z.object({ orgId: z.string().uuid(), entryId: z.string().uuid() });

export function createFinanceRouter(financeService: FinanceService): Router {
  const router = Router();
  router.use(requireAuth);

  router.get(
    '/:orgId/ledger',
    validateRequest({ params: orgParamsSchema }),
    async (req, res, next) => {
      try {
        const entries = await financeService.listLedger(
          String(req.params.orgId),
          req.user!.id,
          req.user!.systemRole,
        );
        sendSuccess(res, entries);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/:orgId/entries',
    validateRequest({ params: orgParamsSchema, body: createLedgerEntrySchema }),
    async (req, res, next) => {
      try {
        const created = await financeService.createLedgerEntry(
          String(req.params.orgId),
          req.user!.id,
          req.user!.systemRole,
          req.body,
        );
        sendSuccess(res, created, 201, { message: 'Ledger entry posted' });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/:orgId/entries/:entryId/reverse',
    validateRequest({ params: orgEntryParamsSchema, body: reverseLedgerEntrySchema }),
    async (req, res, next) => {
      try {
        const reversal = await financeService.reverseLedgerEntry(
          String(req.params.orgId),
          String(req.params.entryId),
          req.user!.id,
          req.user!.systemRole,
          req.body,
        );
        sendSuccess(res, reversal, 201, { message: 'Ledger reversal posted' });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/:orgId/reconciliation',
    validateRequest({ params: orgParamsSchema }),
    async (req, res, next) => {
      try {
        const summary = await financeService.getReconciliation(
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

  return router;
}
