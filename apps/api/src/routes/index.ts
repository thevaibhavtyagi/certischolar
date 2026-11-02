import { Router } from 'express';
import { authRoutes } from './auth.routes.js';
import { documentRoutes } from './document.routes.js';
import { reviewRoutes } from './review.routes.js';
import { academicRoutes } from './academic.routes.js';

const apiRouter = Router();

apiRouter.use('/auth', authRoutes);
apiRouter.use('/documents', documentRoutes);
apiRouter.use('/reviews', reviewRoutes);
apiRouter.use('/academic', academicRoutes);

export { apiRouter };
