import type { Request, Response, NextFunction, RequestHandler } from 'express';
import { UserRole } from '@certischolar/shared';
import { AppError } from '../utils/app-error.js';
import { DocumentModel, type DocumentDocument } from '../models/document.model.js';

export function authorize(...roles: UserRole[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(AppError.unauthorized('Authentication required'));
    }

    if (!roles.includes(req.user.role)) {
      return next(
        AppError.forbidden(`Access forbidden: required role one of [${roles.join(', ')}]`)
      );
    }

    next();
  };
}

export function authorizeDocumentAccess(): RequestHandler {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw AppError.unauthorized('Authentication required');
      }

      const rawId = req.params.id ?? req.params.documentId;
      const documentId = Array.isArray(rawId) ? (rawId[0] ?? '') : (rawId ?? '');
      if (!documentId) {
        throw AppError.badRequest('Document ID is required');
      }

      // Query by publicId or ObjectId
      const isObjectId = /^[0-9a-fA-F]{24}$/.test(documentId);
      const document = await DocumentModel.findOne({
        $or: [{ publicId: documentId }, ...(isObjectId ? [{ _id: documentId }] : [])],
      });

      if (!document) {
        throw AppError.notFound('Document not found');
      }

      const isStaff = [
        UserRole.ADMIN,
        UserRole.VERIFICATION_OFFICER,
        UserRole.SCHOLARSHIP_OFFICER,
      ].includes(req.user.role);

      const isOwner = document.owner.toString() === String(req.user._id);

      if (!isStaff && !isOwner) {
        throw AppError.forbidden('You do not have permission to access this document');
      }

      // Attach document to request for downstream handlers
      (req as unknown as { document: DocumentDocument }).document = document as DocumentDocument;
      next();
    } catch (error) {
      next(error);
    }
  };
}
