import { Router } from 'express';
import { UserRole } from '@certischolar/shared';
import {
  queryAudit,
  exportAudit,
  getResourceAudit,
} from '../controllers/audit.controller.js';
import {
  validateQueryAudit,
  validateExportAudit,
} from '../validators/audit.validator.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { authorize } from '../middlewares/authorize.middleware.js';

const router = Router();

// Restrict all audit routes to Officers and Administrators
router.use(authenticate);
router.use(authorize(UserRole.ADMIN, UserRole.VERIFICATION_OFFICER));

// Paginated query with multidimensional filters
router.get('/', validateQueryAudit, queryAudit);

// Export compliance audit log as CSV or JSON
router.get('/export', validateExportAudit, exportAudit);

// Resource-specific audit trail
router.get('/resource/:resourceType/:resourceId', getResourceAudit);

export { router as auditRoutes };
