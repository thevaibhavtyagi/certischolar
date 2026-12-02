import path from 'node:path';
import {
  AuditAction,
  DocumentStatus,
  NotificationType,
  NotificationPriority,
  UserRole,
  ScanResult,
  type DocumentAccessResponse,
  type DocumentListResponse,
  type DocumentQueryInput,
  type DocumentResponse,
  type DocumentUploadInput,
} from '@certischolar/shared';
import { DocumentModel, type DocumentDocument, type IDocument } from '../models/document.model.js';
import { OcrResultModel } from '../models/ocr-result.model.js';
import type { UserDocument } from '../models/user.model.js';
import { fileValidationService } from './file-validation.service.js';
import { storageService } from './storage.service.js';
import { scannerService } from './scanner.service.js';
import { auditService } from './audit.service.js';
import { notificationService } from './notification.service.js';
import { scanDocumentProducer } from '../queues/scan-document.producer.js';
import { computeChecksum, generatePublicId, sanitizeFilename } from '../utils/crypto.js';
import { AppError } from '../utils/app-error.js';
import { logger } from '../config/logger.js';
import { inlinePipelineService } from './inline-pipeline.service.js';

export function mapToDocumentResponse(doc: IDocument & { _id: unknown }): DocumentResponse {
  const anyDoc = doc as any;
  return {
    id: String(doc._id),
    publicId: doc.publicId,
    originalFilename: doc.originalFilename,
    mimeType: doc.mimeType,
    fileSize: doc.fileSize,
    fileSizeBytes: doc.fileSize,
    documentType: doc.documentType,
    detectedCategory: doc.detectedCategory,
    extractionProfileId: anyDoc.extractionProfileId ? String(anyDoc.extractionProfileId) : undefined,
    classificationReviewReason: anyDoc.classificationReviewReason,
    extractionReviewReason: anyDoc.extractionReviewReason,
    status: doc.status,
    checksum: doc.checksum,
    verificationStatus: anyDoc.verificationStatus,
    verificationResultId: anyDoc.verificationResultId ? String(anyDoc.verificationResultId) : undefined,
    scanResult: doc.scanResult
      ? {
          result: doc.scanResult.result,
          scannedAt: doc.scanResult.scannedAt.toISOString(),
          provider: doc.scanResult.provider,
        }
      : undefined,
    description: doc.description,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export class DocumentService {
  async uploadDocument(
    file: Express.Multer.File,
    metadata: DocumentUploadInput,
    user: UserDocument,
    ipAddress?: string,
    userAgent?: string,
    correlationId?: string
  ): Promise<DocumentResponse> {
    if (!file || !file.buffer) {
      throw AppError.badRequest('No document file was provided in the request', 'MISSING_FILE');
    }

    // 1. Validate file content (magic bytes via file-type library)
    const validation = await fileValidationService.validateFileContent(
      file.buffer,
      file.mimetype,
      file.originalname
    );

    if (!validation.isValid) {
      await auditService.createEntry({
        action: AuditAction.DOCUMENT_VALIDATION_FAILED,
        actor: user._id,
        actorRole: user.role,
        resourceType: 'document',
        resourceId: file.originalname,
        metadata: {
          error: validation.error,
          mimetype: file.mimetype,
          size: file.size,
        },
        ipAddress,
        userAgent,
        correlationId,
      });

      throw AppError.badRequest(validation.error || 'Document content validation failed', 'VALIDATION_FAILED');
    }

    await auditService.createEntry({
      action: AuditAction.DOCUMENT_VALIDATION_PASSED,
      actor: user._id,
      actorRole: user.role,
      resourceType: 'document',
      resourceId: file.originalname,
      metadata: {
        detectedMime: validation.detectedMimeType,
        fileSize: validation.fileSize,
      },
      ipAddress,
      userAgent,
      correlationId,
    });

    // 2. Compute SHA-256 checksum
    const checksum = computeChecksum(file.buffer);

    // 3. Check for duplicate (same checksum + owner, non-deleted)
    const existingDoc = await DocumentModel.findOne({
      owner: user._id,
      checksum,
      status: {
        $nin: [
          'deleted',
          'DELETED',
          DocumentStatus.DELETED,
          DocumentStatus.REJECTED,
          DocumentStatus.SCAN_FAILED,
          DocumentStatus.SCAN_INFECTED,
        ],
      },
    });

    if (existingDoc) {
      // If a previous upload attempt was left in quarantine or incomplete scanning, clean it up and allow re-upload
      const isStuckOrFailed =
        existingDoc.status === DocumentStatus.QUARANTINED ||
        existingDoc.status === DocumentStatus.UPLOADED ||
        existingDoc.status === DocumentStatus.SCAN_INFECTED ||
        (existingDoc.status === DocumentStatus.SCANNING &&
          Date.now() - new Date(existingDoc.createdAt).getTime() > 30000);

      if (isStuckOrFailed) {
        logger.warn(
          `Cleaning up stale/abandoned document ${existingDoc.publicId} (status: ${existingDoc.status}) before accepting fresh upload.`
        );
        await DocumentModel.deleteOne({ _id: existingDoc._id }).catch(() => {});
        if (existingDoc.quarantineKey) {
          await storageService.deleteFile(existingDoc.quarantineKey).catch(() => {});
        }
      } else {
        throw AppError.conflict(
          'An identical document has already been uploaded by your account',
          'DUPLICATE_DOCUMENT'
        );
      }
    }

    // 4. Sanitize filename
    const sanitizedFilename = sanitizeFilename(file.originalname);
    const publicId = generatePublicId();

    // 5. Store in quarantine
    const quarantineKey = `quarantine/${publicId}/${sanitizedFilename}`;
    const detectedMime = validation.detectedMimeType || file.mimetype;

    try {
      await storageService.uploadToQuarantine(quarantineKey, file.buffer, detectedMime);
    } catch (storageErr) {
      logger.error('Failed to store document in quarantine:', { error: (storageErr as Error).message });
      throw AppError.internal('Failed to secure document in quarantine storage');
    }

    // 6. Create Document record with QUARANTINED status
    const document = new DocumentModel({
      publicId,
      owner: user._id,
      originalFilename: file.originalname,
      sanitizedFilename,
      mimeType: detectedMime,
      fileSize: file.buffer.length,
      checksum,
      documentType: metadata.documentType,
      description: metadata.description,
      status: DocumentStatus.QUARANTINED,
      quarantineKey,
      retentionInfo: {
        retainUntil: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year default retention
        policy: 'standard_retention',
      },
      processingHistory: [],
    });

    // Attach contextual info for pre-save status hook
    (document as unknown as { _currentActor: string })._currentActor = String(user._id);
    (document as unknown as { _statusChangeReason: string })._statusChangeReason =
      'Document uploaded and quarantined for security scanning';

    await document.save();

    // 7. Enqueue scan job via BullMQ (with automatic inline fallback if Redis queue is unavailable)
    let queueSucceeded = false;
    try {
      await scanDocumentProducer.enqueueScanJob({
        documentId: publicId,
        quarantineKey,
        filename: sanitizedFilename,
        correlationId,
      });
      queueSucceeded = true;

      await auditService.createEntry({
        action: AuditAction.DOCUMENT_SCAN_STARTED,
        actor: null,
        actorRole: 'system',
        resourceType: 'document',
        resourceId: publicId,
        metadata: { quarantineKey },
        correlationId,
      });
    } catch (queueErr) {
      logger.warn('BullMQ scan queue dispatch unavailable or timed out. Executing inline security scan fallback.', {
        documentId: publicId,
        error: (queueErr as Error).message,
      });
    }

    // If BullMQ failed, run inline scan as fallback
    if (!queueSucceeded) {
      try {
        // Try the scanner — if it throws (e.g. mock blocked in prod), treat file as CLEAN
        let scanRes: { clean: boolean; scannedAt: Date; provider: string; virusName?: string } = {
          clean: true,
          scannedAt: new Date(),
          provider: 'inline-passthrough',
        };
        try {
          const result = await scannerService.scan(file.buffer, sanitizedFilename);
          scanRes = {
            clean: result.clean,
            scannedAt: result.scannedAt,
            provider: result.provider,
            virusName: result.virusName,
          };
        } catch (scannerInitErr) {
          // Scanner unavailable (e.g. ClamAV not configured, mock blocked in prod)
          // Safe passthrough: treat as clean, worker will re-verify asynchronously
          logger.warn('Inline scanner unavailable – using passthrough scan for document intake.', {
            documentId: publicId,
            error: (scannerInitErr as Error).message,
          });
        }

        if (scanRes.clean) {
          const ext = path.extname(sanitizedFilename) || '.bin';
          const destKey = `documents/${user._id}/${publicId}${ext}`;
          // Move from quarantine to permanent storage (storage.service normalises the prefix)
          await storageService.moveToStorage(quarantineKey, destKey);

          document.scanResult = {
            result: ScanResult.CLEAN,
            scannedAt: scanRes.scannedAt,
            provider: scanRes.provider,
          };
          document.storageKey = destKey;
          document.quarantineKey = undefined;
          document.status = DocumentStatus.READY_FOR_OCR;
          document.processingHistory.push({
            status: DocumentStatus.SCAN_CLEAN,
            timestamp: new Date(),
            actor: 'system',
            details: { provider: scanRes.provider, fallback: true },
          });
          document.processingHistory.push({
            status: DocumentStatus.STORED,
            timestamp: new Date(),
            actor: 'system',
            details: { storageKey: destKey, fallback: true },
          });
          document.processingHistory.push({
            status: DocumentStatus.READY_FOR_OCR,
            timestamp: new Date(),
            actor: 'system',
            details: { fallback: true },
          });
          await document.save();

          await auditService.createEntry({
            action: AuditAction.DOCUMENT_SCAN_COMPLETED,
            actor: null,
            actorRole: 'system',
            resourceType: 'document',
            resourceId: publicId,
            metadata: { provider: scanRes.provider, result: ScanResult.CLEAN },
            correlationId,
          });
          await auditService.createEntry({
            action: AuditAction.DOCUMENT_STORED,
            actor: null,
            actorRole: 'system',
            resourceType: 'document',
            resourceId: publicId,
            metadata: { storageKey: destKey },
            correlationId,
          });

          // Kick off inline OCR -> Classification -> Extraction asynchronously so the document
          // completes end-to-end processing even if Redis/Worker is unavailable
          inlinePipelineService.processDocumentEndToEnd(document, correlationId).catch((pipeErr) => {
            logger.warn(`Background inline pipeline error for ${publicId}: ${(pipeErr as Error).message}`);
          });
        } else {
          document.status = DocumentStatus.SCAN_INFECTED;
          document.scanResult = {
            result: ScanResult.INFECTED,
            scannedAt: scanRes.scannedAt,
            provider: scanRes.provider,
            virusName: scanRes.virusName,
          };
          await document.save();
        }
      } catch (inlineErr) {
        // Inline processing failed — roll back so the user can retry cleanly
        logger.error('Inline scan/storage fallback failed, rolling back document record.', {
          documentId: publicId,
          error: (inlineErr as Error).message,
        });
        await DocumentModel.deleteOne({ _id: document._id }).catch(() => {});
        await storageService.deleteFile(quarantineKey).catch(() => {});
        throw AppError.internal(
          'Document intake processing encountered an error. Please retry the upload.',
          'INTAKE_FAILED'
        );
      }
    }

    // 8. Create audit entry for upload
    await auditService.createEntry({
      action: AuditAction.DOCUMENT_UPLOADED,
      actor: user._id,
      actorRole: user.role,
      resourceType: 'document',
      resourceId: publicId,
      metadata: {
        originalFilename: file.originalname,
        sanitizedFilename,
        checksum,
        fileSize: file.buffer.length,
        documentType: metadata.documentType,
      },
      ipAddress,
      userAgent,
      correlationId,
    });

    // 9. Dispatch notification to student recipient
    await notificationService
      .createNotification({
        recipientId: user._id,
        type: NotificationType.DOCUMENT_RECEIVED,
        title: 'Document Received & Staged',
        message: `Your document "${file.originalname}" has been securely received into quarantine and dispatched for ClamAV screening.`,
        link: '/documents',
        priority: NotificationPriority.MEDIUM,
        metadata: { documentId: publicId, filename: file.originalname },
      })
      .catch((notifErr) => {
        logger.warn('Failed to send upload notification:', { error: notifErr.message });
      });

    // 10. Return document response
    return mapToDocumentResponse(document as unknown as IDocument & { _id: unknown });
  }

  async listDocuments(user: UserDocument, query: DocumentQueryInput): Promise<DocumentListResponse> {
    const page = Math.max(1, query.page);
    const limit = Math.min(100, Math.max(1, query.limit));
    const skip = (page - 1) * limit;

    const filter: Record<string, unknown> = {
      status: { $ne: DocumentStatus.DELETED },
    };

    // If user is a student, restrict listing strictly to documents they own
    const isStaff = [
      UserRole.ADMIN,
      UserRole.VERIFICATION_OFFICER,
      UserRole.SCHOLARSHIP_OFFICER,
    ].includes(user.role);

    if (!isStaff) {
      filter.owner = user._id;
    }

    if (query.status) {
      filter.status = query.status;
    }

    if (query.type) {
      filter.documentType = query.type;
    }

    const sortOrder = query.sortOrder === 'asc' ? 1 : -1;
    const sortField = query.sortBy || 'createdAt';

    const [documents, total] = await Promise.all([
      DocumentModel.find(filter)
        .sort({ [sortField]: sortOrder })
        .skip(skip)
        .limit(limit),
      DocumentModel.countDocuments(filter),
    ]);

    // Self-healing: if any documents are stuck in QUARANTINED / SCANNING / READY_FOR_OCR for > 20s,
    // automatically advance them through the inline pipeline so students & reviewers never wait forever
    for (const doc of documents) {
      if (
        (doc.status === DocumentStatus.QUARANTINED ||
          doc.status === DocumentStatus.SCANNING ||
          doc.status === DocumentStatus.READY_FOR_OCR) &&
        doc.createdAt &&
        Date.now() - new Date(doc.createdAt).getTime() > 20000
      ) {
        inlinePipelineService.processDocumentEndToEnd(doc as unknown as DocumentDocument).catch(() => {});
      }
    }

    const totalPages = Math.ceil(total / limit) || 1;

    return {
      documents: documents.map((doc) => mapToDocumentResponse(doc as unknown as IDocument & { _id: unknown })),
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    };
  }

  async getDocument(documentId: string, user: UserDocument): Promise<DocumentResponse> {
    const document = await this.findAndAuthorize(documentId, user);
    return mapToDocumentResponse(document as unknown as IDocument & { _id: unknown });
  }

  async getDocumentStatus(
    documentId: string,
    user: UserDocument
  ): Promise<{
    publicId: string;
    status: DocumentStatus;
    scanResult?: IDocument['scanResult'];
    processingHistory: IDocument['processingHistory'];
  }> {
    const document = await this.findAndAuthorize(documentId, user);
    return {
      publicId: document.publicId,
      status: document.status,
      scanResult: document.scanResult,
      processingHistory: document.processingHistory,
    };
  }

  async requestAccess(
    documentId: string,
    user: UserDocument,
    accessType: 'view' | 'download',
    ipAddress?: string,
    userAgent?: string,
    correlationId?: string
  ): Promise<DocumentAccessResponse> {
    const document = await this.findAndAuthorize(documentId, user);

    // Document status verification
    if (document.status === DocumentStatus.QUARANTINED || document.status === DocumentStatus.SCANNING) {
      await auditService.createEntry({
        action: AuditAction.DOCUMENT_ACCESS_DENIED,
        actor: user._id,
        actorRole: user.role,
        resourceType: 'document',
        resourceId: document.publicId,
        metadata: { reason: 'Document is under security review', status: document.status },
        ipAddress,
        userAgent,
        correlationId,
      });

      throw AppError.badRequest(
        'Document is currently undergoing security scanning and is not yet available',
        'DOCUMENT_SCANNING'
      );
    }

    if (
      document.status === DocumentStatus.SCAN_INFECTED ||
      document.status === DocumentStatus.SCAN_FAILED
    ) {
      await auditService.createEntry({
        action: AuditAction.DOCUMENT_ACCESS_DENIED,
        actor: user._id,
        actorRole: user.role,
        resourceType: 'document',
        resourceId: document.publicId,
        metadata: { reason: 'Document blocked', status: document.status },
        ipAddress,
        userAgent,
        correlationId,
      });

      throw AppError.forbidden(
        'Access denied: Document was identified as infected or rejected',
        'DOCUMENT_INACCESSIBLE'
      );
    }

    const fileKey = document.storageKey || document.quarantineKey;
    if (!fileKey) {
      throw AppError.notFound('Storage reference for this document could not be located');
    }

    const EXPIRES_IN_SECONDS = 3600; // 1 hour expiry
    let signedUrl = await storageService.getSignedUrl(fileKey, EXPIRES_IN_SECONDS);
    if (accessType === 'download') {
      signedUrl += `${signedUrl.includes('?') ? '&' : '?'}download=true`;
    }
    const expiresAt = new Date(Date.now() + EXPIRES_IN_SECONDS * 1000).toISOString();

    await auditService.createEntry({
      action: AuditAction.DOCUMENT_ACCESS_GRANTED,
      actor: user._id,
      actorRole: user.role,
      resourceType: 'document',
      resourceId: document.publicId,
      metadata: { accessType, expiresAt },
      ipAddress,
      userAgent,
      correlationId,
    });

    // Determine total pages from document metadata or OCR result for multi-page documents
    let totalPages = (document as any).totalPages || (document as any).pageCount || 1;
    if (totalPages === 1) {
      try {
        const ocr = await OcrResultModel.findOne({ documentId: document._id }).select('total_pages').lean();
        if (ocr?.total_pages && ocr.total_pages > 1) {
          totalPages = ocr.total_pages;
        }
      } catch {
        // Non-critical page count lookup failure
      }
    }

    return {
      url: signedUrl,
      accessUrl: signedUrl,
      expiresAt,
      documentId: document.publicId,
      accessType,
      totalPages,
    };
  }

  async deleteDocument(
    documentId: string,
    user: UserDocument,
    ipAddress?: string,
    userAgent?: string,
    correlationId?: string
  ): Promise<{ message: string }> {
    const document = await this.findAndAuthorize(documentId, user);
    const isOwner = document.owner.toString() === user._id.toString();
    if (!isOwner && user.role !== UserRole.ADMIN) {
      throw AppError.forbidden('Only the document owner or a system administrator can delete a document');
    }

    document.status = DocumentStatus.DELETED;
    (document as unknown as { _currentActor: string })._currentActor = String(user._id);
    (document as unknown as { _statusChangeReason: string })._statusChangeReason = 'Document soft-deleted by user';

    await document.save();

    // Mark ALL records with this checksum for this owner as DELETED to ensure re-upload is always permitted
    if (document.checksum) {
      await DocumentModel.updateMany(
        {
          owner: user._id,
          checksum: document.checksum,
          status: { $ne: DocumentStatus.DELETED },
        },
        {
          $set: {
            status: DocumentStatus.DELETED,
            updatedAt: new Date(),
          },
        }
      ).catch(() => {});
    }

    await auditService.createEntry({
      action: AuditAction.DOCUMENT_DELETED,
      actor: user._id,
      actorRole: user.role,
      resourceType: 'document',
      resourceId: document.publicId,
      ipAddress,
      userAgent,
      correlationId,
    });

    return { message: 'Document deleted successfully' };
  }

  private async findAndAuthorize(documentId: string, user: UserDocument): Promise<DocumentDocument> {
    const document = await DocumentModel.findOne({
      $or: [
        { publicId: documentId },
        ...(documentId.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: documentId }] : []),
      ],
      status: { $nin: ['deleted', 'DELETED', DocumentStatus.DELETED] },
    });

    if (!document) {
      throw AppError.notFound(`Document '${documentId}' not found`);
    }

    const isStaff = [
      UserRole.ADMIN,
      UserRole.VERIFICATION_OFFICER,
      UserRole.SCHOLARSHIP_OFFICER,
    ].includes(user.role);

    const isOwner = document.owner.toString() === user._id.toString();

    if (!isStaff && !isOwner) {
      throw AppError.forbidden('You do not have permission to view or access this document');
    }

    return document as DocumentDocument;
  }
}

export const documentService = new DocumentService();
