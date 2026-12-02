import { Router } from 'express';
import { UserRole } from '@certischolar/shared';
import {
  getOverviewMetrics,
  getApplicationFunnel,
  getDocumentProcessingMetrics,
  getVerificationMetrics,
  getOfficerWorkloadMetrics,
  getScholarshipCapacity,
  exportAwardeeRoster,
} from '../controllers/reporting.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { authorize } from '../middlewares/authorize.middleware.js';

const router = Router();

// Restrict all operational reports to Officers and Administrators
router.use(authenticate);
router.use(
  authorize(
    UserRole.ADMIN,
    UserRole.VERIFICATION_OFFICER,
    UserRole.SCHOLARSHIP_OFFICER
  )
);

// High-level executive KPI metrics
router.get('/overview', getOverviewMetrics);

// Pipeline funnels and application distributions
router.get('/funnel', getApplicationFunnel);

// Document intake and OCR/Classification health
router.get('/documents', getDocumentProcessingMetrics);

// Verification adapter breakdown and confidence
router.get('/verifications', getVerificationMetrics);

// Officer review throughput and turnaround
router.get('/officers', getOfficerWorkloadMetrics);

// Scholarship capacity, budgets, and quota utilization
router.get('/scholarships', getScholarshipCapacity);

// Official CSV awardee roster export
router.get('/export-roster', exportAwardeeRoster);

export { router as reportingRoutes };
