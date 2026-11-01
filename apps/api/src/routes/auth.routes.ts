import { Router } from 'express';
import {
  register,
  login,
  refreshToken,
  logout,
  getProfile,
  forgotPassword,
  resetPassword,
} from '../controllers/auth.controller.js';
import {
  validateRegister,
  validateLogin,
  validateRefreshToken,
} from '../validators/auth.validator.js';
import { authenticate } from '../middlewares/auth.middleware.js';

const router = Router();

router.post('/register', validateRegister, register);
router.post('/login', validateLogin, login);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);
router.post('/refresh', validateRefreshToken, refreshToken);
router.post('/logout', authenticate, logout);
router.get('/me', authenticate, getProfile);

export const authRoutes = router;
