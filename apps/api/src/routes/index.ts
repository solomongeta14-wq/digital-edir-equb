import { Router } from 'express';
import { AuthService } from '../services/auth.service.js';
import { createAuthRouter } from './auth.routes.js';
import { healthRouter } from './health.routes.js';
import { createUsersRouter } from './users.routes.js';

export function createApiRouter(authService: AuthService = new AuthService()): Router {
  const router = Router();

  router.use('/', healthRouter);
  router.use('/auth', createAuthRouter(authService));
  router.use('/users', createUsersRouter(authService));

  return router;
}

export const apiRouter = createApiRouter();
