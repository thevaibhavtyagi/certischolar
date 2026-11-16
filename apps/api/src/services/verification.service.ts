import mongoose from 'mongoose';
import {
  UserRole,
  DocumentCategory,
  DocumentStatus,
  VerificationStatus,
  AuditAction,
  NotificationType,
  NotificationPriority,
  type VerificationAdapterResult,
  type VerificationRequestItem,
  type VerificationDispatchResponse,
  type TriggerVerificationInput,
  type ManualVerificationFallbackInput,
} from '@certischolar/shared';
import { DocumentModel } from '../models/document.model.js';
import { ExtractionResultModel } from '../models/extraction-result.model.js';
import { ReviewRecordModel } from '../models/review-record.model.js';
import { AcademicCalculationModel } from '../models/academic-calculation.model.js';
import {
  VerificationRequestModel,
} from '../models/verification-request.model.js';
import {
  VerificationResultModel,
  type IVerificationResult,
} from '../models/verification-result.model.js';
import { verificationAdapterRegistry } from '../adapters/verification/index.js';
import type { VerificationIdentityPayload } from '../adapters/verification/verification-adapter.interface.js';
import { auditService } from './audit.service.js';
import { notificationService } from './notification.service.js';
import { AppError } from '../utils/app-error.js';
import { logger } from '../config/logger.js';

export class VerificationService {
  /**
   * Resolves authoritative values prioritizing M5 Human Corrections over M4 Extracted Fields over M2 Raw OCR.
   */
  async resolveAuthoritativeClaims(documentId: mongoose.Types.ObjectId): Promise<{
    claims: Record<string, unknown>;
    identityPayload: VerificationIdentityPayload;
  }> {
    const claims: Record<string, unknown> = {};

    // 1. Fetch M4 Extraction Result
    const extraction = await ExtractionResultModel.findOne({ documentId });
    if (extraction && extraction.fields) {
      for (const f of extraction.fields) {
        claims[f.fieldName] = f.value;
      }
    }

    // 2. Fetch M5 Review Record for human corrections (Takes strict precedence)
    const reviewRecord = await ReviewRecordModel.findOne({ documentId }).sort({ reviewedAt: -1 });
    if (reviewRecord && reviewRecord.fieldCorrections) {
      for (const c of reviewRecord.fieldCorrections) {
        claims[c.fieldName] = c.correctedValue;
      }
    }

    // 3. Construct Identity Payload
    const rollNumber = String(
      claims['roll_number'] ||
      claims['roll_no'] ||
      claims['registration_number'] ||
      ''
    ).trim() || undefined;

    const certificateNumber = String(
      claims['certificate_number'] ||
      claims['application_number'] ||
      claims['cert_no'] ||
      ''
    ).trim() || undefined;

    const candidateName = String(
      claims['candidate_name'] ||
      claims['student_name'] ||
      claims['applicant_name'] ||
      ''
    ).trim() || undefined;

    const registrationYear = claims['examination_year'] || claims['passing_year'] || claims['year']
      ? Number(claims['examination_year'] || claims['passing_year'] || claims['year'])
      : undefined;

    const incomeAmount = claims['annual_income'] || claims['income_amount']
      ? Number(claims['annual_income'] || claims['income_amount'])
      : undefined;

    const identityNumber = String(
      claims['identity_number'] ||
      claims['aadhaar_number'] ||
      claims['uid'] ||
      ''
    ).trim() || undefined;

    const identityPayload: VerificationIdentityPayload = {
      rollNumber,
      certificateNumber,
      candidateName,
      registrationYear,
      incomeAmount,
      identityNumber,
      issuerCode: String(claims['issuer_district'] || claims['district'] || 'STATE_REVENUE').trim(),
    };

    return { claims, identityPayload };
  }

  /**
   * Validates whether a document is eligible for external issuing authority verification.
   */
  async validateEligibility(documentId: string, userId: string, userRole: UserRole) {
    const document = await this.resolveAndAuthorizeDocument(documentId, userId, userRole);

    const allowedStatuses: DocumentStatus[] = [
      DocumentStatus.EXTRACTED,
      DocumentStatus.REVIEW_PENDING,
      DocumentStatus.REVIEWED,
      DocumentStatus.READY_FOR_VERIFICATION,
      DocumentStatus.VERIFYING,
      DocumentStatus.VERIFIED,
      DocumentStatus.VERIFICATION_FAILED,
      DocumentStatus.VERIFICATION_MISMATCH,
    ];

    if (!allowedStatuses.includes(document.status)) {
      throw AppError.badRequest(
        `Document in status "${document.status}" cannot be submitted for authority verification. Must be extracted or reviewed.`,
        'INELIGIBLE_DOCUMENT_STATUS'
      );
    }

    // Check M6 Academic Calculation findings
    if (document.detectedCategory === DocumentCategory.ACADEMIC_MARKSHEET) {
      const calculation = await AcademicCalculationModel.findOne({ documentId: document._id });
      if (calculation && calculation.overallStatus === 'discrepancy_detected' && !document.reviewedBy) {
        logger.warn(`Document ${document.publicId} has unresolved arithmetic discrepancy before verification.`);
      }
    }

    return document;
  }

  /**
   * Dispatches an external verification request through the appropriate provider adapter.
   */
  async dispatchVerification(
    documentIdentifier: string,
    input: TriggerVerificationInput,
    userId: string,
    userRole: UserRole
  ): Promise<VerificationDispatchResponse> {
    const document = await this.validateEligibility(documentIdentifier, userId, userRole);
    const category = document.detectedCategory || DocumentCategory.ACADEMIC_MARKSHEET;

    // 1. Resolve authoritative claims (M5 > M4 > M2)
    const { claims, identityPayload } = await this.resolveAuthoritativeClaims(document._id);

    // Apply any explicit overrides provided by verification officer
    if (input.identityPayloadOverrides) {
      Object.assign(identityPayload, input.identityPayloadOverrides);
    }

    // 2. Select appropriate provider adapter
    const adapter = verificationAdapterRegistry.selectAdapter(category, input.adapterIdentifier);

    // 3. Create Verification Request in database
    const verificationRequest = await VerificationRequestModel.create({
      documentId: document._id,
      studentId: document.owner,
      adapterIdentifier: adapter.getIdentifier(),
      isSimulatedProvider: adapter.isSimulated(),
      requestPayload: {
        category,
        identityPayload,
        claimsSubset: claims,
      },
      status: 'IN_PROGRESS',
      initiatedByUserId: new mongoose.Types.ObjectId(userId),
      dispatchedAt: new Date(),
    });

    // 4. Update Document status
    document.verificationStatus = VerificationStatus.IN_PROGRESS;
    document.status = DocumentStatus.VERIFYING;
    await document.save();

    // 5. Audit Logging - Dispatch
    await auditService.createEntry({
      action: AuditAction.VERIFICATION_DISPATCHED,
      actor: new mongoose.Types.ObjectId(userId),
      actorRole: userRole,
      resourceType: 'document',
      resourceId: document._id.toString(),
      metadata: {
        requestId: verificationRequest._id.toString(),
        adapterIdentifier: adapter.getIdentifier(),
        isSimulatedProvider: adapter.isSimulated(),
        targetAuthority: adapter.getTargetAuthority(),
      },
    });

    try {
      // 6. Execute Adapter Verification
      const adapterResult = await adapter.verifyDocument(category, identityPayload, claims);

      // 7. Persist Verification Result
      const verificationResult = await VerificationResultModel.create({
        verificationRequestId: verificationRequest._id,
        documentId: document._id,
        authorityName: adapterResult.authorityName,
        adapterIdentifier: adapterResult.adapterIdentifier,
        isSimulatedData: adapterResult.isSimulatedData,
        authenticityConfirmed: adapterResult.authenticityConfirmed,
        status: adapterResult.status,
        authorityReferenceId: adapterResult.authorityReferenceId,
        claims: adapterResult.claims,
        rawAuthorityResponse: adapterResult.rawResponsePayload,
        responseSignatureHash: adapterResult.responseSignatureHash,
        failureReason: adapterResult.failureReason,
        verifiedAt: new Date(adapterResult.verifiedAt),
      });

      // 8. Update Verification Request
      verificationRequest.status =
        adapterResult.status === VerificationStatus.VERIFIED ||
        adapterResult.status === VerificationStatus.NOT_VERIFIED
          ? 'SUCCESS'
          : 'FAILED';
      verificationRequest.respondedAt = new Date();
      verificationRequest.errorMessage = adapterResult.failureReason;
      await verificationRequest.save();

      // 9. Update Document status
      document.verificationStatus = adapterResult.status;
      document.verificationResultId = verificationResult._id;
      if (adapterResult.status === VerificationStatus.VERIFIED) {
        document.status = DocumentStatus.VERIFIED;
      } else if (adapterResult.status === VerificationStatus.NOT_VERIFIED) {
        document.status = DocumentStatus.VERIFICATION_MISMATCH;
      } else if (adapterResult.status === VerificationStatus.REQUIRES_MANUAL_REVIEW) {
        document.status = DocumentStatus.REVIEW_PENDING;
      }
      await document.save();

      // 10. Audit Logging - Response Received
      await auditService.createEntry({
        action: AuditAction.VERIFICATION_RECEIVED,
        actor: new mongoose.Types.ObjectId(userId),
        actorRole: userRole,
        resourceType: 'document',
        resourceId: document._id.toString(),
        metadata: {
          requestId: verificationRequest._id.toString(),
          resultId: verificationResult._id.toString(),
          status: adapterResult.status,
          authenticityConfirmed: adapterResult.authenticityConfirmed,
          isSimulatedData: adapterResult.isSimulatedData,
          claimsCount: adapterResult.claims.length,
          mismatchedClaims: adapterResult.claims.filter((c) => !c.isMatched).length,
        },
      });

      // 11. Dispatch Notification to Document Owner
      if (document.owner) {
        await notificationService
          .createNotification({
            recipientId: document.owner,
            actorId: userId,
            type: NotificationType.VERIFICATION_OUTCOME,
            title: adapterResult.authenticityConfirmed
              ? 'Authority Verification Confirmed'
              : 'Authority Verification Completed',
            message: adapterResult.authenticityConfirmed
              ? `External registry verification for "${document.originalFilename}" completed successfully with confirmed authenticity.`
              : `External registry verification for "${document.originalFilename}" returned status: ${adapterResult.status}.`,
            link: '/documents',
            priority: adapterResult.authenticityConfirmed ? NotificationPriority.MEDIUM : NotificationPriority.HIGH,
            metadata: {
              documentId: document.publicId,
              adapter: adapter.getName(),
              status: adapterResult.status,
            },
          })
          .catch((notifErr) => {
            logger.warn('Failed to send verification notification:', { error: notifErr.message });
          });
      }

      return {
        requestId: verificationRequest._id.toString(),
        documentId: document._id.toString(),
        adapterIdentifier: adapter.getIdentifier(),
        status: 'SUCCESS',
        isSimulatedProvider: adapter.isSimulated(),
        message: adapterResult.authenticityConfirmed
          ? 'Authority verification successfully completed. Authenticity confirmed.'
          : adapterResult.status === VerificationStatus.NOT_VERIFIED
          ? 'Authority verification finished with claim discrepancies.'
          : 'Authority verification processed with status: ' + adapterResult.status,
        result: adapterResult,
      };
    } catch (error: any) {
      verificationRequest.status = 'FAILED';
      verificationRequest.errorMessage = error.message;
      verificationRequest.respondedAt = new Date();
      await verificationRequest.save();

      document.verificationStatus = VerificationStatus.ERROR;
      await document.save();

      logger.error('Verification dispatch execution failed:', { error: error.message });
      throw AppError.internal('Verification request failed: ' + error.message);
    }
  }

  /**
   * Manual verification fallback for officers when external authority service is unavailable.
   */
  async applyManualFallback(
    documentIdentifier: string,
    input: ManualVerificationFallbackInput,
    officerUserId: string,
    officerRole: UserRole
  ): Promise<VerificationAdapterResult> {
    const document = await this.resolveAndAuthorizeDocument(documentIdentifier, officerUserId, officerRole);

    if (officerRole !== UserRole.VERIFICATION_OFFICER && officerRole !== UserRole.ADMIN) {
      throw AppError.forbidden('Only Verification Officers and Administrators may perform manual verification fallback');
    }

    const { claims } = await this.resolveAuthoritativeClaims(document._id);
    const authorityRef = input.externalReference || `MANUAL-OFFICER-${Date.now().toString().slice(-6)}`;

    // Create a manual fallback request
    const verificationRequest = await VerificationRequestModel.create({
      documentId: document._id,
      studentId: document.owner,
      adapterIdentifier: 'MANUAL_OFFICER_ATTESTATION',
      isSimulatedProvider: false,
      requestPayload: {
        reason: input.reason,
        manualFallbackBy: officerUserId,
        status: input.verifiedStatus,
      },
      status: 'SUCCESS',
      initiatedByUserId: new mongoose.Types.ObjectId(officerUserId),
      dispatchedAt: new Date(),
      respondedAt: new Date(),
    });

    const verificationResult = await VerificationResultModel.create({
      verificationRequestId: verificationRequest._id,
      documentId: document._id,
      authorityName: 'Authorised Officer Manual Attestation (Authority Gateway Offline)',
      adapterIdentifier: 'MANUAL_OFFICER_ATTESTATION',
      isSimulatedData: false,
      authenticityConfirmed: input.verifiedStatus === 'VERIFIED',
      status: input.verifiedStatus as VerificationStatus,
      authorityReferenceId: authorityRef,
      claims: Object.entries(claims).map(([k, v]) => ({
        claimName: k,
        documentExtractedValue: v,
        authorityReturnedValue: v,
        isMatched: input.verifiedStatus === 'VERIFIED',
        varianceNote: input.verifiedStatus !== 'VERIFIED' ? input.reason : 'Manually attested by officer',
      })),
      rawAuthorityResponse: {
        attestationType: 'OFFICER_MANUAL_REVIEW_FALLBACK',
        reason: input.reason,
        officerId: officerUserId,
      },
      failureReason: input.verifiedStatus !== 'VERIFIED' ? input.reason : undefined,
      verifiedAt: new Date(),
    });

    document.verificationStatus = input.verifiedStatus as VerificationStatus;
    document.verificationResultId = verificationResult._id;
    if (input.verifiedStatus === 'VERIFIED') {
      document.status = DocumentStatus.VERIFIED;
    } else if (input.verifiedStatus === 'NOT_VERIFIED') {
      document.status = DocumentStatus.VERIFICATION_MISMATCH;
    }
    await document.save();

    await auditService.createEntry({
      action: AuditAction.VERIFICATION_MANUAL_FALLBACK,
      actor: new mongoose.Types.ObjectId(officerUserId),
      actorRole: officerRole,
      resourceType: 'document',
      resourceId: document._id.toString(),
      metadata: {
        requestId: verificationRequest._id.toString(),
        resultId: verificationResult._id.toString(),
        status: input.verifiedStatus,
        reason: input.reason,
      },
    });

    return {
      adapterIdentifier: 'MANUAL_OFFICER_ATTESTATION',
      authorityName: 'Authorised Officer Manual Attestation',
      isSimulatedData: false,
      status: input.verifiedStatus as VerificationStatus,
      authenticityConfirmed: input.verifiedStatus === 'VERIFIED',
      authorityReferenceId: authorityRef,
      claims: verificationResult.claims,
      rawResponsePayload: verificationResult.rawAuthorityResponse,
      failureReason: input.verifiedStatus !== 'VERIFIED' ? input.reason : undefined,
      verifiedAt: (verificationResult.verifiedAt ? new Date(verificationResult.verifiedAt) : new Date()).toISOString(),
    };
  }

  /**
   * Retrieves the current verification result and latest status for a document.
   */
  async getVerificationStatus(
    documentIdentifier: string,
    userId: string,
    userRole: UserRole
  ): Promise<{
    documentId: string;
    publicId: string;
    verificationStatus: VerificationStatus | 'UNVERIFIED';
    result?: VerificationAdapterResult;
  }> {
    const document = await this.resolveAndAuthorizeDocument(documentIdentifier, userId, userRole);

    let result = null;
    if (document.verificationResultId) {
      result = await VerificationResultModel.findById(document.verificationResultId);
    }
    if (!result) {
      result = await VerificationResultModel.findOne({ documentId: document._id }).sort({ verifiedAt: -1 });
    }

    return {
      documentId: document._id.toString(),
      publicId: document.publicId,
      verificationStatus: (document.verificationStatus as any) || (result?.status ?? 'UNVERIFIED'),
      result: result
        ? {
            adapterIdentifier: result.adapterIdentifier,
            authorityName: result.authorityName,
            isSimulatedData: result.isSimulatedData,
            status: result.status,
            authenticityConfirmed: result.authenticityConfirmed,
            authorityReferenceId: result.authorityReferenceId,
            claims: result.claims,
            rawResponsePayload: result.rawAuthorityResponse,
            responseSignatureHash: result.responseSignatureHash,
            failureReason: result.failureReason,
            verifiedAt: result.verifiedAt.toISOString(),
          }
        : undefined,
    };
  }

  /**
   * Retrieves the full verification attempt history for a document.
   */
  async getVerificationHistory(
    documentIdentifier: string,
    userId: string,
    userRole: UserRole
  ): Promise<VerificationRequestItem[]> {
    const document = await this.resolveAndAuthorizeDocument(documentIdentifier, userId, userRole);

    const requests = await VerificationRequestModel.find({ documentId: document._id })
      .sort({ createdAt: -1 })
      .limit(20);

    const results = await VerificationResultModel.find({
      verificationRequestId: { $in: requests.map((r: any) => r._id) },
    });

    const resultMap = new Map<string, IVerificationResult>();
    for (const res of results) {
      resultMap.set(res.verificationRequestId.toString(), res as IVerificationResult);
    }

    return requests.map((req: any) => {
      const res = resultMap.get(req._id.toString());
      return {
        id: req._id.toString(),
        documentId: req.documentId.toString(),
        studentId: req.studentId.toString(),
        adapterIdentifier: req.adapterIdentifier,
        isSimulatedProvider: req.isSimulatedProvider,
        requestPayload: req.requestPayload,
        status: req.status,
        initiatedByUserId: req.initiatedByUserId.toString(),
        dispatchedAt: req.dispatchedAt.toISOString(),
        respondedAt: req.respondedAt ? req.respondedAt.toISOString() : undefined,
        result: res
          ? {
              adapterIdentifier: res.adapterIdentifier,
              authorityName: res.authorityName,
              isSimulatedData: res.isSimulatedData,
              status: res.status,
              authenticityConfirmed: res.authenticityConfirmed,
              authorityReferenceId: res.authorityReferenceId,
              claims: res.claims,
              rawResponsePayload: res.rawAuthorityResponse,
              responseSignatureHash: res.responseSignatureHash,
              failureReason: res.failureReason,
              verifiedAt: res.verifiedAt.toISOString(),
            }
          : undefined,
      };
    });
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

    // Role check: Students can only view their own documents
    if (userRole === UserRole.STUDENT && document.owner.toString() !== userId) {
      throw AppError.forbidden(
        'You are not authorized to access verification details for this document',
        'FORBIDDEN_DOCUMENT_ACCESS'
      );
    }

    return document;
  }
}

export const verificationService = new VerificationService();
