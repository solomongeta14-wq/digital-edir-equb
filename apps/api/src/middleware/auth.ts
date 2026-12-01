import type { NextFunction, Request, Response } from 'express';
import type { SystemRole } from '@equb-edir/shared';
import { AppError } from '../utils/errors.js';
import { verifyAccessToken } from '../utils/jwt.js';

export interface AuthenticatedRequestUser {
  id: string;
  systemRole: SystemRole;
  sessionId: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedRequestUser;
    }
  }
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.header('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    next(AppError.unauthorized('Missing or invalid Authorization Bearer token'));
    return;
  }

  try {
    const payload = verifyAccessToken(token);
    req.user = {
      id: payload.sub,
      systemRole: payload.systemRole,
      sessionId: payload.sessionId,
    };
    next();
  } catch {
    next(AppError.unauthorized('Access token is invalid or expired'));
  }
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    next();
    return;
  }

  try {
    const payload = verifyAccessToken(token);
    req.user = {
      id: payload.sub,
      systemRole: payload.systemRole,
      sessionId: payload.sessionId,
    };
  } catch {
    // Ignore invalid optional tokens
  }
  next();
}

export function requireSystemRole(...allowedRoles: SystemRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(AppError.unauthorized('Authentication is required'));
      return;
    }
    if (!allowedRoles.includes(req.user.systemRole)) {
      next(AppError.forbidden('Insufficient system permissions'));
      return;
    }
    next();
  };
}
