import { Router } from 'express';
import { UserRole } from '@certischolar/shared';
import {
  triggerVerification,
  getVerificationStatus,
  getVerificationHistory,
  applyManualFallback,
  listAdapters,
} from '../controllers/verification.controller.js';
import {
  validateTriggerVerification,
  validateManualFallback,
} from '../validators/verification.validator.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { authorize } from '../middlewares/authorize.middleware.js';

const router = Router();

// Retrieve list of registered verification adapters and status
router.get(
  '/adapters',
  authenticate,
  authorize(
    UserRole.VERIFICATION_OFFICER,
    UserRole.SCHOLARSHIP_OFFICER,
    UserRole.ADMIN
  ),
  listAdapters
);

// Trigger external authority verification for a document
router.post(
  '/documents/:documentId/verify',
  authenticate,
  authorize(
    UserRole.VERIFICATION_OFFICER,
    UserRole.SCHOLARSHIP_OFFICER,
    UserRole.ADMIN
  ),
  validateTriggerVerification,
  triggerVerification
);

// Retrieve verification status and result for a document
// (Students can view status for their own documents; officers/admins for any)
router.get(
  '/documents/:documentId/status',
  authenticate,
  getVerificationStatus
);

// Retrieve audit history of verification attempts for a document
router.get(
  '/documents/:documentId/history',
  authenticate,
  authorize(
    UserRole.VERIFICATION_OFFICER,
    UserRole.SCHOLARSHIP_OFFICER,
    UserRole.ADMIN
  ),
  getVerificationHistory
);

// Apply officer manual fallback when external authority service is offline
router.post(
  '/documents/:documentId/manual-fallback',
  authenticate,
  authorize(
    UserRole.VERIFICATION_OFFICER,
    UserRole.ADMIN
  ),
  validateManualFallback,
  applyManualFallback
);

export const verificationRoutes = router;
