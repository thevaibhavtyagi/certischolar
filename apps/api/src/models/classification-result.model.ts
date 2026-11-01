import mongoose, { Schema, type Document as MongooseDocument } from 'mongoose';
import {
  DocumentCategory,
  DocumentType,
  ClassificationReviewReason,
  type ClassificationEvidenceSignal,
  type AlternativePrediction,
} from '@certischolar/shared';

export interface IManualClassificationOverride {
  overriddenBy: mongoose.Types.ObjectId;
  overriddenAt: Date;
  previousCategory: DocumentCategory;
  newCategory: DocumentCategory;
  reason: string;
}

export interface IClassificationResult extends MongooseDocument {
  _id: mongoose.Types.ObjectId;
  documentId: mongoose.Types.ObjectId;
  publicDocumentId: string;
  ocrResultId: mongoose.Types.ObjectId;
  detectedCategory: DocumentCategory;
  detectedSubcategory?: string;
  declaredCategory: DocumentType;
  confidence: number; // 0.0 to 1.0
  mismatchDetected: boolean;
  requiresReview: boolean;
  reviewReason?: ClassificationReviewReason;
  extractionProfileId: string;
  matchedSignals: ClassificationEvidenceSignal[];
  alternativePredictions: AlternativePrediction[];
  classifierVersion: string;
  manualOverride?: IManualClassificationOverride;
  createdAt: Date;
  updatedAt: Date;
}

const ClassificationEvidenceSignalSchema = new Schema<ClassificationEvidenceSignal>(
  {
    term: { type: String, required: true },
    weight: { type: Number, required: true },
    page: { type: Number, required: true },
    zone: { type: String, enum: ['header', 'body', 'footer'], default: 'body' },
    count: { type: Number, default: 1 },
  },
  { _id: false }
);

const AlternativePredictionSchema = new Schema<AlternativePrediction>(
  {
    category: { type: String, enum: Object.values(DocumentCategory), required: true },
    confidence: { type: Number, required: true, min: 0.0, max: 1.0 },
    reason: { type: String },
  },
  { _id: false }
);

const ManualOverrideSchema = new Schema<IManualClassificationOverride>(
  {
    overriddenBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    overriddenAt: { type: Date, default: Date.now },
    previousCategory: { type: String, enum: Object.values(DocumentCategory), required: true },
    newCategory: { type: String, enum: Object.values(DocumentCategory), required: true },
    reason: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const ClassificationResultSchema = new Schema<IClassificationResult>(
  {
    documentId: {
      type: Schema.Types.ObjectId,
      ref: 'Document',
      required: true,
      unique: true,
      index: true,
    },
    publicDocumentId: {
      type: String,
      required: true,
      index: true,
    },
    ocrResultId: {
      type: Schema.Types.ObjectId,
      ref: 'OcrResult',
      required: true,
    },
    detectedCategory: {
      type: String,
      enum: Object.values(DocumentCategory),
      required: true,
      index: true,
    },
    detectedSubcategory: {
      type: String,
      trim: true,
    },
    declaredCategory: {
      type: String,
      enum: Object.values(DocumentType),
      required: true,
    },
    confidence: {
      type: Number,
      required: true,
      min: 0.0,
      max: 1.0,
    },
    mismatchDetected: {
      type: Boolean,
      default: false,
      index: true,
    },
    requiresReview: {
      type: Boolean,
      default: false,
      index: true,
    },
    reviewReason: {
      type: String,
      enum: Object.values(ClassificationReviewReason),
    },
    extractionProfileId: {
      type: String,
      required: true,
      index: true,
    },
    matchedSignals: {
      type: [ClassificationEvidenceSignalSchema],
      default: [],
    },
    alternativePredictions: {
      type: [AlternativePredictionSchema],
      default: [],
    },
    classifierVersion: {
      type: String,
      default: '1.0.0',
    },
    manualOverride: {
      type: ManualOverrideSchema,
    },
  },
  {
    timestamps: true,
    collection: 'classification_results',
  }
);

ClassificationResultSchema.index({ detectedCategory: 1, confidence: -1 });
ClassificationResultSchema.index({ requiresReview: 1, createdAt: -1 });

export const ClassificationResultModel =
  (mongoose.models.ClassificationResult as mongoose.Model<IClassificationResult>) ||
  mongoose.model<IClassificationResult>('ClassificationResult', ClassificationResultSchema);
