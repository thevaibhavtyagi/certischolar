import { Router } from 'express';
import { UserRole } from '@certischolar/shared';
import {
  getAcademicCalculation,
  recalculateAcademic,
  getStudentAcademicSummary,
} from '../controllers/academic.controller.js';
import {
  validateRecalculateAcademic,
  validateAcademicQuery,
} from '../validators/academic.validator.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { authorize } from '../middlewares/authorize.middleware.js';

const router = Router();

// Retrieve calculation and consistency findings for a document
router.get(
  '/calculations/:documentId',
  authenticate,
  validateAcademicQuery,
  getAcademicCalculation
);

// Manually trigger re-evaluation (Verification Officers, Scholarship Officers, Admins)
router.post(
  '/calculations/:documentId/recalculate',
  authenticate,
  authorize(
    UserRole.VERIFICATION_OFFICER,
    UserRole.SCHOLARSHIP_OFFICER,
    UserRole.ADMIN
  ),
  validateRecalculateAcademic,
  recalculateAcademic
);

// Retrieve multi-document academic progression and cross-document summary for a student
router.get(
  '/student/:studentId/summary',
  authenticate,
  getStudentAcademicSummary
);

export const academicRoutes = router;
