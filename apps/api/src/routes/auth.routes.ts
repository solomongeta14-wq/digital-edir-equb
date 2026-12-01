import { Router } from 'express';
import {
  forgotPasswordSchema,
  loginSchema,
  refreshTokenSchema,
  registerSchema,
  resetPasswordSchema,
} from '@equb-edir/shared';
import { requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import type { AuthService, RequestContext } from '../services/auth.service.js';
import { sendSuccess } from '../utils/response.js';

function getContext(req: { header: (name: string) => string | undefined; ip?: string }): RequestContext {
  return {
    userAgent: req.header('user-agent') ?? null,
    ipAddress: req.ip ?? null,
  };
}

export function createAuthRouter(authService: AuthService): Router {
  const router = Router();

  router.post(
    '/register',
    validateRequest({ body: registerSchema }),
    async (req, res, next) => {
      try {
        const result = await authService.register(req.body, getContext(req));
        sendSuccess(res, result, 201, { message: 'Account registered successfully' });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/login',
    validateRequest({ body: loginSchema }),
    async (req, res, next) => {
      try {
        const result = await authService.login(req.body, getContext(req));
        sendSuccess(res, result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/refresh',
    validateRequest({ body: refreshTokenSchema }),
    async (req, res, next) => {
      try {
        const tokens = await authService.refresh(req.body.refreshToken);
        sendSuccess(res, { tokens });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/logout',
    validateRequest({ body: refreshTokenSchema }),
    async (req, res, next) => {
      try {
        await authService.logout(req.body.refreshToken);
        sendSuccess(res, { loggedOut: true });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/forgot-password',
    validateRequest({ body: forgotPasswordSchema }),
    async (req, res, next) => {
      try {
        const result = await authService.requestPasswordReset(req.body.identifier);
        sendSuccess(res, result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/reset-password',
    validateRequest({ body: resetPasswordSchema }),
    async (req, res, next) => {
      try {
        await authService.resetPassword(req.body.token, req.body.newPassword);
        sendSuccess(res, { reset: true }, 200, {
          message: 'Password has been reset successfully',
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get('/me', requireAuth, async (req, res, next) => {
    try {
      const user = await authService.getProfile(req.user!.id);
      sendSuccess(res, user);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
