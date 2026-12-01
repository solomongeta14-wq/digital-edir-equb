import { Router } from 'express';
import {
  createSupportRequestSchema,
  listNotificationsQuerySchema,
  listTransactionsQuerySchema,
  rsvpEventSchema,
  submitPaymentEvidenceSchema,
  uuidParamSchema,
} from '@equb-edir/shared';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import type { MemberService } from '../services/member.service.js';
import { sendSuccess } from '../utils/response.js';

const orgIdParamSchema = z.object({ orgId: z.string().uuid('Invalid organization ID') });
const eventIdParamSchema = z.object({ eventId: z.string().uuid('Invalid event ID') });

export function createMemberRouter(memberService: MemberService): Router {
  const router = Router();

  router.use(requireAuth);

  router.get('/dashboard', async (req, res, next) => {
    try {
      const summary = await memberService.getDashboardSummary(req.user!.id);
      sendSuccess(res, summary);
    } catch (err) {
      next(err);
    }
  });

  router.get('/obligations', async (req, res, next) => {
    try {
      const orgId = typeof req.query.organizationId === 'string' ? req.query.organizationId : undefined;
      const obligations = await memberService.listMyObligations(req.user!.id, orgId);
      sendSuccess(res, obligations);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/payments',
    validateRequest({ body: submitPaymentEvidenceSchema }),
    async (req, res, next) => {
      try {
        const created = await memberService.submitPaymentEvidence(req.user!.id, req.body);
        sendSuccess(res, created, 201, { message: 'Payment evidence submitted' });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/payments',
    validateRequest({ query: listTransactionsQuerySchema }),
    async (req, res, next) => {
      try {
        const { items, meta } = await memberService.listMyPayments(
          req.user!.id,
          req.query as never,
        );
        sendSuccess(res, items, 200, { meta });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/payments/:id/receipt',
    validateRequest({ params: uuidParamSchema }),
    async (req, res, next) => {
      try {
        const receipt = await memberService.getPaymentReceipt(req.user!.id, String(req.params.id));
        sendSuccess(res, receipt);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/equb/:orgId',
    validateRequest({ params: orgIdParamSchema }),
    async (req, res, next) => {
      try {
        const data = await memberService.getEqubMemberArea(
          req.user!.id,
          String(req.params.orgId),
        );
        sendSuccess(res, data);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/payouts/:id/acknowledge',
    validateRequest({ params: uuidParamSchema }),
    async (req, res, next) => {
      try {
        const payout = await memberService.acknowledgePayout(
          req.user!.id,
          String(req.params.id),
        );
        sendSuccess(res, payout, 200, { message: 'Payout receipt acknowledged' });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/edir/:orgId',
    validateRequest({ params: orgIdParamSchema }),
    async (req, res, next) => {
      try {
        const data = await memberService.getEdirMemberArea(
          req.user!.id,
          String(req.params.orgId),
        );
        sendSuccess(res, data);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/edir/events/:eventId/rsvp',
    validateRequest({ params: eventIdParamSchema, body: rsvpEventSchema }),
    async (req, res, next) => {
      try {
        await memberService.rsvpToEvent(
          req.user!.id,
          String(req.params.eventId),
          req.body.status,
        );
        sendSuccess(res, { updated: true }, 200, { message: 'Event RSVP updated' });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/edir/:orgId/support-requests',
    validateRequest({ params: orgIdParamSchema, body: createSupportRequestSchema }),
    async (req, res, next) => {
      try {
        const created = await memberService.submitSupportRequest(
          req.user!.id,
          String(req.params.orgId),
          req.body,
        );
        sendSuccess(res, created, 201, { message: 'Support request submitted' });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/notifications',
    validateRequest({ query: listNotificationsQuerySchema }),
    async (req, res, next) => {
      try {
        const { items, unreadCount, meta } = await memberService.listNotifications(
          req.user!.id,
          req.query as never,
        );
        sendSuccess(res, { items, unreadCount }, 200, { meta });
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/notifications/:id/read',
    validateRequest({ params: uuidParamSchema }),
    async (req, res, next) => {
      try {
        await memberService.markNotificationRead(req.user!.id, String(req.params.id));
        sendSuccess(res, { read: true });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post('/notifications/read-all', async (req, res, next) => {
    try {
      await memberService.markAllNotificationsRead(req.user!.id);
      sendSuccess(res, { readAll: true });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
