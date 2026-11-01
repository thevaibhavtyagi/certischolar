import mongoose, { Schema, type Document as MongooseDocument } from 'mongoose';
import type { OcrPage } from '@certischolar/shared';

export interface IOcrResult extends MongooseDocument {
  _id: mongoose.Types.ObjectId;
  documentId: mongoose.Types.ObjectId;
  publicDocumentId: string;
  provider: string;
  executionTimeMs: number;
  total_pages: number;
  full_text: string;
  average_confidence?: number | null;
  pages: OcrPage[];
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const BoundingBoxSchema = new Schema(
  {
    x: { type: Number, required: true },
    y: { type: Number, required: true },
    width: { type: Number, required: true },
    height: { type: Number, required: true },
  },
  { _id: false }
);

const WordTokenSchema = new Schema(
  {
    text: { type: String, required: true },
    confidence: { type: Number, default: null },
    bbox: { type: BoundingBoxSchema, required: true },
  },
  { _id: false }
);

const LineSchema = new Schema(
  {
    text: { type: String, required: true },
    confidence: { type: Number, default: null },
    bbox: { type: BoundingBoxSchema, required: true },
    words: { type: [WordTokenSchema], default: [] },
  },
  { _id: false }
);

const PageSchema = new Schema(
  {
    page_number: { type: Number, required: true },
    width: { type: Number, required: true },
    height: { type: Number, required: true },
    text: { type: String, required: true },
    lines: { type: [LineSchema], default: [] },
  },
  { _id: false }
);

export const OcrResultSchema = new Schema<IOcrResult>(
  {
    documentId: {
      type: Schema.Types.ObjectId,
      ref: 'Document',
      required: true,
    },
    publicDocumentId: {
      type: String,
      required: true,
    },
    provider: {
      type: String,
      required: true,
    },
    executionTimeMs: {
      type: Number,
      required: true,
    },
    total_pages: {
      type: Number,
      required: true,
    },
    full_text: {
      type: String,
      required: true,
    },
    average_confidence: {
      type: Number,
      default: null,
    },
    pages: {
      type: [PageSchema],
      default: [],
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
    collection: 'ocr_results',
  }
);

// Indexes
OcrResultSchema.index({ documentId: 1 }, { unique: true });
OcrResultSchema.index({ publicDocumentId: 1 });
OcrResultSchema.index({ createdAt: -1 });

export const OcrResultModel =
  (mongoose.models.OcrResult as mongoose.Model<IOcrResult>) ||
  mongoose.model<IOcrResult>('OcrResult', OcrResultSchema);
