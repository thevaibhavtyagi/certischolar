import { Router } from 'express';
import { UserRole } from '@certischolar/shared';
import {
  getRecommendations,
  refreshRecommendations,
  compareRecommendations,
  getSingleExplainability,
  getStudentRecommendationsForOfficer,
} from '../controllers/recommendation.controller.js';
import {
  validateQueryRecommendations,
  validateCompareScholarships,
} from '../validators/recommendation.validator.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { authorize } from '../middlewares/authorize.middleware.js';

const router = Router();

// Student recommendations (tenant-isolated for logged in student)
router.get('/', authenticate, validateQueryRecommendations, getRecommendations);

// Refresh recommendations on-demand
router.post('/refresh', authenticate, refreshRecommendations);

// Side-by-side comparative matrix (e.g. ?ids=id1,id2)
router.get('/compare', authenticate, validateCompareScholarships, compareRecommendations);

// Explainability breakdown for a single scholarship
router.get('/:scholarshipId/explain', authenticate, getSingleExplainability);

// Officer & Admin view: inspect a student's recommendation profile
router.get(
  '/student/:studentId',
  authenticate,
  authorize(UserRole.SCHOLARSHIP_OFFICER, UserRole.VERIFICATION_OFFICER, UserRole.ADMIN),
  validateQueryRecommendations,
  getStudentRecommendationsForOfficer
);

export default router;
