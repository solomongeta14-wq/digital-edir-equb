import type { NextFunction, Request, Response } from 'express';
import type { ZodTypeAny } from 'zod';
import { AppError } from '../utils/errors.js';

interface ValidationSchemas {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
}

export function validateRequest(schemas: ValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const details: { field?: string; message: string; code?: string }[] = [];

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) {
        result.error.issues.forEach((issue) =>
          details.push({
            field: `params.${issue.path.join('.')}`,
            message: issue.message,
            code: issue.code,
          }),
        );
      } else {
        req.params = result.data;
      }
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (!result.success) {
        result.error.issues.forEach((issue) =>
          details.push({
            field: `query.${issue.path.join('.')}`,
            message: issue.message,
            code: issue.code,
          }),
        );
      } else {
        req.query = result.data;
      }
    }

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body);
      if (!result.success) {
        result.error.issues.forEach((issue) =>
          details.push({
            field: issue.path.join('.') || 'body',
            message: issue.message,
            code: issue.code,
          }),
        );
      } else {
        req.body = result.data;
      }
    }

    if (details.length > 0) {
      next(AppError.validation('Request validation failed', details));
      return;
    }

    next();
  };
}
