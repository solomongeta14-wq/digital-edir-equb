import { Router } from 'express';
import { AuthService } from '../services/auth.service.js';
import { CommunicationService } from '../services/communication.service.js';
import { EdirAdminService } from '../services/edir-admin.service.js';
import { EqubAdminService } from '../services/equb-admin.service.js';
import { FinanceService } from '../services/finance.service.js';
import { MemberService } from '../services/member.service.js';
import { OrganizationService } from '../services/organization.service.js';
import { PaymentIntegrationService } from '../services/payment-integration.service.js';
import { ReportsService } from '../services/reports.service.js';
import { SuperAdminService } from '../services/super-admin.service.js';
import { createAuthRouter } from './auth.routes.js';
import { createCommunicationRouter } from './communication.routes.js';
import { createEdirAdminRouter } from './edir-admin.routes.js';
import { createEqubAdminRouter } from './equb-admin.routes.js';
import { createFinanceRouter } from './finance.routes.js';
import { healthRouter } from './health.routes.js';
import { createMemberRouter } from './member.routes.js';
import { createOrganizationsRouter } from './organizations.routes.js';
import { createPaymentIntegrationRouter } from './payment-integration.routes.js';
import { createReportsRouter } from './reports.routes.js';
import { createSuperAdminRouter } from './super-admin.routes.js';
import { createUsersRouter } from './users.routes.js';

export interface ApiRouterDeps {
  authService?: AuthService;
  organizationService?: OrganizationService;
  memberService?: MemberService;
  equbAdminService?: EqubAdminService;
  edirAdminService?: EdirAdminService;
  financeService?: FinanceService;
  communicationService?: CommunicationService;
  paymentIntegrationService?: PaymentIntegrationService;
  reportsService?: ReportsService;
  superAdminService?: SuperAdminService;
}

export function createApiRouter(deps: ApiRouterDeps = {}): Router {
  const router = Router();
  const authService = deps.authService ?? new AuthService();
  const orgService = deps.organizationService ?? new OrganizationService();
  const memberService = deps.memberService ?? new MemberService();
  const equbAdminService = deps.equbAdminService ?? new EqubAdminService();
  const edirAdminService = deps.edirAdminService ?? new EdirAdminService();
  const financeService = deps.financeService ?? new FinanceService();
  const communicationService = deps.communicationService ?? new CommunicationService();
  const paymentIntegrationService =
    deps.paymentIntegrationService ?? new PaymentIntegrationService();
  const reportsService = deps.reportsService ?? new ReportsService();
  const superAdminService = deps.superAdminService ?? new SuperAdminService();

  router.use('/', healthRouter);
  router.use('/auth', createAuthRouter(authService));
  router.use('/users', createUsersRouter(authService));
  router.use('/organizations', createOrganizationsRouter(orgService));
  router.use('/member', createMemberRouter(memberService));
  router.use('/equb', createEqubAdminRouter(equbAdminService));
  router.use('/edir', createEdirAdminRouter(edirAdminService));
  router.use('/finance', createFinanceRouter(financeService));
  router.use('/communication', createCommunicationRouter(communicationService));
  router.use('/payments', createPaymentIntegrationRouter(paymentIntegrationService));
  router.use('/reports', createReportsRouter(reportsService));
  router.use('/admin', createSuperAdminRouter(superAdminService));

  return router;
}

export const apiRouter = createApiRouter();
