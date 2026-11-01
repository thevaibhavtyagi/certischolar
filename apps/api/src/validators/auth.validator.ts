import { z } from 'zod';
import { userRegistrationSchema, loginSchema } from '@certischolar/shared';
import { validate } from '../middlewares/validate.middleware.js';

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1).optional(),
});

export const validateRegister = validate(userRegistrationSchema, 'body');
export const validateLogin = validate(loginSchema, 'body');
export const validateRefreshToken = validate(refreshTokenSchema, 'body');
