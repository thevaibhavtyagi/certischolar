import { z } from 'zod';
import { documentUploadSchema, documentQuerySchema } from '@certischolar/shared';
import { validate } from '../middlewares/validate.middleware.js';

export const documentAccessRequestSchema = z.object({
  accessType: z.enum(['view', 'download']).default('view'),
});

export type DocumentAccessRequestInput = z.infer<typeof documentAccessRequestSchema>;

export const validateDocumentUpload = validate(documentUploadSchema, 'body');
export const validateDocumentQuery = validate(documentQuerySchema, 'query');
export const validateDocumentAccessRequest = validate(documentAccessRequestSchema, 'body');
