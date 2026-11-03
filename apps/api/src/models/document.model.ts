import mongoose, { Schema, type Document as MongooseDocument } from 'mongoose';
import {
  DocumentStatus,
  DocumentType,
  ScanResult,
  DocumentCategory,
  ClassificationReviewReason,
  ExtractionReviewReason,
  VerificationStatus,
} from '@certischolar/shared';

export interface IProcessingHistory {
  status: DocumentStatus;
  timestamp: Date;
  actor: string;
  details?: string | Record<string, unknown>;
}

export interface IScanResultData {
  result: ScanResult;
  scannedAt: Date;
  provider: string;
  virusName?: string;
  error?: string;
  details?: string;
}

export interface IRetentionInfo {
  retainUntil?: Date;
  policy?: string;
}

export interface IDocument extends MongooseDocument {
  _id: mongoose.Types.ObjectId;
  publicId: string;
  owner: mongoose.Types.ObjectId;
  originalFilename: string;
  sanitizedFilename: string;
  mimeType: string;
  fileSize: number;
  checksum: string;
  documentType: DocumentType;
  detectedCategory?: DocumentCategory;
  extractionProfileId?: string;
  classificationReviewReason?: ClassificationReviewReason;
  extractionResultId?: mongoose.Types.ObjectId;
  extractionReviewReason?: ExtractionReviewReason;
  reviewDecision?: 'approved' | 'rejected' | 'returned_for_correction';
  reviewedBy?: mongoose.Types.ObjectId;
  reviewedAt?: Date;
  reviewRemarks?: string;
  returnInstructions?: string;
  fieldCorrectionsCount?: number;
  isResubmissionAllowed?: boolean;
  academicCalculationId?: mongoose.Types.ObjectId;
  verificationStatus?: VerificationStatus;
  verificationResultId?: mongoose.Types.ObjectId;
  description?: string;
  status: DocumentStatus;
  storageKey?: string;
  quarantineKey?: string;
  scanResult?: IScanResultData;
  retentionInfo?: IRetentionInfo;
  processingHistory: IProcessingHistory[];
  createdAt: Date;
  updatedAt: Date;
}

export type DocumentDocument = IDocument;

const ProcessingHistorySchema = new Schema<IProcessingHistory>(
  {
    status: { type: String, enum: Object.values(DocumentStatus), required: true },
    timestamp: { type: Date, default: Date.now },
    actor: { type: String, default: 'SYSTEM' },
    details: { type: Schema.Types.Mixed },
  },
  { _id: false }
);

const ScanResultSchema = new Schema<IScanResultData>(
  {
    result: { type: String, enum: Object.values(ScanResult), required: true },
    scannedAt: { type: Date, default: Date.now },
    provider: { type: String, required: true },
    virusName: { type: String },
    error: { type: String },
    details: { type: String },
  },
  { _id: false }
);

const RetentionInfoSchema = new Schema<IRetentionInfo>(
  {
    retainUntil: { type: Date },
    policy: { type: String, default: 'standard_retention' },
  },
  { _id: false }
);

export const DocumentSchema = new Schema<IDocument>(
  {
    publicId: { type: String, required: true, unique: true, index: true },
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    originalFilename: { type: String, required: true },
    sanitizedFilename: { type: String, required: true },
    mimeType: { type: String, required: true },
    fileSize: { type: Number, required: true },
    checksum: { type: String, required: true },
    documentType: {
      type: String,
      enum: Object.values(DocumentType),
      required: true,
      index: true,
    },
    description: { type: String },
    status: {
      type: String,
      enum: Object.values(DocumentStatus),
      default: DocumentStatus.UPLOADED,
      required: true,
      index: true,
    },
    detectedCategory: {
      type: String,
      enum: Object.values(DocumentCategory),
    },
    extractionProfileId: {
      type: String,
      trim: true,
    },
    classificationReviewReason: {
      type: String,
      enum: Object.values(ClassificationReviewReason),
    },
    extractionResultId: {
      type: Schema.Types.ObjectId,
      ref: 'ExtractionResult',
    },
    extractionReviewReason: {
      type: String,
      enum: Object.values(ExtractionReviewReason),
    },
    reviewDecision: {
      type: String,
      enum: ['approved', 'rejected', 'returned_for_correction'],
      index: true,
    },
    reviewedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    reviewedAt: {
      type: Date,
    },
    reviewRemarks: {
      type: String,
      trim: true,
    },
    returnInstructions: {
      type: String,
      trim: true,
    },
    fieldCorrectionsCount: {
      type: Number,
      default: 0,
    },
    isResubmissionAllowed: {
      type: Boolean,
      default: false,
    },
    academicCalculationId: {
      type: Schema.Types.ObjectId,
      ref: 'AcademicCalculation',
    },
    verificationStatus: {
      type: String,
      enum: Object.values(VerificationStatus),
      index: true,
    },
    verificationResultId: {
      type: Schema.Types.ObjectId,
      ref: 'VerificationResult',
      index: true,
    },
    storageKey: { type: String },
    quarantineKey: { type: String },
    scanResult: { type: ScanResultSchema },
    retentionInfo: { type: RetentionInfoSchema },
    processingHistory: { type: [ProcessingHistorySchema], default: [] },
  },
  {
    timestamps: true,
    collection: 'documents',
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: Record<string, unknown>) => {
        if (ret._id) {
          ret.id = ret._id.toString();
        }
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      virtuals: true,
      transform: (_doc, ret: Record<string, unknown>) => {
        if (ret._id) {
          ret.id = ret._id.toString();
        }
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Indexes
DocumentSchema.index({ owner: 1, status: 1 });
DocumentSchema.index({ checksum: 1 });
DocumentSchema.index({ createdAt: -1 });
DocumentSchema.index({ owner: 1, createdAt: -1 });

// Pre-save middleware to add processing history entry on status change
DocumentSchema.pre('save', function (next) {
  if (this.isModified('status') || this.processingHistory.length === 0) {
    const actor = (this as unknown as { _currentActor?: string })._currentActor || 'system';
    const details =
      (this as unknown as { _statusChangeReason?: string })._statusChangeReason ||
      `Document status transitioned to ${this.status}`;

    this.processingHistory.push({
      status: this.status,
      timestamp: new Date(),
      actor,
      details,
    });
  }
  next();
});

export const DocumentModel =
  (mongoose.models.Document as mongoose.Model<IDocument>) ||
  mongoose.model<IDocument>('Document', DocumentSchema);
