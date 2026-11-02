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
import { logger } from '../../config/logger.js';

export class DigiLockerNadAdapter implements IVerificationAdapter {
  private readonly identifier = 'DIGILOCKER_NAD';
  private readonly name = 'DigiLocker National Academic Depository';
  private readonly authorityName = 'DigiLocker NAD (National Academic Depository)';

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
    return [DocumentCategory.ACADEMIC_MARKSHEET, DocumentCategory.IDENTITY_DOCUMENT];
  }

  isSimulated(): boolean {
    return false;
  }

  isAvailable(): boolean {
    return Boolean(
      process.env.DIGILOCKER_CLIENT_ID &&
      process.env.DIGILOCKER_CLIENT_SECRET &&
      process.env.DIGILOCKER_API_ENDPOINT
    );
  }

  async verifyDocument(
    category: DocumentCategory,
    identityPayload: VerificationIdentityPayload,
    authoritativeClaims: Record<string, unknown>
  ): Promise<VerificationAdapterResult> {
    if (!this.isAvailable()) {
      logger.warn('DigiLocker NAD adapter invoked without active provider credentials.');
      return {
        adapterIdentifier: this.identifier,
        authorityName: this.authorityName,
        isSimulatedData: false,
        status: VerificationStatus.UNAVAILABLE,
        authenticityConfirmed: false,
        claims: [],
        rawResponsePayload: {
          error: 'PROVIDER_CREDENTIALS_UNAVAILABLE',
          message: 'DigiLocker API credentials not configured in current environment.',
        },
        failureReason: 'External DigiLocker NAD verification gateway credentials not configured.',
        verifiedAt: new Date().toISOString(),
      };
    }

    try {
      const endpoint = `${process.env.DIGILOCKER_API_ENDPOINT}/v2/pull/document`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-DigiLocker-ClientId': process.env.DIGILOCKER_CLIENT_ID || '',
          'X-DigiLocker-ApiKey': process.env.DIGILOCKER_CLIENT_SECRET || '',
        },
        body: JSON.stringify({
          docType: category === DocumentCategory.ACADEMIC_MARKSHEET ? 'DEGREE_CERTIFICATE' : 'AADHAAR',
          parameters: {
            rollNo: identityPayload.rollNumber,
            year: identityPayload.registrationYear,
            candidateName: identityPayload.candidateName,
          },
        }),
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) {
        return {
          adapterIdentifier: this.identifier,
          authorityName: this.authorityName,
          isSimulatedData: false,
          status: VerificationStatus.ERROR,
          authenticityConfirmed: false,
          claims: [],
          rawResponsePayload: { httpStatus: response.status, statusText: response.statusText },
          failureReason: `DigiLocker NAD API returned HTTP ${response.status}: ${response.statusText}`,
          verifiedAt: new Date().toISOString(),
        };
      }

      const body = (await response.json()) as any;
      const authorityRefId = body.transactionId || body.docRefId;

      const claims: AuthorityVerificationClaim[] = [];
      const returnedCandidateName = body.data?.candidateName || '';
      claims.push({
        claimName: 'candidate_name',
        documentExtractedValue: authoritativeClaims['candidate_name'],
        authorityReturnedValue: returnedCandidateName,
        isMatched:
          String(authoritativeClaims['candidate_name']).trim().toLowerCase() ===
          returnedCandidateName.trim().toLowerCase(),
      });

      const authenticityConfirmed = body.data?.verified === true && claims.every((c) => c.isMatched);

      return {
        adapterIdentifier: this.identifier,
        authorityName: this.authorityName,
        isSimulatedData: false,
        status: authenticityConfirmed ? VerificationStatus.VERIFIED : VerificationStatus.NOT_VERIFIED,
        authenticityConfirmed,
        authorityReferenceId: authorityRefId,
        claims,
        rawResponsePayload: body,
        responseSignatureHash: body.signatureHash,
        verifiedAt: new Date().toISOString(),
      };
    } catch (error: any) {
      logger.error('DigiLocker NAD verification execution error:', { error: error.message });
      return {
        adapterIdentifier: this.identifier,
        authorityName: this.authorityName,
        isSimulatedData: false,
        status: VerificationStatus.ERROR,
        authenticityConfirmed: false,
        claims: [],
        rawResponsePayload: { error: error.message },
        failureReason: `Network or protocol error reaching DigiLocker NAD: ${error.message}`,
        verifiedAt: new Date().toISOString(),
      };
    }
  }
}
