import mongoose, { Document, Schema, Types, type Model } from 'mongoose';
import type {
  RecommendationCategory,
  RecommendationActionType,
  OverallEligibilityStatus,
  ApplicationStatus,
  DocumentCategory,
} from '@certischolar/shared';

export interface IRecommendationItemSubdocument {
  scholarshipId: Types.ObjectId | string;
  scholarshipCode: string;
  scholarshipName: string;
  grantAmount: number;
  category: string;
  fundingOrganization: string;
  rank: number;
  compositeScore: number;
  recommendationCategory: RecommendationCategory;
  m8EligibilityStatus: OverallEligibilityStatus;
  m8EligibilityScore: number;
  matchingFactors: Array<{
    title: string;
    description: string;
    dataSource: string;
    isSatisfied: boolean;
  }>;
  pendingChecks: Array<{
    title: string;
    description: string;
    dependentAuthority: string;
  }>;
  missingInformation: Array<{
    title: string;
    description: string;
    actionRequired: string;
  }>;
  failedMandatoryFactors: Array<{
    title: string;
    description: string;
    currentValue: string;
    requiredValue: string;
  }>;
  nextRecommendedAction: {
    actionType: RecommendationActionType;
    label: string;
    navigationRoute: string;
    isActionableNow: boolean;
  };
  existingApplicationId?: Types.ObjectId;
  existingApplicationStatus?: ApplicationStatus;
  applicationDeadline?: Date;
  daysUntilDeadline?: number;
  requiredDocumentCategories: DocumentCategory[];
}

export interface IRecommendationBatchDocument extends Document {
  _id: Types.ObjectId;
  studentId: Types.ObjectId;
  generatedAt: Date;
  lastRefreshedAt: Date;
  triggerEvent: string;
  profileSnapshot: {
    academicPercentage?: number;
    sgpa?: number;
    annualIncome?: number;
    uploadedCategories: string[];
    documentsCount: number;
  };
  recommendations: IRecommendationItemSubdocument[];
  totalEvaluated: number;
  totalEligible: number;
  createdAt: Date;
  updatedAt: Date;
}

const RecommendationItemSchema = new Schema<IRecommendationItemSubdocument>(
  {
    scholarshipId: { type: Schema.Types.Mixed, required: true },
    scholarshipCode: { type: String, required: true },
    scholarshipName: { type: String, required: true },
    grantAmount: { type: Number, required: true, default: 50000 },
    category: { type: String, required: true, default: 'General' },
    fundingOrganization: { type: String, required: true, default: 'Department of Education' },
    rank: { type: Number, required: true },
    compositeScore: { type: Number, required: true, default: 50 },
    recommendationCategory: {
      type: String,
      enum: [
        'STRONG_MATCH',
        'POTENTIAL_MATCH',
        'REQUIRES_DOCUMENT_REVIEW',
        'REQUIRES_VERIFICATION',
        'INCOMPLETE_DOCUMENTS',
        'ALREADY_APPLIED',
        'NOT_ELIGIBLE',
        'DEADLINE_CLOSED',
      ],
      required: true,
    },
    m8EligibilityStatus: { type: String, required: true },
    m8EligibilityScore: { type: Number, required: true },
    matchingFactors: [
      {
        title: { type: String, required: true },
        description: { type: String, required: true },
        dataSource: { type: String, required: true },
        isSatisfied: { type: Boolean, required: true },
      },
    ],
    pendingChecks: [
      {
        title: { type: String, required: true },
        description: { type: String, required: true },
        dependentAuthority: { type: String, required: true },
      },
    ],
    missingInformation: [
      {
        title: { type: String, required: true },
        description: { type: String, required: true },
        actionRequired: { type: String, required: true },
      },
    ],
    failedMandatoryFactors: [
      {
        title: { type: String, required: true },
        description: { type: String, required: true },
        currentValue: { type: String, required: true },
        requiredValue: { type: String, required: true },
      },
    ],
    nextRecommendedAction: {
      actionType: {
        type: String,
        enum: [
          'APPLY_NOW',
          'UPLOAD_DOCUMENT',
          'AWAIT_REVIEW',
          'AWAIT_VERIFICATION',
          'VIEW_APPLICATION',
          'EXPLORE_OTHERS',
        ],
        required: true,
      },
      label: { type: String, required: true },
      navigationRoute: { type: String, required: true },
      isActionableNow: { type: Boolean, required: true },
    },
    existingApplicationId: { type: Schema.Types.ObjectId, ref: 'ScholarshipApplication' },
    existingApplicationStatus: { type: String },
    applicationDeadline: { type: Date },
    daysUntilDeadline: { type: Number },
    requiredDocumentCategories: [{ type: String }],
  },
  { _id: false }
);

const RecommendationBatchSchema = new Schema<IRecommendationBatchDocument>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    generatedAt: { type: Date, default: Date.now, index: true },
    lastRefreshedAt: { type: Date, default: Date.now },
    triggerEvent: {
      type: String,
      enum: ['ON_DEMAND', 'UPSTREAM_CHANGE', 'M5_REVIEW', 'M6_RECALC', 'M7_VERIFY', 'M8_APPLICATION', 'RULES_UPDATE'],
      default: 'ON_DEMAND',
    },
    profileSnapshot: {
      academicPercentage: { type: Number },
      sgpa: { type: Number },
      annualIncome: { type: Number },
      uploadedCategories: [{ type: String }],
      documentsCount: { type: Number, default: 0 },
    },
    recommendations: [RecommendationItemSchema],
    totalEvaluated: { type: Number, required: true, default: 0 },
    totalEligible: { type: Number, required: true, default: 0 },
  },
  {
    timestamps: true,
    collection: 'recommendation_batches',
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

RecommendationBatchSchema.index({ studentId: 1, generatedAt: -1 });

export const RecommendationBatchModel: Model<IRecommendationBatchDocument> =
  (mongoose.models.RecommendationBatch as Model<IRecommendationBatchDocument>) ||
  mongoose.model<IRecommendationBatchDocument>('RecommendationBatch', RecommendationBatchSchema);
