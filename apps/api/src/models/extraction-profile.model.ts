import mongoose, { Schema, type Document as MongooseDocument } from 'mongoose';
import { DocumentCategory } from '@certischolar/shared';

export interface ITargetField {
  fieldName: string;
  label: string;
  required: boolean;
  dataType: 'string' | 'number' | 'date' | 'currency' | 'percentage';
  confidenceThreshold: number; // e.g. 0.85
}

export interface IValidationRule {
  ruleName: string;
  expression: string;
  description: string;
}

export interface IExtractionProfile extends MongooseDocument {
  _id: mongoose.Types.ObjectId;
  profileId: string;
  name: string;
  documentCategory: DocumentCategory;
  version: string;
  description?: string;
  targetFields: ITargetField[];
  validationRules: IValidationRule[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const TargetFieldSchema = new Schema<ITargetField>(
  {
    fieldName: { type: String, required: true },
    label: { type: String, required: true },
    required: { type: Boolean, default: false },
    dataType: {
      type: String,
      enum: ['string', 'number', 'date', 'currency', 'percentage'],
      default: 'string',
    },
    confidenceThreshold: { type: Number, default: 0.80 },
  },
  { _id: false }
);

const ValidationRuleSchema = new Schema<IValidationRule>(
  {
    ruleName: { type: String, required: true },
    expression: { type: String, required: true },
    description: { type: String, required: true },
  },
  { _id: false }
);

const ExtractionProfileSchema = new Schema<IExtractionProfile>(
  {
    profileId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    documentCategory: {
      type: String,
      enum: Object.values(DocumentCategory),
      required: true,
      index: true,
    },
    version: {
      type: String,
      default: '1.0.0',
    },
    description: {
      type: String,
      trim: true,
    },
    targetFields: {
      type: [TargetFieldSchema],
      default: [],
    },
    validationRules: {
      type: [ValidationRuleSchema],
      default: [],
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
    collection: 'extraction_profiles',
  }
);

export const ExtractionProfileModel =
  (mongoose.models.ExtractionProfile as mongoose.Model<IExtractionProfile>) ||
  mongoose.model<IExtractionProfile>('ExtractionProfile', ExtractionProfileSchema);
