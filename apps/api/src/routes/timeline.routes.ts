import { Router } from 'express';
import { getTimeline, getApplicationTimeline } from '../controllers/timeline.controller.js';
import { validateQueryTimeline } from '../validators/timeline.validator.js';
import { authenticate } from '../middlewares/auth.middleware.js';

const router = Router();

// Student / Officer unified chronological timeline
router.get('/', authenticate, validateQueryTimeline, getTimeline);

// Specific scholarship application event history
router.get('/application/:applicationId', authenticate, getApplicationTimeline);

export { router as timelineRoutes };
