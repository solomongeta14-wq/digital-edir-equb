import type { Response } from 'express';
import type {
  ApiErrorDetail,
  ApiErrorResponse,
  ApiSuccessResponse,
  PaginationMeta,
} from '@equb-edir/shared';

export function sendSuccess<T>(
  res: Response,
  data: T,
  statusCode = 200,
  options?: { message?: string; meta?: PaginationMeta },
): Response<ApiSuccessResponse<T>> {
  const payload: ApiSuccessResponse<T> = {
    success: true,
    data,
    ...(options?.message ? { message: options.message } : {}),
    ...(options?.meta ? { meta: options.meta } : {}),
    timestamp: new Date().toISOString(),
  };
  return res.status(statusCode).json(payload);
}

export function sendError(
  res: Response,
  statusCode: number,
  code: string,
  message: string,
  options?: { details?: ApiErrorDetail[]; requestId?: string },
): Response<ApiErrorResponse> {
  const payload: ApiErrorResponse = {
    success: false,
    error: {
      code,
      message,
      ...(options?.details && options.details.length > 0 ? { details: options.details } : {}),
    },
    ...(options?.requestId ? { requestId: options.requestId } : {}),
    timestamp: new Date().toISOString(),
  };
  return res.status(statusCode).json(payload);
}
