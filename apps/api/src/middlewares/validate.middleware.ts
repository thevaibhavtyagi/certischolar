import type { Request, Response, NextFunction, RequestHandler } from 'express';
import type { ZodSchema } from 'zod';
import { AppError } from '../utils/app-error.js';

export function validate(
  schema: ZodSchema,
  source: 'body' | 'query' | 'params' = 'body'
): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      const formattedErrors = result.error.errors.map((err) => ({
        field: err.path.join('.'),
        message: err.message,
        code: err.code,
      }));

      return next(
        AppError.badRequest('Request validation failed', 'VALIDATION_ERROR', formattedErrors)
      );
    }

    // Assign parsed and sanitized data back to the request object
    req[source] = result.data;
    next();
  };
}
