import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { UserRole } from '@certischolar/shared';
import {
  register,
  login,
  refreshToken,
  logout,
  getProfile,
  updateProfile,
  changePassword,
  forgotPassword,
  verifyResetToken,
  resetPassword,
  verifyInvite,
  createInvitation,
  listInvitations,
  revokeInvitation,
} from '../controllers/auth.controller.js';
import {
  validateRegister,
  validateLogin,
  validateRefreshToken,
  validateCreateInvitation,
} from '../validators/auth.validator.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { authorize } from '../middlewares/authorize.middleware.js';
import { env } from '../config/env.js';

const router = Router();

// Brute-force guard on public credential and invite-probing routes in production
const authSensitiveLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  skip: (req) =>
    env.NODE_ENV !== 'production' ||
    req.ip === '127.0.0.1' ||
    req.ip === '::1' ||
    req.ip === '::ffff:127.0.0.1',
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many authentication attempts. Please try again in 15 minutes.',
    },
  },
});

// Tighter limiter specifically on password-reset abuse vectors in production
const passwordResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skip: (req) =>
    env.NODE_ENV !== 'production' ||
    req.ip === '127.0.0.1' ||
    req.ip === '::1' ||
    req.ip === '::ffff:127.0.0.1',
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many password reset requests. Please try again in 15 minutes.',
    },
  },
});

router.post('/register', authSensitiveLimiter, validateRegister, register);
router.post('/login', authSensitiveLimiter, validateLogin, login);
router.post('/forgot-password', passwordResetLimiter, forgotPassword);
router.post('/verify-reset-token', authSensitiveLimiter, verifyResetToken);
router.post('/reset-password', passwordResetLimiter, resetPassword);
router.post('/refresh', validateRefreshToken, refreshToken);
router.post('/logout', authenticate, logout);
router.get('/me', authenticate, getProfile);
router.get('/profile', authenticate, getProfile);
router.patch('/profile', authenticate, updateProfile);
router.post('/change-password', authenticate, changePassword);

// Institutional Officer & Staff Invitation Endpoints
router.post('/verify-invite', authSensitiveLimiter, verifyInvite);
router.post('/invitations', authenticate, authorize(UserRole.ADMIN), validateCreateInvitation, createInvitation);
router.get('/invitations', authenticate, authorize(UserRole.ADMIN), listInvitations);
router.delete('/invitations/:id', authenticate, authorize(UserRole.ADMIN), revokeInvitation);

export const authRoutes = router;
