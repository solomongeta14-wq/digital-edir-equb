import { Router } from 'express';
import {
  completeEqubPayoutSchema,
  conductLotterySchema,
  createEqubCycleSchema,
  verifyPaymentSchema,
} from '@equb-edir/shared';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import type { EqubAdminService } from '../services/equb-admin.service.js';
import { sendSuccess } from '../utils/response.js';

const orgParamsSchema = z.object({ orgId: z.string().uuid('Invalid organization ID') });
const orgPaymentParamsSchema = z.object({
  orgId: z.string().uuid(),
  paymentId: z.string().uuid(),
});
const orgPayoutParamsSchema = z.object({
  orgId: z.string().uuid(),
  payoutId: z.string().uuid(),
});

export function createEqubAdminRouter(equbAdminService: EqubAdminService): Router {
  const router = Router();

  router.use(requireAuth);

  router.get(
    '/:orgId/overview',
    validateRequest({ params: orgParamsSchema }),
    async (req, res, next) => {
      try {
        const overview = await equbAdminService.getOverview(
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
    '/:orgId/cycles',
    validateRequest({ params: orgParamsSchema }),
    async (req, res, next) => {
      try {
        const cycles = await equbAdminService.listCycles(
          String(req.params.orgId),
          req.user!.id,
          req.user!.systemRole,
        );
        sendSuccess(res, cycles);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/:orgId/cycles',
    validateRequest({ params: orgParamsSchema, body: createEqubCycleSchema }),
    async (req, res, next) => {
      try {
        const cycle = await equbAdminService.createCycle(
          String(req.params.orgId),
          req.user!.id,
          req.user!.systemRole,
          req.body,
        );
        sendSuccess(res, cycle, 201, { message: 'Equb cycle and member obligations created' });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/:orgId/verifications',
    validateRequest({ params: orgParamsSchema }),
    async (req, res, next) => {
      try {
        const queue = await equbAdminService.listVerificationQueue(
          String(req.params.orgId),
          req.user!.id,
          req.user!.systemRole,
        );
        sendSuccess(res, queue);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/:orgId/verifications/:paymentId',
    validateRequest({ params: orgPaymentParamsSchema, body: verifyPaymentSchema }),
    async (req, res, next) => {
      try {
        await equbAdminService.verifyPayment(
          String(req.params.orgId),
          String(req.params.paymentId),
          req.user!.id,
          req.user!.systemRole,
          req.body,
        );
        sendSuccess(res, { verified: true }, 200, { message: 'Payment verification recorded' });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/:orgId/lottery',
    validateRequest({ params: orgParamsSchema }),
    async (req, res, next) => {
      try {
        const draws = await equbAdminService.listLotteryDraws(
          String(req.params.orgId),
          req.user!.id,
          req.user!.systemRole,
        );
        sendSuccess(res, draws);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/:orgId/lottery/draw',
    validateRequest({ params: orgParamsSchema, body: conductLotterySchema }),
    async (req, res, next) => {
      try {
        const result = await equbAdminService.conductLotteryDraw(
          String(req.params.orgId),
          req.user!.id,
          req.user!.systemRole,
          req.body,
        );
        sendSuccess(res, result, 201, { message: 'Lottery draw conducted and payout published' });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/:orgId/payouts',
    validateRequest({ params: orgParamsSchema }),
    async (req, res, next) => {
      try {
        const payouts = await equbAdminService.listPayouts(
          String(req.params.orgId),
          req.user!.id,
          req.user!.systemRole,
        );
        sendSuccess(res, payouts);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/:orgId/payouts/:payoutId/complete',
    validateRequest({ params: orgPayoutParamsSchema, body: completeEqubPayoutSchema }),
    async (req, res, next) => {
      try {
        const updated = await equbAdminService.completePayout(
          String(req.params.orgId),
          String(req.params.payoutId),
          req.user!.id,
          req.user!.systemRole,
          req.body,
        );
        sendSuccess(res, updated, 200, { message: 'Equb payout completed' });
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
