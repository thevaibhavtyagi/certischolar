import mongoose, { Schema, type Document as MongooseDocument } from 'mongoose';
import {
  DocumentCategory,
  type ScholarshipCriterion,
} from '@certischolar/shared';

export interface IScholarshipDocument extends MongooseDocument {
  _id: mongoose.Types.ObjectId;
  code: string;
  name: string;
  description: string;
  fundingOrganization: string;
  category: string;
  grantAmount: number;
  academicYear: string;
  applicationStartDate: Date;
  applicationEndDate: Date;
  maxRecipients: number;
  currentAwardedCount: number;
  isActive: boolean;
  rulesVersion: number;
  criteria: ScholarshipCriterion[];
  requiredDocumentCategories: DocumentCategory[];
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ScholarshipCriterionSchema = new Schema<ScholarshipCriterion>(
  {
    criterionId: { type: String, required: true },
    category: {
      type: String,
      enum: ['academic', 'financial', 'demographic', 'document', 'general'],
      required: true,
    },
    name: { type: String, required: true },
    description: { type: String },
    fieldPath: { type: String, required: true },
    operator: {
      type: String,
      enum: [
        'GTE',
        'LTE',
        'GT',
        'LT',
        'EQ',
        'NEQ',
        'IN',
        'NOT_IN',
        'BOOLEAN_TRUE',
        'CONTAINS',
        'BETWEEN',
      ],
      required: true,
    },
    targetValue: { type: Schema.Types.Mixed, required: true },
    isMandatory: { type: Boolean, default: true },
    weight: { type: Number, min: 0, max: 100 },
  },
  { _id: false }
);

export const ScholarshipSchema = new Schema<IScholarshipDocument>(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
    },
    fundingOrganization: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      default: 'General Merit',
      index: true,
    },
    grantAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    academicYear: {
      type: String,
      required: true,
      default: '2026-2027',
      index: true,
    },
    applicationStartDate: {
      type: Date,
      required: true,
    },
    applicationEndDate: {
      type: Date,
      required: true,
    },
    maxRecipients: {
      type: Number,
      required: true,
      default: 100,
      min: 1,
    },
    currentAwardedCount: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    isActive: {
      type: Boolean,
      required: true,
      default: true,
      index: true,
    },
    rulesVersion: {
      type: Number,
      required: true,
      default: 1,
    },
    criteria: {
      type: [ScholarshipCriterionSchema],
      required: true,
      default: [],
    },
    requiredDocumentCategories: {
      type: [String],
      enum: Object.values(DocumentCategory),
      default: [],
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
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

ScholarshipSchema.index({ isActive: 1, category: 1 });
ScholarshipSchema.index({ academicYear: 1, isActive: 1 });

export const ScholarshipModel = mongoose.model<IScholarshipDocument>(
  'Scholarship',
  ScholarshipSchema
);
