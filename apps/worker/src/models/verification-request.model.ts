import mongoose, { Schema, type Document as MongooseDocument } from 'mongoose';

export interface IVerificationRequest extends MongooseDocument {
  _id: mongoose.Types.ObjectId;
  documentId: mongoose.Types.ObjectId;
  studentId: mongoose.Types.ObjectId;
  adapterIdentifier: string;
  isSimulatedProvider: boolean;
  requestPayload: Record<string, unknown>;
  status: 'PENDING' | 'IN_PROGRESS' | 'SUCCESS' | 'FAILED' | 'REJECTED';
  initiatedByUserId: mongoose.Types.ObjectId;
  dispatchedAt: Date;
  respondedAt?: Date;
  errorMessage?: string;
  retryCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export const VerificationRequestSchema = new Schema<IVerificationRequest>(
  {
    documentId: {
      type: Schema.Types.ObjectId,
      ref: 'Document',
      required: true,
      index: true,
    },
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    adapterIdentifier: {
      type: String,
      required: true,
      index: true,
    },
    isSimulatedProvider: {
      type: Boolean,
      required: true,
      default: false,
    },
    requestPayload: {
      type: Schema.Types.Mixed,
      required: true,
    },
    status: {
      type: String,
      enum: ['PENDING', 'IN_PROGRESS', 'SUCCESS', 'FAILED', 'REJECTED'],
      default: 'PENDING',
      index: true,
    },
    initiatedByUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    dispatchedAt: {
      type: Date,
      default: Date.now,
    },
    respondedAt: {
      type: Date,
    },
    errorMessage: {
      type: String,
    },
    retryCount: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
    collection: 'verification_requests',
  }
);

VerificationRequestSchema.index({ documentId: 1, createdAt: -1 });

export const VerificationRequestModel =
  (mongoose.models.VerificationRequest as mongoose.Model<IVerificationRequest>) ||
  mongoose.model<IVerificationRequest>('VerificationRequest', VerificationRequestSchema);
