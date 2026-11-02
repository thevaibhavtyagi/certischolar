import crypto from 'node:crypto';
import {
  DocumentCategory,
  VerificationStatus,
  type AuthorityVerificationClaim,
  type VerificationAdapterResult,
} from '@certischolar/shared';
import type {
  IVerificationAdapter,
  VerificationIdentityPayload,
} from './verification-adapter.interface.js';

export class SimulatedVerificationAdapter implements IVerificationAdapter {
  private readonly identifier = 'SIMULATED_PROVIDER';
  private readonly name = 'Simulated National Authority Provider';
  private readonly authorityName = 'Simulated National Credential Depository';

  getIdentifier(): string {
    return this.identifier;
  }

  getName(): string {
    return this.name;
  }

  getTargetAuthority(): string {
    return this.authorityName;
  }

  getSupportedCategories(): DocumentCategory[] {
    return [
      DocumentCategory.ACADEMIC_MARKSHEET,
      DocumentCategory.INCOME_CERTIFICATE,
      DocumentCategory.IDENTITY_DOCUMENT,
    ];
  }

  isSimulated(): boolean {
    return true;
  }

  isAvailable(): boolean {
    // Only available in non-production environments
    return process.env.NODE_ENV !== 'production';
  }

  async verifyDocument(
    category: DocumentCategory,
    identityPayload: VerificationIdentityPayload,
    authoritativeClaims: Record<string, unknown>
  ): Promise<VerificationAdapterResult> {
    // Simulate realistic authority network turnaround (100ms - 250ms)
    await new Promise((resolve) => setTimeout(resolve, 150));

    const claims: AuthorityVerificationClaim[] = [];
    const rawAuthorityResponse: Record<string, unknown> = {};

    const certOrRoll = (identityPayload.rollNumber || identityPayload.certificateNumber || '').toUpperCase();
    const candidateName = (identityPayload.candidateName || authoritativeClaims['candidate_name'] || '').toString();

    // Check for synthetic test triggers in identifiers
    const isExplicitMismatchTrigger =
      certOrRoll.includes('DISCREPANCY') ||
      certOrRoll.includes('MISMATCH') ||
      certOrRoll.includes('TAMPER');

    const authorityRefId = `SIM-${category.toUpperCase().slice(0, 4)}-${Date.now().toString().slice(-6)}`;

    if (category === DocumentCategory.ACADEMIC_MARKSHEET) {
      const docMarks = authoritativeClaims['total_marks_obtained'] ?? authoritativeClaims['marks_obtained'];
      const docMax = authoritativeClaims['maximum_marks'] ?? 500;
      const docPct = authoritativeClaims['percentage'];

      // Authority registry returned values
      const authMarks = isExplicitMismatchTrigger && typeof docMarks === 'number' ? docMarks - 50 : docMarks;
      const authName = candidateName;

      claims.push({
        claimName: 'candidate_name',
        documentExtractedValue: candidateName,
        authorityReturnedValue: authName,
        isMatched: Boolean(candidateName && authName),
      });

      if (docMarks !== undefined) {
        claims.push({
          claimName: 'total_marks_obtained',
          documentExtractedValue: docMarks,
          authorityReturnedValue: authMarks,
          isMatched: !isExplicitMismatchTrigger,
          varianceNote: isExplicitMismatchTrigger ? 'Authority registry records 350 marks vs 400 submitted' : undefined,
        });
      }

      if (docMax !== undefined) {
        claims.push({
          claimName: 'maximum_marks',
          documentExtractedValue: docMax,
          authorityReturnedValue: docMax,
          isMatched: true,
        });
      }

      if (docPct !== undefined) {
        claims.push({
          claimName: 'percentage',
          documentExtractedValue: docPct,
          authorityReturnedValue: isExplicitMismatchTrigger ? 70.0 : docPct,
          isMatched: !isExplicitMismatchTrigger,
        });
      }

      rawAuthorityResponse['boardRegistry'] = 'CBSE National Registry / Central Board Repository';
      rawAuthorityResponse['examinationYear'] = identityPayload.registrationYear || 2026;
      rawAuthorityResponse['recordStatus'] = 'OFFICIAL_RECORD_RETRIEVED';
    } else if (category === DocumentCategory.INCOME_CERTIFICATE) {
      const docIncome = authoritativeClaims['annual_income'] ?? authoritativeClaims['income_amount'];
      const authIncome = isExplicitMismatchTrigger && typeof docIncome === 'number' ? docIncome + 100000 : docIncome;

      claims.push({
        claimName: 'candidate_name',
        documentExtractedValue: candidateName,
        authorityReturnedValue: candidateName,
        isMatched: true,
      });

      if (docIncome !== undefined) {
        claims.push({
          claimName: 'annual_income',
          documentExtractedValue: docIncome,
          authorityReturnedValue: authIncome,
          isMatched: !isExplicitMismatchTrigger,
          varianceNote: isExplicitMismatchTrigger ? 'State Revenue records indicate ₹2,20,000 annual income' : undefined,
        });
      }

      rawAuthorityResponse['issuingDistrict'] = 'State Revenue Department e-District Portal';
      rawAuthorityResponse['certificateStatus'] = 'VALID_ISSUED';
    } else {
      // Identity Document
      claims.push({
        claimName: 'candidate_name',
        documentExtractedValue: candidateName,
        authorityReturnedValue: candidateName,
        isMatched: true,
      });

      rawAuthorityResponse['identityAuthority'] = 'Unique Identification Authority Registry';
      rawAuthorityResponse['identityStatus'] = 'ACTIVE';
    }

    const hasMismatchedClaim = claims.some((c) => !c.isMatched);
    const authenticityConfirmed = !hasMismatchedClaim && !isExplicitMismatchTrigger;

    const status: VerificationStatus = authenticityConfirmed
      ? VerificationStatus.VERIFIED
      : hasMismatchedClaim
      ? VerificationStatus.NOT_VERIFIED
      : VerificationStatus.REQUIRES_MANUAL_REVIEW;

    // Cryptographic response signature hash
    const signatureHash = crypto
      .createHmac('sha256', 'SIMULATED_AUTHORITY_SECRET_SALT')
      .update(JSON.stringify({ claims, authorityRefId }))
      .digest('hex');

    return {
      adapterIdentifier: this.identifier,
      authorityName: this.authorityName,
      isSimulatedData: true,
      status,
      authenticityConfirmed,
      authorityReferenceId: authorityRefId,
      claims,
      rawResponsePayload: {
        ...rawAuthorityResponse,
        simulationNotice: 'SIMULATED TEST DATA - NOT AUTHENTIC',
        simulatedAt: new Date().toISOString(),
      },
      responseSignatureHash: signatureHash,
      failureReason: hasMismatchedClaim ? 'Authority registry claims divergent from document claims' : undefined,
      verifiedAt: new Date().toISOString(),
    };
  }
}
