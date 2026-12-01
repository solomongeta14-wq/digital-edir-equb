import { Router } from 'express';
import {
  SystemRole,
  adminUpdateUserStatusSchema,
  changePasswordSchema,
  listUsersQuerySchema,
  updateProfileSchema,
  uuidParamSchema,
} from '@equb-edir/shared';
import { requireAuth, requireSystemRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import type { AuthService } from '../services/auth.service.js';
import { sendSuccess } from '../utils/response.js';

export function createUsersRouter(authService: AuthService): Router {
  const router = Router();

  router.use(requireAuth);

  router.patch(
    '/me',
    validateRequest({ body: updateProfileSchema }),
    async (req, res, next) => {
      try {
        const updated = await authService.updateProfile(req.user!.id, req.body);
        sendSuccess(res, updated, 200, { message: 'Profile updated successfully' });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/me/change-password',
    validateRequest({ body: changePasswordSchema }),
    async (req, res, next) => {
      try {
        await authService.changePassword(
          req.user!.id,
          req.body.currentPassword,
          req.body.newPassword,
        );
        sendSuccess(res, { changed: true }, 200, { message: 'Password updated successfully' });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get('/me/sessions', async (req, res, next) => {
    try {
      const sessions = await authService.listSessions(req.user!.id, req.user!.sessionId);
      sendSuccess(res, sessions);
    } catch (err) {
      next(err);
    }
  });

  router.delete(
    '/me/sessions/:id',
    validateRequest({ params: uuidParamSchema }),
    async (req, res, next) => {
      try {
        await authService.revokeSession(req.user!.id, String(req.params.id));
        sendSuccess(res, { revoked: true });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/',
    requireSystemRole(SystemRole.SUPER_ADMIN),
    validateRequest({ query: listUsersQuerySchema }),
    async (req, res, next) => {
      try {
        const { items, meta } = await authService.listUsers(req.query as never);
        sendSuccess(res, items, 200, { meta });
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/:id/status',
    requireSystemRole(SystemRole.SUPER_ADMIN),
    validateRequest({ params: uuidParamSchema, body: adminUpdateUserStatusSchema }),
    async (req, res, next) => {
      try {
        const updated = await authService.adminUpdateUserStatus(
          req.user!.id,
          String(req.params.id),
          req.body,
        );
        sendSuccess(res, updated, 200, { message: 'User status updated' });
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
