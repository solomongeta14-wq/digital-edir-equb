import { Router } from 'express';
import { createAnnouncementSchema, createMeetingSchema } from '@equb-edir/shared';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import type { CommunicationService } from '../services/communication.service.js';
import { sendSuccess } from '../utils/response.js';

const orgParamsSchema = z.object({ orgId: z.string().uuid('Invalid organization ID') });

export function createCommunicationRouter(commService: CommunicationService): Router {
  const router = Router();
  router.use(requireAuth);

  router.get(
    '/:orgId/announcements',
    validateRequest({ params: orgParamsSchema }),
    async (req, res, next) => {
      try {
        const items = await commService.listAnnouncements(
          String(req.params.orgId),
          req.user!.id,
          req.user!.systemRole,
        );
        sendSuccess(res, items);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/:orgId/announcements',
    validateRequest({ params: orgParamsSchema, body: createAnnouncementSchema }),
    async (req, res, next) => {
      try {
        const created = await commService.publishAnnouncement(
          String(req.params.orgId),
          req.user!.id,
          req.user!.systemRole,
          req.body,
        );
        sendSuccess(res, created, 201, { message: 'Announcement published' });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/:orgId/meetings',
    validateRequest({ params: orgParamsSchema }),
    async (req, res, next) => {
      try {
        const items = await commService.listMeetings(
          String(req.params.orgId),
          req.user!.id,
          req.user!.systemRole,
        );
        sendSuccess(res, items);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/:orgId/meetings',
    validateRequest({ params: orgParamsSchema, body: createMeetingSchema }),
    async (req, res, next) => {
      try {
        const created = await commService.createMeeting(
          String(req.params.orgId),
          req.user!.id,
          req.user!.systemRole,
          req.body,
        );
        sendSuccess(res, created, 201, { message: 'Meeting recorded' });
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
