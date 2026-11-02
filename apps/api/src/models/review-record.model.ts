import mongoose, { Schema, type Document as MongooseDocument } from 'mongoose';
import { UserRole, DocumentStatus, type ReviewDecisionType } from '@certischolar/shared';

export interface IFieldCorrection {
  fieldName: string;
  previousValue: unknown;
  correctedValue: unknown;
  justification: string;
  correctedBy: mongoose.Types.ObjectId;
  correctedAt: Date;
}

export interface IReviewRecord extends MongooseDocument {
  _id: mongoose.Types.ObjectId;
  documentId: mongoose.Types.ObjectId;
  publicDocumentId: string;
  reviewerId: mongoose.Types.ObjectId;
  reviewerRole: UserRole;
  decision: ReviewDecisionType;
  remarks?: string;
  rejectionReason?: string;
  returnInstructions?: string;
  fieldCorrections: IFieldCorrection[];
  statusBeforeReview: DocumentStatus;
  statusAfterReview: DocumentStatus;
  reviewedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const FieldCorrectionSchema = new Schema<IFieldCorrection>(
  {
    fieldName: { type: String, required: true },
    previousValue: { type: Schema.Types.Mixed },
    correctedValue: { type: Schema.Types.Mixed },
    justification: { type: String, required: true },
    correctedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    correctedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

export const ReviewRecordSchema = new Schema<IReviewRecord>(
  {
    documentId: {
      type: Schema.Types.ObjectId,
      ref: 'Document',
      required: true,
      index: true,
    },
    publicDocumentId: {
      type: String,
      required: true,
      index: true,
    },
    reviewerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    reviewerRole: {
      type: String,
      enum: Object.values(UserRole),
      required: true,
    },
    decision: {
      type: String,
      enum: ['approved', 'rejected', 'returned_for_correction'],
      required: true,
      index: true,
    },
    remarks: { type: String, trim: true },
    rejectionReason: { type: String, trim: true },
    returnInstructions: { type: String, trim: true },
    fieldCorrections: { type: [FieldCorrectionSchema], default: [] },
    statusBeforeReview: {
      type: String,
      enum: Object.values(DocumentStatus),
      required: true,
    },
    statusAfterReview: {
      type: String,
      enum: Object.values(DocumentStatus),
      required: true,
    },
    reviewedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: true,
    collection: 'review_records',
  }
);

ReviewRecordSchema.index({ documentId: 1, reviewedAt: -1 });

export const ReviewRecordModel =
  (mongoose.models.ReviewRecord as mongoose.Model<IReviewRecord>) ||
  mongoose.model<IReviewRecord>('ReviewRecord', ReviewRecordSchema);

export const ReviewRecord = ReviewRecordModel;
