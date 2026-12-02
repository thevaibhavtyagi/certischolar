import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import type {
  ApiResponse,
  DocumentAccessResponse,
  DocumentListResponse,
  DocumentResponse,
  UploadResponse,
} from '@certischolar/shared';
import { documentService } from '../services/document.service.js';
import { storageService } from '../services/storage.service.js';

import { DocumentModel } from '../models/document.model.js';
import { asyncHandler } from '../utils/async-handler.js';
import { AppError } from '../utils/app-error.js';
import { verifySignedUrl } from '../utils/crypto.js';
import { env } from '../config/env.js';

function getParam(param: string | string[] | undefined): string {
  if (Array.isArray(param)) return param[0] ?? '';
  return param ?? '';
}

export const uploadDocument = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }

  if (!req.file) {
    throw AppError.badRequest('File field "document" is required', 'MISSING_FILE');
  }

  const document = await documentService.uploadDocument(
    req.file,
    req.body,
    req.user,
    req.ip,
    req.headers['user-agent'],
    req.correlationId
  );

  const response: ApiResponse<UploadResponse> = {
    success: true,
    data: {
      document,
      message: 'Document uploaded successfully and queued for security scanning',
    },
  };

  res.status(StatusCodes.CREATED).json(response);
});

export const listDocuments = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }

  const result = await documentService.listDocuments(
    req.user,
    req.query as unknown as Parameters<typeof documentService.listDocuments>[1]
  );

  const response: ApiResponse<DocumentListResponse['documents']> = {
    success: true,
    data: result.documents,
    meta: result.pagination,
  };

  res.status(StatusCodes.OK).json(response);
});

export const getDocumentById = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }

  const id = getParam(req.params.id);
  if (!id) {
    throw AppError.badRequest('Document ID is required');
  }

  const document = await documentService.getDocument(id, req.user);

  const response: ApiResponse<DocumentResponse> = {
    success: true,
    data: document,
  };

  res.status(StatusCodes.OK).json(response);
});

export const getDocumentStatus = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }

  const id = getParam(req.params.id);
  if (!id) {
    throw AppError.badRequest('Document ID is required');
  }

  const statusInfo = await documentService.getDocumentStatus(id, req.user);

  const response: ApiResponse<typeof statusInfo> = {
    success: true,
    data: statusInfo,
  };

  res.status(StatusCodes.OK).json(response);
});

export const requestDocumentAccess = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }

  const id = getParam(req.params.id);
  if (!id) {
    throw AppError.badRequest('Document ID is required');
  }

  const accessType = (req.body?.accessType as 'view' | 'download') || 'view';

  const accessResponse = await documentService.requestAccess(
    id,
    req.user,
    accessType,
    req.ip,
    req.headers['user-agent'],
    req.correlationId
  );

  const response: ApiResponse<DocumentAccessResponse> = {
    success: true,
    data: accessResponse,
  };

  res.status(StatusCodes.OK).json(response);
});

export const deleteDocument = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }

  const id = getParam(req.params.id);
  if (!id) {
    throw AppError.badRequest('Document ID is required');
  }

  const result = await documentService.deleteDocument(
    id,
    req.user,
    req.ip,
    req.headers['user-agent'],
    req.correlationId
  );

  const response: ApiResponse<typeof result> = {
    success: true,
    data: result,
  };

  res.status(StatusCodes.OK).json(response);
});

export const getRawFile = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const key = getParam(req.params.key) || (typeof req.query.key === 'string' ? req.query.key : undefined);
  const token = (typeof req.query.token === 'string' ? req.query.token : undefined) ?? '';

  if (!key || !token) {
    throw AppError.badRequest('Missing storage key or access token');
  }

  const isValid = verifySignedUrl(key, token, env.JWT_ACCESS_SECRET);
  if (!isValid) {
    throw AppError.unauthorized('Invalid or expired file access token', 'TOKEN_INVALID');
  }

  const buffer = await storageService.getFile(key);

  // Look up document metadata for Content-Type and original filename
  const document = await DocumentModel.findOne({
    $or: [{ storageKey: key }, { quarantineKey: key }],
  });

  const mimeType = document?.mimeType || (key.endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream');
  const filename = document?.originalFilename || 'document.pdf';
  const isDownload = req.query.download === 'true' || req.query.accessType === 'download';

  // If preview rendering as image is requested for a PDF, render requested page via OCR service
  const shouldRenderImage = req.query.renderImage === 'true' || req.query.preview === 'true';
  const isPdf = mimeType === 'application/pdf' || key.toLowerCase().endsWith('.pdf');

  if (shouldRenderImage && isPdf) {
    try {
      const requestedPage =
        typeof req.query.page === 'string' && req.query.page.trim() !== ''
          ? req.query.page.trim()
          : '1';
      const blob = new Blob([buffer], { type: 'application/pdf' });
      const formData = new FormData();
      formData.append('file', blob, filename);
      formData.append('page_number', requestedPage);

      const ocrPreviewRes = await fetch(`${env.OCR_SERVICE_URL}/api/v1/ocr/render-preview`, {
        method: 'POST',
        body: formData,
      });

      if (ocrPreviewRes.ok) {
        const previewBuffer = Buffer.from(await ocrPreviewRes.arrayBuffer());
        const totalPages = ocrPreviewRes.headers.get('x-total-pages') || '1';
        const currentPage = ocrPreviewRes.headers.get('x-current-page') || requestedPage;

        res.setHeader('Content-Type', 'image/png');
        res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(filename)}-page-${currentPage}.png"`);
        res.setHeader('Content-Length', previewBuffer.length.toString());
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        res.setHeader('X-Total-Pages', totalPages);
        res.setHeader('X-Current-Page', currentPage);
        res.setHeader('Access-Control-Expose-Headers', 'X-Total-Pages, X-Current-Page');
        res.send(previewBuffer);
        return;
      }
    } catch {
      // OCR preview unavailable
    }

    res.status(StatusCodes.SERVICE_UNAVAILABLE).json({
      success: false,
      error: {
        code: 'PREVIEW_UNAVAILABLE',
        message: 'PDF raster preview rendering is temporarily unavailable.',
      },
    });
    return;
  }

  res.setHeader('Content-Type', mimeType);
  res.setHeader(
    'Content-Disposition',
    `${isDownload ? 'attachment' : 'inline'}; filename="${encodeURIComponent(filename)}"`
  );
  res.setHeader('Content-Length', buffer.length.toString());
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.removeHeader('X-Frame-Options');
  res.removeHeader('Content-Security-Policy');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(buffer);
});
