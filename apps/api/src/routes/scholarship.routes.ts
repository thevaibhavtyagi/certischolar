import { Router } from 'express';
import { UserRole } from '@certischolar/shared';
import {
  listScholarships,
  getScholarshipById,
  createScholarship,
  updateScholarship,
  toggleScholarshipActive,
  evaluateHypothetical,
} from '../controllers/scholarship.controller.js';
import {
  validateCreateScholarship,
  validateUpdateScholarship,
  validateQueryScholarships,
  validateHypotheticalEvaluation,
} from '../validators/scholarship.validator.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { authorize } from '../middlewares/authorize.middleware.js';

const router = Router();

// Public / Authenticated catalog of scholarships
router.get('/', authenticate, validateQueryScholarships, listScholarships);

// Single scholarship definition by ID or Code
router.get('/:id', authenticate, getScholarshipById);

// Hypothetical applicant sandbox simulation (accessible to all authenticated users for simulation)
router.post(
  '/:id/simulate',
  authenticate,
  validateHypotheticalEvaluation,
  evaluateHypothetical
);

// Scholarship Officer and Administrator rule and scholarship management
router.post(
  '/',
  authenticate,
  authorize(UserRole.SCHOLARSHIP_OFFICER, UserRole.ADMIN),
  validateCreateScholarship,
  createScholarship
);

router.put(
  '/:id',
  authenticate,
  authorize(UserRole.SCHOLARSHIP_OFFICER, UserRole.ADMIN),
  validateUpdateScholarship,
  updateScholarship
);

router.patch(
  '/:id/toggle-active',
  authenticate,
  authorize(UserRole.SCHOLARSHIP_OFFICER, UserRole.ADMIN),
  toggleScholarshipActive
);

export { router as scholarshipRoutes };
