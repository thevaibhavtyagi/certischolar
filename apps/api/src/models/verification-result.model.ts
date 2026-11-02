import mongoose, { Schema, type Document as MongooseDocument } from 'mongoose';
import { VerificationStatus, type AuthorityVerificationClaim } from '@certischolar/shared';

export interface IVerificationResult extends MongooseDocument {
  _id: mongoose.Types.ObjectId;
  verificationRequestId: mongoose.Types.ObjectId;
  documentId: mongoose.Types.ObjectId;
  authorityName: string;
  adapterIdentifier: string;
  isSimulatedData: boolean;
  authenticityConfirmed: boolean;
  status: VerificationStatus;
  authorityReferenceId?: string;
  claims: AuthorityVerificationClaim[];
  rawAuthorityResponse: Record<string, unknown>;
  responseSignatureHash?: string;
  failureReason?: string;
  verifiedAt: Date;
}

const AuthorityVerificationClaimSchema = new Schema<AuthorityVerificationClaim>(
  {
    claimName: { type: String, required: true },
    documentExtractedValue: { type: Schema.Types.Mixed },
    authorityReturnedValue: { type: Schema.Types.Mixed },
    isMatched: { type: Boolean, required: true },
    varianceNote: { type: String },
  },
  { _id: false }
);

export const VerificationResultSchema = new Schema<IVerificationResult>(
  {
    verificationRequestId: {
      type: Schema.Types.ObjectId,
      ref: 'VerificationRequest',
      required: true,
      unique: true,
      index: true,
    },
    documentId: {
      type: Schema.Types.ObjectId,
      ref: 'Document',
      required: true,
      index: true,
    },
    authorityName: {
      type: String,
      required: true,
    },
    adapterIdentifier: {
      type: String,
      required: true,
      index: true,
    },
    isSimulatedData: {
      type: Boolean,
      required: true,
      default: false,
    },
    authenticityConfirmed: {
      type: Boolean,
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(VerificationStatus),
      required: true,
      index: true,
    },
    authorityReferenceId: {
      type: String,
      index: true,
    },
    claims: {
      type: [AuthorityVerificationClaimSchema],
      default: [],
    },
    rawAuthorityResponse: {
      type: Schema.Types.Mixed,
      required: true,
    },
    responseSignatureHash: {
      type: String,
    },
    failureReason: {
      type: String,
    },
    verifiedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: false,
    collection: 'verification_results',
  }
);

VerificationResultSchema.index({ documentId: 1, verifiedAt: -1 });

export const VerificationResultModel =
  (mongoose.models.VerificationResult as mongoose.Model<IVerificationResult>) ||
  mongoose.model<IVerificationResult>('VerificationResult', VerificationResultSchema);
