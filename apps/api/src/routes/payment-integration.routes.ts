import { Router } from 'express';
import {
  createPaymentIntentSchema,
  paymentWebhookSchema,
  updateNotificationPreferencesSchema,
} from '@equb-edir/shared';
import { requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import type { PaymentIntegrationService } from '../services/payment-integration.service.js';
import { sendSuccess } from '../utils/response.js';

export function createPaymentIntegrationRouter(
  paymentService: PaymentIntegrationService,
): Router {
  const router = Router();

  router.post(
    '/webhooks/:provider',
    validateRequest({ body: paymentWebhookSchema }),
    async (req, res, next) => {
      try {
        const signature = req.header('x-webhook-signature');
        const rawPayload = JSON.stringify(req.body);
        const updated = await paymentService.handleWebhook(rawPayload, signature, req.body);
        sendSuccess(res, updated, 200, { message: 'Webhook processed' });
      } catch (err) {
        next(err);
      }
    },
  );

  router.use(requireAuth);

  router.get('/intents', async (req, res, next) => {
    try {
      const items = await paymentService.listMyIntents(req.user!.id);
      sendSuccess(res, items);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/intents',
    validateRequest({ body: createPaymentIntentSchema }),
    async (req, res, next) => {
      try {
        const created = await paymentService.createIntent(req.user!.id, req.body);
        sendSuccess(res, created, 201, { message: 'Payment intent initiated' });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get('/notification-preferences', async (req, res, next) => {
    try {
      const prefs = await paymentService.getNotificationPreferences(req.user!.id);
      sendSuccess(res, prefs);
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    '/notification-preferences',
    validateRequest({ body: updateNotificationPreferencesSchema }),
    async (req, res, next) => {
      try {
        const prefs = await paymentService.updateNotificationPreferences(req.user!.id, req.body);
        sendSuccess(res, prefs, 200, { message: 'Notification preferences updated' });
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
