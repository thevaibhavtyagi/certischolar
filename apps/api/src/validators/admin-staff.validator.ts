import {
  adminCreateStaffSchema,
  queryStaffDirectorySchema,
  resetStaffCredentialsSchema,
  updateStaffRoleSchema,
  updateStaffStatusSchema,
} from '@certischolar/shared';
import { validate } from '../middlewares/validate.middleware.js';

export const validateQueryStaffDirectory = validate(queryStaffDirectorySchema, 'query');
export const validateAdminCreateStaff = validate(adminCreateStaffSchema, 'body');
export const validateUpdateStaffStatus = validate(updateStaffStatusSchema, 'body');
export const validateUpdateStaffRole = validate(updateStaffRoleSchema, 'body');
export const validateResetStaffCredentials = validate(resetStaffCredentialsSchema, 'body');
