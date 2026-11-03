import mongoose, { Schema, type Document as MongooseDocument } from 'mongoose';
import type {
  CriterionEvaluation,
  OverallEligibilityStatus,
} from '@certischolar/shared';

export interface IEvaluationResultDocument extends MongooseDocument {
  _id: mongoose.Types.ObjectId;
  applicationId?: mongoose.Types.ObjectId;
  scholarshipId: mongoose.Types.ObjectId;
  studentId: mongoose.Types.ObjectId;
  rulesVersion: number;
  overallStatus: OverallEligibilityStatus;
  eligibilityScore: number;
  isAllMandatorySatisfied: boolean;
  criteriaEvaluations: CriterionEvaluation[];
  evaluatedAt: Date;
  disclaimer: string;
  createdAt: Date;
  updatedAt: Date;
}

const CriterionEvaluationSchema = new Schema<CriterionEvaluation>(
  {
    criterionId: { type: String, required: true },
    category: {
      type: String,
      enum: ['academic', 'financial', 'demographic', 'document', 'general'],
      required: true,
    },
    name: { type: String, required: true },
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
    actualValue: { type: Schema.Types.Mixed },
    isSatisfied: { type: Boolean, required: true },
    status: {
      type: String,
      enum: [
        'PASSED',
        'FAILED',
        'PENDING_REVIEW',
        'PENDING_VERIFICATION',
        'MISSING_DATA',
      ],
      required: true,
    },
    dataSource: { type: String, required: true },
    explanation: { type: String, required: true },
  },
  { _id: false }
);

export const EvaluationResultSchema = new Schema<IEvaluationResultDocument>(
  {
    applicationId: {
      type: Schema.Types.ObjectId,
      ref: 'ScholarshipApplication',
      index: true,
    },
    scholarshipId: {
      type: Schema.Types.ObjectId,
      ref: 'Scholarship',
      required: true,
      index: true,
    },
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    rulesVersion: {
      type: Number,
      required: true,
      default: 1,
    },
    overallStatus: {
      type: String,
      enum: [
        'ELIGIBLE',
        'NOT_ELIGIBLE',
        'NEEDS_REVIEW',
        'NEEDS_VERIFICATION',
        'INCOMPLETE',
      ],
      required: true,
      index: true,
    },
    eligibilityScore: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    isAllMandatorySatisfied: {
      type: Boolean,
      required: true,
    },
    criteriaEvaluations: {
      type: [CriterionEvaluationSchema],
      required: true,
      default: [],
    },
    evaluatedAt: {
      type: Date,
      default: Date.now,
    },
    disclaimer: {
      type: String,
      default:
        'Eligibility evaluation is performed deterministically using verified academic records, human-reviewed values, and verified authority credentials. Final scholarship award is subject to officer review and seat allocation limits.',
    },
  },
  {
    timestamps: true,
  }
);

EvaluationResultSchema.index({ studentId: 1, scholarshipId: 1 });

export const EvaluationResultModel = mongoose.model<IEvaluationResultDocument>(
  'EvaluationResult',
  EvaluationResultSchema
);
