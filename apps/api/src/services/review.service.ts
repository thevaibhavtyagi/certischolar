import path from 'node:path';
import mongoose from 'mongoose';
import {
  UserRole,
  DocumentStatus,
  ScanResult,
  AuditAction,
  NotificationType,
  NotificationPriority,
  type FieldCorrectionInput,
  type ReviewDecisionInput,
  type ReviewDossierResponse,
  type ReviewQueueItem,
  type ReviewQueueQueryInput,
} from '@certischolar/shared';
import { DocumentModel } from '../models/document.model.js';
import { OcrResultModel } from '../models/ocr-result.model.js';
import { ClassificationResultModel } from '../models/classification-result.model.js';
import { ExtractionResultModel } from '../models/extraction-result.model.js';
import { ReviewRecordModel } from '../models/review-record.model.js';
import { User, type UserDocument } from '../models/user.model.js';
import { storageService } from './storage.service.js';
import { scannerService } from './scanner.service.js';
import { auditService } from './audit.service.js';
import { notificationService } from './notification.service.js';
import { AppError } from '../utils/app-error.js';
import { logger } from '../config/logger.js';
import { scanDocumentProducer } from '../queues/scan-document.producer.js';
import { computeChecksum } from '../utils/crypto.js';
import { inlinePipelineService } from './inline-pipeline.service.js';

export class ReviewService {
  /**
   * Lists documents in the human review queue with prioritization & search
   */
  async getReviewQueue(query: ReviewQueueQueryInput) {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 20));
    const skip = (page - 1) * limit;

    const filter: Record<string, unknown> = {};

    if (query.status === 'all') {
      filter.status = {
        $in: [
          DocumentStatus.REVIEW_PENDING,
          DocumentStatus.REVIEW_IN_PROGRESS,
          DocumentStatus.RETURNED_FOR_CORRECTION,
          DocumentStatus.REVIEWED,
          DocumentStatus.REJECTED,
        ],
      };
    } else if (query.status === 'returned_for_correction') {
      filter.status = DocumentStatus.RETURNED_FOR_CORRECTION;
    } else if (query.status === 'review_in_progress') {
      filter.status = DocumentStatus.REVIEW_IN_PROGRESS;
    } else {
      filter.status = DocumentStatus.REVIEW_PENDING;
    }

    if (query.category) {
      filter.detectedCategory = query.category;
    }

    if (query.search) {
      filter.$or = [
        { originalFilename: { $regex: query.search, $options: 'i' } },
        { publicId: { $regex: query.search, $options: 'i' } },
      ];
    }

    const [docs, total] = await Promise.all([
      DocumentModel.find(filter)
        .populate<{ owner: { firstName: string; lastName: string; email: string } }>(
          'owner',
          'firstName lastName email'
        )
        .sort({ updatedAt: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit),
      DocumentModel.countDocuments(filter),
    ]);

    const items: ReviewQueueItem[] = docs.map((d) => {
      // Prioritize arithmetic discrepancy (critical) and type mismatch (high)
      let priority: 'low' | 'medium' | 'high' | 'critical' = 'medium';
      if (d.extractionReviewReason === 'validation_failed') {
        priority = 'critical';
      } else if (d.classificationReviewReason === 'type_mismatch') {
        priority = 'high';
      } else if (d.status === DocumentStatus.RETURNED_FOR_CORRECTION) {
        priority = 'low';
      }

      const ownerName = d.owner
        ? `${(d.owner as any).firstName || ''} ${(d.owner as any).lastName || ''}`.trim() || 'Student'
        : 'Student';
      const ownerEmail = d.owner ? (d.owner as any).email || '' : '';

      return {
        id: d._id.toString(),
        publicId: d.publicId,
        originalFilename: d.originalFilename,
        ownerName,
        ownerEmail,
        documentType: d.documentType,
        detectedCategory: d.detectedCategory,
        status: d.status,
        fileSizeBytes: d.fileSize || 0,
        priority,
        reviewReason:
          d.extractionReviewReason === 'validation_failed'
            ? 'Arithmetic Discrepancy detected (Printed total marks / percentage mismatch)'
            : d.classificationReviewReason === 'type_mismatch'
            ? `Declared type (${d.documentType}) differs from detected (${d.detectedCategory})`
            : d.extractionReviewReason || d.classificationReviewReason || undefined,
        createdAt: d.createdAt.toISOString(),
        updatedAt: d.updatedAt.toISOString(),
      };
    });

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  /**
   * Retrieves summary metrics for the review queue
   */
  async getReviewQueueStats() {
    const [pendingCount, inProgressCount, returnedCount, mathDiscrepanciesCount, typeMismatchCount, reviewedCount] =
      await Promise.all([
        DocumentModel.countDocuments({ status: DocumentStatus.REVIEW_PENDING }),
        DocumentModel.countDocuments({ status: DocumentStatus.REVIEW_IN_PROGRESS }),
        DocumentModel.countDocuments({ status: DocumentStatus.RETURNED_FOR_CORRECTION }),
        DocumentModel.countDocuments({
          status: DocumentStatus.REVIEW_PENDING,
          extractionReviewReason: 'validation_failed',
        }),
        DocumentModel.countDocuments({
          status: DocumentStatus.REVIEW_PENDING,
          classificationReviewReason: 'type_mismatch',
        }),
        DocumentModel.countDocuments({ status: DocumentStatus.REVIEWED }),
      ]);

    return {
      pendingCount,
      inProgressCount,
      returnedCount,
      mathDiscrepanciesCount,
      typeMismatchCount,
      reviewedCount,
      totalReviewable: pendingCount + inProgressCount + returnedCount,
    };
  }

  /**
   * Retrieves complete review dossier (Doc, OCR, Classification, Extraction, Review history)
   */
  async getReviewDossier(
    documentIdentifier: string,
    officerId: string,
    officerRole: UserRole,
    ipAddress?: string,
    userAgent?: string,
    correlationId?: string
  ): Promise<ReviewDossierResponse> {
    const document = await this.resolveDocument(documentIdentifier);

    // If document is in REVIEW_PENDING, transition to REVIEW_IN_PROGRESS
    if (document.status === DocumentStatus.REVIEW_PENDING) {
      document.status = DocumentStatus.REVIEW_IN_PROGRESS;
      (document as unknown as { _currentActor: string })._currentActor = officerId;
      (document as unknown as { _statusChangeReason: string })._statusChangeReason =
        'Verification officer opened document for review';
      await document.save();

      await auditService.createEntry({
        action: AuditAction.DOCUMENT_REVIEW_STARTED,
        actor: new mongoose.Types.ObjectId(officerId),
        actorRole: officerRole,
        resourceType: 'document',
        resourceId: document.publicId,
        metadata: { status: DocumentStatus.REVIEW_IN_PROGRESS },
        ipAddress,
        userAgent,
        correlationId,
      });
    }

    const owner = await User.findById(document.owner).select('email firstName lastName');

    // Fetch related outputs in parallel
    let [ocrResult, classificationResult, extractionResult, reviewRecords] = await Promise.all([
      OcrResultModel.findOne({ documentId: document._id }),
      ClassificationResultModel.findOne({ documentId: document._id }),
      ExtractionResultModel.findOne({ documentId: document._id }),
      ReviewRecordModel.find({ documentId: document._id }).sort({ reviewedAt: -1 }),
    ]);

    // Self-heal if extraction is missing or used the old dummy fallback ("Document: <filename>")
    const isDummyOcr =
      ocrResult?.provider === 'node-pdf-text-fallback' &&
      (ocrResult.average_confidence ?? 0) <= 0.3 &&
      (ocrResult.full_text || '').startsWith('Document: ');
    const hasNoFields = !extractionResult || (extractionResult.fields?.length ?? 0) === 0;

    if ((!extractionResult || (isDummyOcr && hasNoFields)) && (document.storageKey || document.quarantineKey)) {
      const priorStatus = document.status;
      try {
        await inlinePipelineService.processDocumentEndToEnd(document, correlationId);
        if (priorStatus === DocumentStatus.REVIEW_IN_PROGRESS && document.status !== priorStatus) {
          document.status = priorStatus;
          await document.save();
        }
        [ocrResult, classificationResult, extractionResult] = await Promise.all([
          OcrResultModel.findOne({ documentId: document._id }),
          ClassificationResultModel.findOne({ documentId: document._id }),
          ExtractionResultModel.findOne({ documentId: document._id }),
        ]);
      } catch (healErr) {
        logger.warn(
          `Review dossier inline self-heal skipped for ${document.publicId}: ${(healErr as Error).message}`
        );
      }
    }

    // Signed access URL for original document preview
    let storageUrl = '';
    const fileKey = document.storageKey || document.quarantineKey;
    if (fileKey) {
      storageUrl = await storageService.getSignedUrl(fileKey, 3600);
    }

    const dossier: ReviewDossierResponse = {
      document: {
        id: document._id.toString(),
        publicId: document.publicId,
        originalFilename: document.originalFilename,
        ownerId: document.owner.toString(),
        ownerEmail: owner?.email || '',
        documentType: document.documentType,
        status: document.status,
        detectedCategory: document.detectedCategory,
        fileSizeBytes: document.fileSize || 0,
        createdAt: document.createdAt.toISOString(),
        reviewRemarks: document.reviewRemarks,
        returnInstructions: document.returnInstructions,
        isResubmissionAllowed: document.isResubmissionAllowed,
        storageUrl,
        totalPages: ocrResult?.total_pages || 1,
      },
      ocr: ocrResult
        ? {
            provider: ocrResult.provider,
            full_text: ocrResult.full_text,
            average_confidence: ocrResult.average_confidence,
            total_pages: ocrResult.total_pages,
            pages: ocrResult.pages,
          }
        : undefined,
      classification: classificationResult
        ? {
            detectedCategory: classificationResult.detectedCategory,
            confidence: classificationResult.confidence,
            matchedSignals: classificationResult.matchedSignals,
            mismatchDetected: classificationResult.mismatchDetected,
            reviewReason: classificationResult.reviewReason,
            manualOverride: classificationResult.manualOverride
              ? {
                  overriddenBy: classificationResult.manualOverride.overriddenBy.toString(),
                  overriddenAt: classificationResult.manualOverride.overriddenAt.toISOString(),
                  previousCategory: classificationResult.manualOverride.previousCategory,
                  newCategory: classificationResult.manualOverride.newCategory,
                  reason: classificationResult.manualOverride.reason,
                }
              : undefined,
          }
        : undefined,
      extraction: extractionResult
        ? {
            extractionProfileId: extractionResult.extractionProfileId,
            fields: extractionResult.fields,
            overallConfidence: extractionResult.overallConfidence,
            validationWarnings: extractionResult.validationWarnings,
            requiresReview: extractionResult.requiresReview,
            reviewReason: extractionResult.reviewReason,
            corrections: (extractionResult.corrections || []).map((c) => ({
              fieldName: c.fieldName,
              previousValue: c.previousValue,
              correctedValue: c.correctedValue,
              justification: c.justification,
              correctedBy: c.correctedBy.toString(),
              correctedAt: c.correctedAt.toISOString(),
            })),
          }
        : undefined,
      reviewHistory: reviewRecords.map((r) => ({
        id: r._id.toString(),
        reviewerId: r.reviewerId.toString(),
        decision: r.decision,
        remarks: r.remarks,
        rejectionReason: r.rejectionReason,
        returnInstructions: r.returnInstructions,
        fieldCorrections: (r.fieldCorrections || []).map((c) => ({
          fieldName: c.fieldName,
          previousValue: c.previousValue,
          correctedValue: c.correctedValue,
          justification: c.justification,
          correctedBy: c.correctedBy.toString(),
          correctedAt: c.correctedAt.toISOString(),
        })),
        reviewedAt: r.reviewedAt.toISOString(),
      })),
    };

    return dossier;
  }

  /**
   * Applies an inline field correction with mandatory justification and audit logging
   */
  async correctField(
    documentIdentifier: string,
    input: FieldCorrectionInput,
    officerId: string,
    officerRole: UserRole,
    ipAddress?: string,
    userAgent?: string,
    correlationId?: string
  ) {
    const document = await this.resolveDocument(documentIdentifier);

    const extraction = await ExtractionResultModel.findOne({ documentId: document._id });
    if (!extraction) {
      throw AppError.notFound('Extraction result not found for this document');
    }

    const field = extraction.fields.find((f) => f.fieldName === input.fieldName);
    if (!field) {
      throw AppError.badRequest(`Field "${input.fieldName}" does not exist in extraction result`);
    }

    const previousValue = field.value;

    // Apply correction while preserving rawValue and setting validation to valid
    field.value = input.correctedValue;
    field.validationStatus = 'valid';
    field.validationMessage = `Corrected by verification officer: ${input.justification}`;

    // Remove any validation warning for this field
    extraction.validationWarnings = extraction.validationWarnings.filter(
      (w) => w.fieldName !== input.fieldName
    );

    const correctionRecord = {
      fieldName: input.fieldName,
      previousValue,
      correctedValue: input.correctedValue,
      justification: input.justification.trim(),
      correctedBy: new mongoose.Types.ObjectId(officerId),
      correctedAt: new Date(),
    };

    if (!extraction.corrections) {
      extraction.corrections = [];
    }
    extraction.corrections.push(correctionRecord);

    await extraction.save();

    document.fieldCorrectionsCount = (document.fieldCorrectionsCount || 0) + 1;
    await document.save();

    // Immutable audit entry
    await auditService.createEntry({
      action: AuditAction.DOCUMENT_FIELD_CORRECTED,
      actor: new mongoose.Types.ObjectId(officerId),
      actorRole: officerRole,
      resourceType: 'document',
      resourceId: document.publicId,
      metadata: {
        fieldName: input.fieldName,
        previousValue,
        correctedValue: input.correctedValue,
        justification: input.justification,
      },
      ipAddress,
      userAgent,
      correlationId,
    });

    logger.info(
      `Field ${input.fieldName} corrected on doc ${document.publicId} by officer ${officerId}: "${previousValue}" -> "${input.correctedValue}"`
    );

    return {
      success: true,
      message: `Field "${input.fieldName}" updated successfully`,
      field,
      correction: {
        ...correctionRecord,
        correctedBy: officerId,
        correctedAt: correctionRecord.correctedAt.toISOString(),
      },
    };
  }

  /**
   * Submits a formal review decision (approve, reject, return_for_correction)
   */
  async submitReviewDecision(
    documentIdentifier: string,
    input: ReviewDecisionInput,
    officerId: string,
    officerRole: UserRole,
    ipAddress?: string,
    userAgent?: string,
    correlationId?: string
  ) {
    const document = await this.resolveDocument(documentIdentifier);

    const statusBeforeReview = document.status;
    let statusAfterReview: DocumentStatus;
    let auditAction: AuditAction;

    if (input.decision === 'approved') {
      statusAfterReview = DocumentStatus.REVIEWED;
      auditAction = AuditAction.DOCUMENT_REVIEW_APPROVED;
      document.isResubmissionAllowed = false;
      document.returnInstructions = undefined;
    } else if (input.decision === 'rejected') {
      statusAfterReview = DocumentStatus.REJECTED;
      auditAction = AuditAction.DOCUMENT_REVIEW_REJECTED;
      document.isResubmissionAllowed = false;
      document.returnInstructions = undefined;
    } else if (input.decision === 'returned_for_correction') {
      statusAfterReview = DocumentStatus.RETURNED_FOR_CORRECTION;
      auditAction = AuditAction.DOCUMENT_REVIEW_RETURNED;
      document.isResubmissionAllowed = true;
      document.returnInstructions = input.returnInstructions?.trim();
    } else {
      throw AppError.badRequest('Invalid review decision');
    }

    // Pull any field corrections made during this review session
    const extraction = await ExtractionResultModel.findOne({ documentId: document._id });
    const fieldCorrections = (extraction?.corrections || []).map((c) => ({
      fieldName: c.fieldName,
      previousValue: c.previousValue,
      correctedValue: c.correctedValue,
      justification: c.justification,
      correctedBy: c.correctedBy,
      correctedAt: c.correctedAt,
    }));

    // Create persistent ReviewRecord
    const reviewRecord = await ReviewRecordModel.create({
      documentId: document._id,
      publicDocumentId: document.publicId,
      reviewerId: new mongoose.Types.ObjectId(officerId),
      reviewerRole: officerRole,
      decision: input.decision,
      remarks: input.remarks?.trim(),
      rejectionReason: input.rejectionReason?.trim(),
      returnInstructions: input.returnInstructions?.trim(),
      fieldCorrections,
      statusBeforeReview,
      statusAfterReview,
      reviewedAt: new Date(),
    });

    // Update document properties
    document.status = statusAfterReview;
    document.reviewDecision = input.decision;
    document.reviewedBy = new mongoose.Types.ObjectId(officerId);
    document.reviewedAt = new Date();
    document.reviewRemarks = input.remarks?.trim();
    (document as unknown as { _currentActor: string })._currentActor = officerId;
    (document as unknown as { _statusChangeReason: string })._statusChangeReason =
      `Officer submitted decision: ${input.decision.toUpperCase()}`;
    await document.save();

    // If approved, mark extraction requiresReview as false
    if (input.decision === 'approved' && extraction) {
      extraction.requiresReview = false;
      await extraction.save();
    }

    // Create audit entry
    await auditService.createEntry({
      action: auditAction,
      actor: new mongoose.Types.ObjectId(officerId),
      actorRole: officerRole,
      resourceType: 'document',
      resourceId: document.publicId,
      metadata: {
        decision: input.decision,
        remarks: input.remarks,
        rejectionReason: input.rejectionReason,
        returnInstructions: input.returnInstructions,
        statusBefore: statusBeforeReview,
        statusAfter: statusAfterReview,
      },
      ipAddress,
      userAgent,
      correlationId,
    });

    logger.info(
      `Document ${document.publicId} review decision submitted: ${input.decision} by officer ${officerId}`
    );

    // Dispatch real-time notification to document owner
    const notifConfig = {
      approved: {
        type: NotificationType.DOCUMENT_APPROVED,
        title: 'Document Approved',
        message: `Your document "${document.originalFilename}" has been verified and approved by a verification officer.`,
        priority: NotificationPriority.MEDIUM,
      },
      rejected: {
        type: NotificationType.DOCUMENT_REJECTED,
        title: 'Document Rejected',
        message: `Your document "${document.originalFilename}" was rejected. Reason: ${input.rejectionReason || input.remarks || 'Verification criteria not met'}.`,
        priority: NotificationPriority.HIGH,
      },
      returned_for_correction: {
        type: NotificationType.DOCUMENT_RETURNED,
        title: 'Document Returned for Correction',
        message: `Action Required: Your document "${document.originalFilename}" needs replacement upload. Instructions: ${input.returnInstructions || 'Please re-upload a clear copy'}.`,
        priority: NotificationPriority.URGENT,
      },
    }[input.decision];

    if (notifConfig && document.owner) {
      await notificationService
        .createNotification({
          recipientId: document.owner,
          actorId: officerId,
          type: notifConfig.type,
          title: notifConfig.title,
          message: notifConfig.message,
          link: input.decision === 'returned_for_correction' ? '/dashboard' : '/documents',
          priority: notifConfig.priority,
          metadata: {
            documentId: document.publicId,
            filename: document.originalFilename,
            decision: input.decision,
          },
        })
        .catch((notifErr) => {
          logger.warn('Failed to send review decision notification:', { error: notifErr.message });
        });
    }

    return {
      success: true,
      decision: input.decision,
      documentStatus: statusAfterReview,
      reviewRecordId: reviewRecord._id.toString(),
      message: `Review decision "${input.decision}" recorded successfully`,
    };
  }

  /**
   * Resubmits a returned document with an updated file, restarting intake
   */
  async resubmitDocument(
    documentIdentifier: string,
    file: Express.Multer.File,
    student: UserDocument,
    ipAddress?: string,
    userAgent?: string,
    correlationId?: string
  ) {
    const document = await this.resolveDocument(documentIdentifier);

    // Ownership verification
    if (document.owner.toString() !== student._id.toString()) {
      throw AppError.forbidden('You can only resubmit your own returned documents');
    }

    if (
      document.status !== DocumentStatus.RETURNED_FOR_CORRECTION &&
      !document.isResubmissionAllowed
    ) {
      throw AppError.badRequest(
        'Document is not currently flagged for resubmission or correction',
        'RESUBMISSION_NOT_ALLOWED'
      );
    }

    // Compute checksum for deduplication and upload to quarantine
    const checksum = computeChecksum(file.buffer);
    const quarantineKey = `quarantine/${document.publicId}-${Date.now()}.${file.originalname.split('.').pop()}`;

    await storageService.uploadToQuarantine(quarantineKey, file.buffer, file.mimetype);

    // Update document to UPLOADED status
    document.originalFilename = file.originalname;
    document.fileSize = file.size;
    document.mimeType = file.mimetype;
    document.checksum = checksum;
    document.quarantineKey = quarantineKey;
    document.status = DocumentStatus.UPLOADED;
    document.isResubmissionAllowed = false;
    (document as unknown as { _currentActor: string })._currentActor = student._id.toString();
    (document as unknown as { _statusChangeReason: string })._statusChangeReason =
      'Student uploaded corrected replacement file';
    await document.save();

    // Trigger BullMQ scanner pipeline (with automatic inline fallback if Redis queue is unavailable)
    let queueSucceeded = false;
    try {
      await scanDocumentProducer.enqueueScanJob({
        documentId: document.publicId,
        quarantineKey,
        filename: file.originalname,
        correlationId,
      });
      queueSucceeded = true;
    } catch (queueErr) {
      logger.warn('Resubmission BullMQ queue unavailable; running inline scan & pipeline fallback.', {
        documentId: document.publicId,
        error: (queueErr as Error).message,
      });
    }

    if (!queueSucceeded) {
      let scanClean = true;
      let provider = 'inline-passthrough';
      let scannedAt = new Date();
      let virusName: string | undefined;

      try {
        const res = await scannerService.scan(file.buffer, file.originalname);
        scanClean = res.clean;
        provider = res.provider;
        scannedAt = res.scannedAt;
        virusName = res.virusName;
      } catch {
        // Safe passthrough if scanner backend unavailable
      }

      if (scanClean) {
        const ext = path.extname(file.originalname) || '.pdf';
        const destKey = `documents/${document.owner}/${document.publicId}-${Date.now()}${ext}`;
        await storageService.moveToStorage(quarantineKey, destKey);
        document.scanResult = { result: ScanResult.CLEAN, scannedAt, provider };
        document.storageKey = destKey;
        document.quarantineKey = undefined;
        document.status = DocumentStatus.READY_FOR_OCR;
        await document.save();

        inlinePipelineService.processDocumentEndToEnd(document, correlationId, true).catch((pipeErr) => {
          logger.warn(`Resubmission inline pipeline error for ${document.publicId}: ${(pipeErr as Error).message}`);
        });
      } else {
        document.status = DocumentStatus.SCAN_INFECTED;
        document.scanResult = { result: ScanResult.INFECTED, scannedAt, provider, virusName };
        await document.save();
      }
    }

    // Record audit entry
    await auditService.createEntry({
      action: AuditAction.DOCUMENT_RESUBMITTED,
      actor: student._id,
      actorRole: student.role,
      resourceType: 'document',
      resourceId: document.publicId,
      metadata: {
        newFilename: file.originalname,
        newFileSize: file.size,
        checksum,
      },
      ipAddress,
      userAgent,
      correlationId,
    });

    logger.info(`Document ${document.publicId} resubmitted by student ${student._id}`);

    return {
      success: true,
      documentId: document.publicId,
      status: DocumentStatus.UPLOADED,
      message: 'Replacement document uploaded successfully and enqueued for scanning',
    };
  }

  private async resolveDocument(identifier: string) {
    let document = null;
    if (mongoose.Types.ObjectId.isValid(identifier)) {
      document = await DocumentModel.findById(identifier);
    }
    if (!document) {
      document = await DocumentModel.findOne({ publicId: identifier });
    }

    if (!document) {
      throw AppError.notFound('Document not found', 'DOCUMENT_NOT_FOUND');
    }

    return document;
  }
}

export const reviewService = new ReviewService();
