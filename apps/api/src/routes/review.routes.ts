import { Router } from 'express';
import { UserRole } from '@certischolar/shared';
import {
  getReviewQueue,
  getReviewQueueStats,
  getReviewDossier,
  correctField,
  submitReviewDecision,
  resubmitDocument,
} from '../controllers/review.controller.js';
import {
  validateFieldCorrection,
  validateReviewDecision,
  validateReviewQueueQuery,
} from '../validators/review.validator.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { authorize } from '../middlewares/authorize.middleware.js';
import { uploadSingleDocument } from '../middlewares/upload.middleware.js';

const router = Router();

// Verification Officer & Admin review queue endpoints
router.get(
  '/queue',
  authenticate,
  authorize(UserRole.VERIFICATION_OFFICER, UserRole.ADMIN),
  validateReviewQueueQuery,
  getReviewQueue
);

router.get(
  '/queue/stats',
  authenticate,
  authorize(UserRole.VERIFICATION_OFFICER, UserRole.ADMIN),
  getReviewQueueStats
);

router.get(
  '/stats',
  authenticate,
  authorize(UserRole.VERIFICATION_OFFICER, UserRole.ADMIN),
  getReviewQueueStats
);

router.get(
  '/:documentId',
  authenticate,
  authorize(UserRole.VERIFICATION_OFFICER, UserRole.ADMIN),
  getReviewDossier
);

router.post(
  '/:documentId/correct-field',
  authenticate,
  authorize(UserRole.VERIFICATION_OFFICER, UserRole.ADMIN),
  validateFieldCorrection,
  correctField
);

router.post(
  '/:documentId/decision',
  authenticate,
  authorize(UserRole.VERIFICATION_OFFICER, UserRole.ADMIN),
  validateReviewDecision,
  submitReviewDecision
);

// Student resubmission endpoint (document owner only)
router.post(
  '/:documentId/resubmit',
  authenticate,
  uploadSingleDocument,
  resubmitDocument
);

export const reviewRoutes = router;
