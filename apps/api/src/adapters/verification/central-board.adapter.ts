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

export class CentralBoardAdapter implements IVerificationAdapter {
  private readonly identifier = 'CENTRAL_BOARD_CBSE';
  private readonly name = 'Central Board of Secondary Education (CBSE) Registry';
  private readonly authorityName = 'CBSE Examination Authority Records';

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
    return [DocumentCategory.ACADEMIC_MARKSHEET];
  }

  isSimulated(): boolean {
    return false;
  }

  isAvailable(): boolean {
    return Boolean(process.env.CBSE_API_KEY && process.env.CBSE_API_ENDPOINT);
  }

  async verifyDocument(
    _category: DocumentCategory,
    identityPayload: VerificationIdentityPayload,
    authoritativeClaims: Record<string, unknown>
  ): Promise<VerificationAdapterResult> {
    if (!this.isAvailable()) {
      logger.info('CBSE Central Board adapter invoked in unconfigured environment.');
      return {
        adapterIdentifier: this.identifier,
        authorityName: this.authorityName,
        isSimulatedData: false,
        status: VerificationStatus.UNAVAILABLE,
        authenticityConfirmed: false,
        claims: [],
        rawResponsePayload: {
          error: 'PROVIDER_CREDENTIALS_UNAVAILABLE',
          message: 'CBSE Examination Registry API credentials not configured in environment.',
        },
        failureReason: 'CBSE API endpoint credentials not configured.',
        verifiedAt: new Date().toISOString(),
      };
    }

    try {
      const endpoint = `${process.env.CBSE_API_ENDPOINT}/records/verify`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.CBSE_API_KEY}`,
        },
        body: JSON.stringify({
          rollNumber: identityPayload.rollNumber,
          year: identityPayload.registrationYear,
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
          rawResponsePayload: { httpStatus: response.status },
          failureReason: `CBSE API returned status ${response.status}`,
          verifiedAt: new Date().toISOString(),
        };
      }

      const body = (await response.json()) as any;
      const claims: AuthorityVerificationClaim[] = [];

      const docName = String(authoritativeClaims['candidate_name'] || '').trim().toLowerCase();
      const authName = String(body.candidateName || '').trim().toLowerCase();
      claims.push({
        claimName: 'candidate_name',
        documentExtractedValue: authoritativeClaims['candidate_name'],
        authorityReturnedValue: body.candidateName,
        isMatched: docName === authName,
      });

      const authenticityConfirmed = body.verified === true && claims.every((c) => c.isMatched);

      return {
        adapterIdentifier: this.identifier,
        authorityName: this.authorityName,
        isSimulatedData: false,
        status: authenticityConfirmed ? VerificationStatus.VERIFIED : VerificationStatus.NOT_VERIFIED,
        authenticityConfirmed,
        authorityReferenceId: body.verificationToken,
        claims,
        rawResponsePayload: body,
        responseSignatureHash: body.signatureHash,
        verifiedAt: new Date().toISOString(),
      };
    } catch (error: any) {
      return {
        adapterIdentifier: this.identifier,
        authorityName: this.authorityName,
        isSimulatedData: false,
        status: VerificationStatus.ERROR,
        authenticityConfirmed: false,
        claims: [],
        rawResponsePayload: { error: error.message },
        failureReason: `Failed connecting to CBSE Registry: ${error.message}`,
        verifiedAt: new Date().toISOString(),
      };
    }
  }
}
