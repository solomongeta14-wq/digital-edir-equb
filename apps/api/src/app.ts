import express, { type Express } from 'express';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { requestIdMiddleware } from './middleware/request-id.js';
import { requestLoggerMiddleware } from './middleware/request-logger.js';
import { applySecurityMiddleware } from './middleware/security.js';
import { createApiRouter } from './routes/index.js';
import { AuthService } from './services/auth.service.js';
import { EqubAdminService } from './services/equb-admin.service.js';
import { MemberService } from './services/member.service.js';
import { OrganizationService } from './services/organization.service.js';

export interface AppDependencies {
  authService?: AuthService;
  organizationService?: OrganizationService;
  memberService?: MemberService;
  equbAdminService?: EqubAdminService;
}

export function createApp(deps: AppDependencies = {}): Express {
  const app = express();

  app.use(requestIdMiddleware);
  app.use(requestLoggerMiddleware);
  applySecurityMiddleware(app);

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  app.use(env.API_PREFIX, createApiRouter(deps));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
