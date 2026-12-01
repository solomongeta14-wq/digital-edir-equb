import { ERROR_CODES, ERROR_HTTP_STATUS, type ApiErrorDetail, type ErrorCode } from '@equb-edir/shared';

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly statusCode: number;
  public readonly details?: ApiErrorDetail[];
  public readonly isOperational: boolean;

  constructor(
    code: ErrorCode,
    message: string,
    details?: ApiErrorDetail[],
    isOperational = true,
  ) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = ERROR_HTTP_STATUS[code];
    this.details = details;
    this.isOperational = isOperational;
    Object.setPrototypeOf(this, AppError.prototype);
  }

  static validation(message: string, details?: ApiErrorDetail[]): AppError {
    return new AppError(ERROR_CODES.VALIDATION_ERROR, message, details);
  }

  static notFound(message = 'Requested resource was not found'): AppError {
    return new AppError(ERROR_CODES.NOT_FOUND, message);
  }

  static unauthorized(message = 'Authentication is required'): AppError {
    return new AppError(ERROR_CODES.UNAUTHORIZED, message);
  }

  static forbidden(message = 'You do not have permission to perform this action'): AppError {
    return new AppError(ERROR_CODES.FORBIDDEN, message);
  }
}
