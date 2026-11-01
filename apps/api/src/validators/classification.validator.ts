import { classificationOverrideSchema } from '@certischolar/shared';
import { validate } from '../middlewares/validate.middleware.js';

export const validateClassificationOverride = validate(classificationOverrideSchema, 'body');
