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

export class StateRevenueAdapter implements IVerificationAdapter {
  private readonly identifier = 'STATE_REVENUE';
  private readonly name = 'State Revenue Department e-District Portal';
  private readonly authorityName = 'State Revenue Department Tahsildar Registry';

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
    return [DocumentCategory.INCOME_CERTIFICATE];
  }

  isSimulated(): boolean {
    return false;
  }

  isAvailable(): boolean {
    return Boolean(process.env.REVENUE_PORTAL_API_KEY && process.env.REVENUE_PORTAL_ENDPOINT);
  }

  async verifyDocument(
    _category: DocumentCategory,
    identityPayload: VerificationIdentityPayload,
    authoritativeClaims: Record<string, unknown>
  ): Promise<VerificationAdapterResult> {
    if (!this.isAvailable()) {
      logger.info('State Revenue adapter invoked without configured credentials.');
      return {
        adapterIdentifier: this.identifier,
        authorityName: this.authorityName,
        isSimulatedData: false,
        status: VerificationStatus.UNAVAILABLE,
        authenticityConfirmed: false,
        claims: [],
        rawResponsePayload: {
          error: 'PROVIDER_CREDENTIALS_UNAVAILABLE',
          message: 'State Revenue Department verification gateway credentials not configured.',
        },
        failureReason: 'State Revenue API endpoint credentials not configured.',
        verifiedAt: new Date().toISOString(),
      };
    }

    try {
      const endpoint = `${process.env.REVENUE_PORTAL_ENDPOINT}/certificates/verify`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.REVENUE_PORTAL_API_KEY}`,
        },
        body: JSON.stringify({
          certificateNumber: identityPayload.certificateNumber,
          district: identityPayload.issuerCode,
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
          failureReason: `State Revenue API returned status ${response.status}`,
          verifiedAt: new Date().toISOString(),
        };
      }

      const body = (await response.json()) as any;
      const claims: AuthorityVerificationClaim[] = [];

      claims.push({
        claimName: 'annual_income',
        documentExtractedValue: authoritativeClaims['annual_income'],
        authorityReturnedValue: body.annualIncome,
        isMatched: Number(authoritativeClaims['annual_income']) === Number(body.annualIncome),
      });

      const authenticityConfirmed = body.valid === true && claims.every((c) => c.isMatched);

      return {
        adapterIdentifier: this.identifier,
        authorityName: this.authorityName,
        isSimulatedData: false,
        status: authenticityConfirmed ? VerificationStatus.VERIFIED : VerificationStatus.NOT_VERIFIED,
        authenticityConfirmed,
        authorityReferenceId: body.acknowledgementNumber,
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
        failureReason: `Failed connecting to State Revenue Portal: ${error.message}`,
        verifiedAt: new Date().toISOString(),
      };
    }
  }
}
