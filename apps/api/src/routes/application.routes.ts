import { Router } from 'express';
import { UserRole } from '@certischolar/shared';
import {
  listApplications,
  getApplicationById,
  submitApplication,
  preCheckEligibility,
  reEvaluateApplication,
  decideApplication,
} from '../controllers/application.controller.js';
import {
  validateSubmitApplication,
  validateApplicationDecision,
  validateQueryApplications,
} from '../validators/application.validator.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { authorize } from '../middlewares/authorize.middleware.js';

const router = Router();

// List applications (tenant-isolated for student, triage queue for officers/admin)
router.get('/', authenticate, validateQueryApplications, listApplications);

// Instant pre-check eligibility without submitting application
router.post('/precheck', authenticate, preCheckEligibility);

// Submit scholarship application (students only)
router.post(
  '/',
  authenticate,
  authorize(UserRole.STUDENT),
  validateSubmitApplication,
  submitApplication
);

// Get application details with criteria-level breakdown
router.get('/:id', authenticate, getApplicationById);

// Re-evaluate application against updated M5 human corrections or M7 authority verifications
router.post('/:id/re-evaluate', authenticate, reEvaluateApplication);

// Officer decision (Award / Reject / Under Review)
router.patch(
  '/:id/decision',
  authenticate,
  authorize(UserRole.SCHOLARSHIP_OFFICER, UserRole.ADMIN),
  validateApplicationDecision,
  decideApplication
);

export { router as applicationRoutes };
