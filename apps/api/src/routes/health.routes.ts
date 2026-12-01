import { Router } from 'express';
import { SYSTEM_MODULES, type SystemHealthStatus } from '@equb-edir/shared';
import { env } from '../config/env.js';
import { checkDatabaseHealth } from '../db/prisma.js';
import { sendSuccess } from '../utils/response.js';

export const healthRouter = Router();

healthRouter.get('/health', async (_req, res) => {
  const dbStatus = await checkDatabaseHealth();
  const overallStatus: SystemHealthStatus['status'] =
    dbStatus === 'disconnected' ? 'degraded' : 'ok';

  const payload: SystemHealthStatus = {
    status: overallStatus,
    service: env.APP_NAME,
    version: env.APP_VERSION,
    environment: env.NODE_ENV,
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    checks: {
      database: dbStatus,
    },
  };

  sendSuccess(res, payload);
});

healthRouter.get('/system/modules', (_req, res) => {
  sendSuccess(res, SYSTEM_MODULES);
});
