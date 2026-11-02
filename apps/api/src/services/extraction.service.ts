import mongoose from 'mongoose';
import {
  UserRole,
  DocumentStatus,
  type ExtractedFieldsResponse,
} from '@certischolar/shared';
import { DocumentModel } from '../models/document.model.js';
import { ExtractionResultModel, type IExtractionResult } from '../models/extraction-result.model.js';
import { AppError } from '../utils/app-error.js';

export class ExtractionService {
  /**
   * Retrieves extracted fields, confidence scores, bounding boxes, and validation warnings for a document
   */
  async getExtractedFields(
    documentIdentifier: string,
    userId: string,
    userRole: UserRole
  ): Promise<ExtractedFieldsResponse> {
    const document = await this.resolveAndAuthorizeDocument(documentIdentifier, userId, userRole);

    const extractionResult: IExtractionResult | null = await ExtractionResultModel.findOne({
      documentId: document._id,
    });

    if (!extractionResult) {
      if (document.status === DocumentStatus.EXTRACTING) {
        throw AppError.badRequest(
          'Document field extraction is currently in progress',
          'EXTRACTION_IN_PROGRESS'
        );
      }
      if (
        document.status === DocumentStatus.CLASSIFYING ||
        document.status === DocumentStatus.CLASSIFIED ||
        document.status === DocumentStatus.OCR_COMPLETE ||
        document.status === DocumentStatus.READY_FOR_OCR ||
        document.status === DocumentStatus.OCR_PROCESSING
      ) {
        throw AppError.badRequest(
          'Document has not yet reached field extraction phase',
          'EXTRACTION_NOT_STARTED'
        );
      }
      throw AppError.notFound(
        'Extracted fields not available for this document',
        'EXTRACTION_NOT_FOUND'
      );
    }

    return {
      documentId: document._id.toString(),
      publicId: document.publicId,
      extractionResultId: extractionResult._id.toString(),
      detectedCategory: extractionResult.detectedCategory,
      extractionProfileId: extractionResult.extractionProfileId,
      overallConfidence: extractionResult.overallConfidence,
      fields: extractionResult.fields || [],
      requiresReview: extractionResult.requiresReview,
      reviewReason: extractionResult.reviewReason,
      lowConfidenceCount: extractionResult.lowConfidenceCount,
      missingRequiredCount: extractionResult.missingRequiredCount,
      validationWarnings: extractionResult.validationWarnings || [],
      extractorVersion: extractionResult.extractorVersion,
      extractedAt: extractionResult.createdAt.toISOString(),
      disclaimer: extractionResult.disclaimer,
    };
  }

  private async resolveAndAuthorizeDocument(
    identifier: string,
    userId: string,
    userRole: UserRole
  ) {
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

    // Students may only view their own documents
    if (userRole === UserRole.STUDENT) {
      if (document.owner.toString() !== userId) {
        throw AppError.forbidden(
          'You are not authorized to access this document',
          'FORBIDDEN_DOCUMENT_ACCESS'
        );
      }
    }

    return document;
  }
}

export const extractionService = new ExtractionService();
