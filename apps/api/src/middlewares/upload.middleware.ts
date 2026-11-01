import multer, { type FileFilterCallback } from 'multer';
import type { Request } from 'express';
import { env } from '../config/env.js';
import { AppError } from '../utils/app-error.js';

const storage = multer.memoryStorage();
const allowedMimeTypes = env.UPLOAD_ALLOWED_TYPES.split(',').map((t) => t.trim().toLowerCase());

const fileFilter = (
  _req: Request,
  file: Express.Multer.File,
  cb: FileFilterCallback
): void => {
  if (allowedMimeTypes.includes(file.mimetype.toLowerCase())) {
    cb(null, true);
  } else {
    cb(
      AppError.badRequest(
        `File type '${file.mimetype}' is not supported. Allowed MIME types: ${allowedMimeTypes.join(', ')}`,
        'UNSUPPORTED_FILE_TYPE'
      )
    );
  }
};

const multerInstance = multer({
  storage,
  limits: {
    fileSize: env.UPLOAD_MAX_SIZE_MB * 1024 * 1024,
    files: 1,
  },
  fileFilter,
});

export const uploadSingleDocument = multerInstance.single('document');
