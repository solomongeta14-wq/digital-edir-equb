import { Router } from 'express';
import {
  createInvitationSchema,
  createOrganizationSchema,
  joinByCodeSchema,
  listOrganizationsQuerySchema,
  orgMemberParamsSchema,
  orgRequestParamsSchema,
  requestToJoinSchema,
  reviewJoinRequestSchema,
  updateMembershipRoleSchema,
  updateOrganizationSchema,
  uuidParamSchema,
} from '@equb-edir/shared';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import type { OrganizationService } from '../services/organization.service.js';
import { sendSuccess } from '../utils/response.js';

export function createOrganizationsRouter(orgService: OrganizationService): Router {
  const router = Router();

  router.get(
    '/discover',
    validateRequest({ query: listOrganizationsQuerySchema }),
    async (req, res, next) => {
      try {
        const { items, meta } = await orgService.listPublicOrganizations(req.query as never);
        sendSuccess(res, items, 200, { meta });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/mine',
    requireAuth,
    validateRequest({ query: listOrganizationsQuerySchema }),
    async (req, res, next) => {
      try {
        const { items, meta } = await orgService.listMyOrganizations(
          req.user!.id,
          req.query as never,
        );
        sendSuccess(res, items, 200, { meta });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/',
    requireAuth,
    validateRequest({ body: createOrganizationSchema }),
    async (req, res, next) => {
      try {
        const created = await orgService.createOrganization(req.user!.id, req.body);
        sendSuccess(res, created, 201, { message: 'Organization created successfully' });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/join-by-code',
    requireAuth,
    validateRequest({ body: joinByCodeSchema }),
    async (req, res, next) => {
      try {
        const detail = await orgService.joinByInvitationCode(req.user!.id, req.body.code);
        sendSuccess(res, detail, 200, { message: 'Joined organization successfully' });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/:id',
    optionalAuth,
    validateRequest({ params: uuidParamSchema }),
    async (req, res, next) => {
      try {
        const detail = await orgService.getOrganizationDetail(
          String(req.params.id),
          req.user?.id,
          req.user?.systemRole,
        );
        sendSuccess(res, detail);
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/:id',
    requireAuth,
    validateRequest({ params: uuidParamSchema, body: updateOrganizationSchema }),
    async (req, res, next) => {
      try {
        const updated = await orgService.updateOrganization(
          String(req.params.id),
          req.user!.id,
          req.user!.systemRole,
          req.body,
        );
        sendSuccess(res, updated, 200, { message: 'Organization updated successfully' });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/:id/members',
    requireAuth,
    validateRequest({ params: uuidParamSchema }),
    async (req, res, next) => {
      try {
        const members = await orgService.listMembers(
          String(req.params.id),
          req.user!.id,
          req.user!.systemRole,
        );
        sendSuccess(res, members);
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/:id/members/:membershipId',
    requireAuth,
    validateRequest({ params: orgMemberParamsSchema, body: updateMembershipRoleSchema }),
    async (req, res, next) => {
      try {
        const members = await orgService.updateMemberRoleOrStatus(
          String(req.params.id),
          req.user!.id,
          req.user!.systemRole,
          String(req.params.membershipId),
          req.body,
        );
        sendSuccess(res, members, 200, { message: 'Member updated successfully' });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/:id/invitations',
    requireAuth,
    validateRequest({ params: uuidParamSchema, body: createInvitationSchema }),
    async (req, res, next) => {
      try {
        const inv = await orgService.createInvitation(
          String(req.params.id),
          req.user!.id,
          req.user!.systemRole,
          req.body,
        );
        sendSuccess(res, inv, 201, { message: 'Invitation created' });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/:id/invitations',
    requireAuth,
    validateRequest({ params: uuidParamSchema }),
    async (req, res, next) => {
      try {
        const invs = await orgService.listInvitations(
          String(req.params.id),
          req.user!.id,
          req.user!.systemRole,
        );
        sendSuccess(res, invs);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/:id/join-requests',
    requireAuth,
    validateRequest({ params: uuidParamSchema, body: requestToJoinSchema }),
    async (req, res, next) => {
      try {
        const created = await orgService.requestToJoin(
          String(req.params.id),
          req.user!.id,
          req.body.message,
        );
        sendSuccess(res, created, 201, { message: 'Join request submitted' });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/:id/join-requests',
    requireAuth,
    validateRequest({ params: uuidParamSchema }),
    async (req, res, next) => {
      try {
        const requests = await orgService.listJoinRequests(
          String(req.params.id),
          req.user!.id,
          req.user!.systemRole,
        );
        sendSuccess(res, requests);
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/:id/join-requests/:requestId',
    requireAuth,
    validateRequest({ params: orgRequestParamsSchema, body: reviewJoinRequestSchema }),
    async (req, res, next) => {
      try {
        const updated = await orgService.reviewJoinRequest(
          String(req.params.id),
          req.user!.id,
          req.user!.systemRole,
          String(req.params.requestId),
          req.body,
        );
        sendSuccess(res, updated, 200, { message: 'Join request reviewed' });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/:id/leave',
    requireAuth,
    validateRequest({ params: uuidParamSchema }),
    async (req, res, next) => {
      try {
        await orgService.leaveOrganization(String(req.params.id), req.user!.id);
        sendSuccess(res, { left: true }, 200, { message: 'You have left the organization' });
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
