import mongoose, { Schema, type Document as MongooseDocument } from 'mongoose';
import {
  DocumentCategory,
  ExtractionReviewReason,
  type ExtractedField,
  type ExtractionValidationWarning,
  type OcrBoundingBox,
} from '@certischolar/shared';

export interface IExtractionFieldCorrection {
  fieldName: string;
  previousValue: unknown;
  correctedValue: unknown;
  justification: string;
  correctedBy: mongoose.Types.ObjectId;
  correctedAt: Date;
}

export interface IExtractionResult extends MongooseDocument {
  _id: mongoose.Types.ObjectId;
  documentId: mongoose.Types.ObjectId;
  publicDocumentId: string;
  ocrResultId: mongoose.Types.ObjectId;
  classificationResultId?: mongoose.Types.ObjectId;
  extractionProfileId: string;
  detectedCategory: DocumentCategory;
  fields: ExtractedField[];
  corrections: IExtractionFieldCorrection[];
  overallConfidence: number;
  lowConfidenceCount: number;
  missingRequiredCount: number;
  validationWarnings: ExtractionValidationWarning[];
  requiresReview: boolean;
  reviewReason?: ExtractionReviewReason;
  extractorVersion: string;
  disclaimer: string;
  createdAt: Date;
  updatedAt: Date;
}

const BoundingBoxSchema = new Schema<OcrBoundingBox>(
  {
    x: { type: Number, required: true },
    y: { type: Number, required: true },
    width: { type: Number, required: true },
    height: { type: Number, required: true },
  },
  { _id: false }
);

const ExtractedFieldSchema = new Schema<ExtractedField>(
  {
    fieldName: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    value: { type: Schema.Types.Mixed },
    rawValue: { type: String, default: '' },
    dataType: {
      type: String,
      enum: ['string', 'number', 'date', 'currency', 'percentage', 'array'],
      required: true,
    },
    confidence: { type: Number, required: true, min: 0.0, max: 1.0 },
    isLowConfidence: { type: Boolean, required: true, default: false },
    confidenceThreshold: { type: Number, required: true, min: 0.0, max: 1.0 },
    pageNumber: { type: Number, required: true, default: 1 },
    bbox: { type: BoundingBoxSchema },
    sourceEvidence: { type: String },
    validationStatus: {
      type: String,
      enum: ['valid', 'warning', 'invalid'],
      default: 'valid',
    },
    validationMessage: { type: String },
  },
  { _id: false }
);

const ExtractionValidationWarningSchema = new Schema<ExtractionValidationWarning>(
  {
    fieldName: { type: String, required: true },
    ruleName: { type: String, required: true },
    message: { type: String, required: true },
    severity: { type: String, enum: ['warning', 'error'], default: 'warning' },
  },
  { _id: false }
);

export const ExtractionResultSchema = new Schema<IExtractionResult>(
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
    },
    ocrResultId: {
      type: Schema.Types.ObjectId,
      ref: 'OcrResult',
      required: true,
    },
    classificationResultId: {
      type: Schema.Types.ObjectId,
      ref: 'ClassificationResult',
    },
    extractionProfileId: {
      type: String,
      required: true,
      index: true,
    },
    detectedCategory: {
      type: String,
      enum: Object.values(DocumentCategory),
      required: true,
      index: true,
    },
    fields: {
      type: [ExtractedFieldSchema],
      default: [],
    },
    corrections: {
      type: [
        new Schema<IExtractionFieldCorrection>(
          {
            fieldName: { type: String, required: true },
            previousValue: { type: Schema.Types.Mixed },
            correctedValue: { type: Schema.Types.Mixed },
            justification: { type: String, required: true },
            correctedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
            correctedAt: { type: Date, default: Date.now },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    overallConfidence: {
      type: Number,
      required: true,
      min: 0.0,
      max: 1.0,
    },
    lowConfidenceCount: {
      type: Number,
      default: 0,
    },
    missingRequiredCount: {
      type: Number,
      default: 0,
    },
    validationWarnings: {
      type: [ExtractionValidationWarningSchema],
      default: [],
    },
    requiresReview: {
      type: Boolean,
      default: false,
      index: true,
    },
    reviewReason: {
      type: String,
      enum: Object.values(ExtractionReviewReason),
    },
    extractorVersion: {
      type: String,
      default: '1.0.0',
    },
    disclaimer: {
      type: String,
      default:
        'OCR and internal consistency checks do not prove document authenticity. Authenticity can only come from an authorised issuing authority or trusted credential source.',
    },
  },
  {
    timestamps: true,
    collection: 'extraction_results',
  }
);

// Compound indexes
ExtractionResultSchema.index({ documentId: 1, createdAt: -1 });
ExtractionResultSchema.index({ publicDocumentId: 1 });
ExtractionResultSchema.index({ detectedCategory: 1, requiresReview: 1 });

export const ExtractionResultModel =
  (mongoose.models.ExtractionResult as mongoose.Model<IExtractionResult>) ||
  mongoose.model<IExtractionResult>('ExtractionResult', ExtractionResultSchema);

export const ExtractionResult = ExtractionResultModel;
