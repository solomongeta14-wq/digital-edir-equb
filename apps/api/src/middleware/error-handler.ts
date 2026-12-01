import type { NextFunction, Request, Response } from 'express';
import { ERROR_CODES } from '@equb-edir/shared';
import { AppError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { sendError } from '../utils/response.js';

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(AppError.notFound(`Route ${req.method} ${req.originalUrl} not found`));
}

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    if (!err.isOperational) {
      logger.error('Non-operational AppError', {
        requestId: req.requestId,
        code: err.code,
        message: err.message,
      });
    }
    sendError(res, err.statusCode, err.code, err.message, {
      details: err.details,
      requestId: req.requestId,
    });
    return;
  }

  logger.error('Unhandled server error', {
    requestId: req.requestId,
    name: err.name,
    message: err.message,
  });

  sendError(
    res,
    500,
    ERROR_CODES.INTERNAL_SERVER_ERROR,
    process.env.NODE_ENV === 'production'
      ? 'An unexpected internal error occurred'
      : err.message || 'An unexpected internal error occurred',
    { requestId: req.requestId },
  );
}
