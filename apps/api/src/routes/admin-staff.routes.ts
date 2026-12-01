import { Router } from 'express';
import { UserRole } from '@certischolar/shared';
import {
  listStaffDirectory,
  provisionStaffAccount,
  resetStaffCredentials,
  updateStaffRole,
  updateStaffStatus,
} from '../controllers/admin-staff.controller.js';
import {
  validateAdminCreateStaff,
  validateQueryStaffDirectory,
  validateResetStaffCredentials,
  validateUpdateStaffRole,
  validateUpdateStaffStatus,
} from '../validators/admin-staff.validator.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { authorize } from '../middlewares/authorize.middleware.js';

const router = Router();

router.use(authenticate, authorize(UserRole.ADMIN));

router.get('/', validateQueryStaffDirectory, listStaffDirectory);
router.post('/', validateAdminCreateStaff, provisionStaffAccount);
router.patch('/:id/status', validateUpdateStaffStatus, updateStaffStatus);
router.patch('/:id/role', validateUpdateStaffRole, updateStaffRole);
router.post('/:id/reset-credentials', validateResetStaffCredentials, resetStaffCredentials);

export const adminStaffRoutes = router;
