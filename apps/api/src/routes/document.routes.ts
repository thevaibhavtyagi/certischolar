import { Router } from 'express';
import { UserRole } from '@certischolar/shared';
import {
  uploadDocument,
  listDocuments,
  getDocumentById,
  getDocumentStatus,
  requestDocumentAccess,
  deleteDocument,
  getRawFile,
} from '../controllers/document.controller.js';
import {
  getOcrResult,
  retryOcr,
} from '../controllers/ocr.controller.js';
import {
  getClassification,
  overrideClassification,
} from '../controllers/classification.controller.js';
import {
  getExtractedFields,
} from '../controllers/extraction.controller.js';
import {
  validateDocumentUpload,
  validateDocumentQuery,
  validateDocumentAccessRequest,
} from '../validators/document.validator.js';
import { validateClassificationOverride } from '../validators/classification.validator.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { authorize } from '../middlewares/authorize.middleware.js';
import { uploadSingleDocument } from '../middlewares/upload.middleware.js';

const router = Router();

router.post('/upload', authenticate, uploadSingleDocument, validateDocumentUpload, uploadDocument);
router.get('/', authenticate, validateDocumentQuery, listDocuments);
router.get('/file', getRawFile);
router.get('/raw/:key(*)', getRawFile);
router.get('/:id', authenticate, getDocumentById);
router.get('/:id/status', authenticate, getDocumentStatus);
router.get('/:id/ocr', authenticate, getOcrResult);
router.post('/:id/ocr/retry', authenticate, retryOcr);
router.get('/:id/classification', authenticate, getClassification);
router.post(
  '/:id/classification/override',
  authenticate,
  authorize(UserRole.VERIFICATION_OFFICER, UserRole.ADMIN),
  validateClassificationOverride,
  overrideClassification
);
router.get('/:id/fields', authenticate, getExtractedFields);
router.post('/:id/access', authenticate, validateDocumentAccessRequest, requestDocumentAccess);
router.delete('/:id', authenticate, deleteDocument);

export { router as documentRoutes };
