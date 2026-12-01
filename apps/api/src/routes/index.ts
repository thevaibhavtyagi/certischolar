import { Router } from 'express';
import { authRoutes } from './auth.routes.js';
import { adminStaffRoutes } from './admin-staff.routes.js';
import { documentRoutes } from './document.routes.js';
import { reviewRoutes } from './review.routes.js';
import { academicRoutes } from './academic.routes.js';
import { verificationRoutes } from './verification.routes.js';
import { scholarshipRoutes } from './scholarship.routes.js';
import { applicationRoutes } from './application.routes.js';
import recommendationRoutes from './recommendation.routes.js';
import { timelineRoutes } from './timeline.routes.js';
import { auditRoutes } from './audit.routes.js';
import { reportingRoutes } from './reporting.routes.js';
import { notificationRoutes } from './notification.routes.js';

const apiRouter = Router();

apiRouter.use('/auth', authRoutes);
apiRouter.use('/admin/staff', adminStaffRoutes);
apiRouter.use('/documents', documentRoutes);
apiRouter.use('/reviews', reviewRoutes);
apiRouter.use('/academic', academicRoutes);
apiRouter.use('/verification', verificationRoutes);
apiRouter.use('/scholarships', scholarshipRoutes);
apiRouter.use('/applications', applicationRoutes);
apiRouter.use('/recommendations', recommendationRoutes);
apiRouter.use('/timeline', timelineRoutes);
apiRouter.use('/audit', auditRoutes);
apiRouter.use('/reports', reportingRoutes);
apiRouter.use('/notifications', notificationRoutes);

export { apiRouter };
