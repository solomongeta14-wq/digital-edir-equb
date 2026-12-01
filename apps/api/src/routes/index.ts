import { Router } from 'express';
import { AuthService } from '../services/auth.service.js';
import { MemberService } from '../services/member.service.js';
import { OrganizationService } from '../services/organization.service.js';
import { createAuthRouter } from './auth.routes.js';
import { healthRouter } from './health.routes.js';
import { createMemberRouter } from './member.routes.js';
import { createOrganizationsRouter } from './organizations.routes.js';
import { createUsersRouter } from './users.routes.js';

export interface ApiRouterDeps {
  authService?: AuthService;
  organizationService?: OrganizationService;
  memberService?: MemberService;
}

export function createApiRouter(deps: ApiRouterDeps = {}): Router {
  const router = Router();
  const authService = deps.authService ?? new AuthService();
  const orgService = deps.organizationService ?? new OrganizationService();
  const memberService = deps.memberService ?? new MemberService();

  router.use('/', healthRouter);
  router.use('/auth', createAuthRouter(authService));
  router.use('/users', createUsersRouter(authService));
  router.use('/organizations', createOrganizationsRouter(orgService));
  router.use('/member', createMemberRouter(memberService));

  return router;
}

export const apiRouter = createApiRouter();
