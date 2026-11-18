import { StatusCodes } from 'http-status-codes';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly isOperational: boolean;
  public readonly details?: unknown;

  constructor(message: string, statusCode: number, code: string, details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
    this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(message: string, code = 'BAD_REQUEST', details?: unknown): AppError {
    return new AppError(message, StatusCodes.BAD_REQUEST, code, details);
  }

  static unauthorized(message: string = 'Unauthorized', code = 'UNAUTHORIZED', details?: unknown): AppError {
    return new AppError(message, StatusCodes.UNAUTHORIZED, code, details);
  }

  static forbidden(message: string = 'Forbidden', code = 'FORBIDDEN', details?: unknown): AppError {
    return new AppError(message, StatusCodes.FORBIDDEN, code, details);
  }

  static notFound(message: string = 'Resource not found', code = 'NOT_FOUND', details?: unknown): AppError {
    return new AppError(message, StatusCodes.NOT_FOUND, code, details);
  }

  static conflict(message: string, code = 'CONFLICT', details?: unknown): AppError {
    return new AppError(message, StatusCodes.CONFLICT, code, details);
  }

  static tooLarge(message: string = 'Payload too large', code = 'PAYLOAD_TOO_LARGE', details?: unknown): AppError {
    return new AppError(message, StatusCodes.REQUEST_TOO_LONG, code, details);
  }

  static unprocessable(message: string, code = 'UNPROCESSABLE', details?: unknown): AppError {
    return new AppError(message, StatusCodes.UNPROCESSABLE_ENTITY, code, details);
  }

  static tooManyRequests(message: string = 'Too many requests', code = 'TOO_MANY_REQUESTS', details?: unknown): AppError {
    return new AppError(message, StatusCodes.TOO_MANY_REQUESTS, code, details);
  }

  static internal(message: string = 'Internal server error', code = 'INTERNAL_ERROR', details?: unknown): AppError {
    return new AppError(message, StatusCodes.INTERNAL_SERVER_ERROR, code, details);
  }

  static serviceUnavailable(message: string = 'Service unavailable', code = 'SERVICE_UNAVAILABLE', details?: unknown): AppError {
    return new AppError(message, StatusCodes.SERVICE_UNAVAILABLE, code, details);
  }
}
