import { Router } from 'express';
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
} from '../validators/auth.validator.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { authorize } from '../middlewares/authorize.middleware.js';

const router = Router();

router.post('/register', validateRegister, register);
router.post('/login', validateLogin, login);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);
router.post('/refresh', validateRefreshToken, refreshToken);
router.post('/logout', authenticate, logout);
router.get('/me', authenticate, getProfile);
router.get('/profile', authenticate, getProfile);
router.patch('/profile', authenticate, updateProfile);
router.post('/change-password', authenticate, changePassword);

// Institutional Officer & Staff Invitation Endpoints
router.post('/verify-invite', verifyInvite);
router.post('/invitations', authenticate, authorize(UserRole.ADMIN), createInvitation);
router.get('/invitations', authenticate, authorize(UserRole.ADMIN), listInvitations);
router.delete('/invitations/:id', authenticate, authorize(UserRole.ADMIN), revokeInvitation);

export const authRoutes = router;
