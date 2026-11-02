import type {
  DocumentCategory,
  VerificationAdapterResult,
} from '@certischolar/shared';

export interface VerificationIdentityPayload {
  rollNumber?: string;
  certificateNumber?: string;
  registrationYear?: number;
  candidateName?: string;
  dateOfBirth?: string;
  issuerCode?: string;
  incomeAmount?: number;
  identityNumber?: string;
}

export interface IVerificationAdapter {
  /** Machine-readable unique adapter identifier (e.g. 'SIMULATED_PROVIDER', 'DIGILOCKER_NAD') */
  getIdentifier(): string;

  /** Human-readable display name */
  getName(): string;

  /** Issuing authority targeted */
  getTargetAuthority(): string;

  /** Document categories supported by this adapter */
  getSupportedCategories(): DocumentCategory[];

  /** True if this is a synthetic mock adapter; strictly false for genuine authority APIs */
  isSimulated(): boolean;

  /** Checks if the adapter has valid network/credentials configured to process requests */
  isAvailable(): boolean;

  /** Dispatches verification request to the authority */
  verifyDocument(
    category: DocumentCategory,
    identityPayload: VerificationIdentityPayload,
    authoritativeClaims: Record<string, unknown>
  ): Promise<VerificationAdapterResult>;
}
