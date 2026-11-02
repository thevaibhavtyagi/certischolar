import mongoose, { Schema, type Document as MongooseDocument } from 'mongoose';
import type {
  AcademicConsistencyStatus,
  AcademicOverallStatus,
  AcademicValueSource,
} from '@certischolar/shared';

export interface IAcademicAuthoritativeInput {
  fieldName: string;
  value: unknown;
  source: AcademicValueSource;
  confidence: number;
  correctedBy?: mongoose.Types.ObjectId;
  justification?: string;
}

export interface IAcademicSubject {
  subjectName: string;
  subjectCode?: string;
  marksObtained?: number;
  maximumMarks?: number;
  grade?: string;
  gradePoint?: number;
  credits?: number;
  isPass: boolean;
  statusNote?: string;
}

export interface IAcademicConsistencyCheck {
  ruleId: string;
  ruleName: string;
  status: AcademicConsistencyStatus;
  severity: 'info' | 'warning' | 'critical';
  expectedValue?: string;
  observedValue?: string;
  explanation: string;
  sourceField?: string;
  requiresReview: boolean;
}

export interface IAcademicCalculatedValues {
  totalMarksObtained?: number;
  maximumMarks?: number;
  calculatedPercentage?: number;
  declaredPercentage?: number;
  percentageDiscrepancy?: number;
  sgpa?: number;
  cgpa?: number;
  divisionOrGrade?: string;
  isPassed?: boolean;
}

export interface IAcademicCalculation extends MongooseDocument {
  _id: mongoose.Types.ObjectId;
  documentId: mongoose.Types.ObjectId;
  publicDocumentId: string;
  studentId: mongoose.Types.ObjectId;
  institutionName?: string;
  examinationYear?: number;
  authoritativeInputs: IAcademicAuthoritativeInput[];
  calculatedValues: IAcademicCalculatedValues;
  subjects: IAcademicSubject[];
  consistencyChecks: IAcademicConsistencyCheck[];
  crossDocumentChecks: IAcademicConsistencyCheck[];
  overallStatus: AcademicOverallStatus;
  requiresReview: boolean;
  disclaimer: string;
  calculatedAt: Date;
  recalculatedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const AuthoritativeInputSchema = new Schema<IAcademicAuthoritativeInput>(
  {
    fieldName: { type: String, required: true },
    value: { type: Schema.Types.Mixed },
    source: {
      type: String,
      enum: ['m5_correction', 'm4_extraction', 'ocr_raw'],
      required: true,
    },
    confidence: { type: Number, required: true, min: 0, max: 1 },
    correctedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    justification: { type: String },
  },
  { _id: false }
);

const AcademicSubjectSchema = new Schema<IAcademicSubject>(
  {
    subjectName: { type: String, required: true },
    subjectCode: { type: String },
    marksObtained: { type: Number },
    maximumMarks: { type: Number },
    grade: { type: String },
    gradePoint: { type: Number },
    credits: { type: Number },
    isPass: { type: Boolean, default: true },
    statusNote: { type: String },
  },
  { _id: false }
);

const ConsistencyCheckSchema = new Schema<IAcademicConsistencyCheck>(
  {
    ruleId: { type: String, required: true },
    ruleName: { type: String, required: true },
    status: {
      type: String,
      enum: ['PASS', 'WARNING', 'FAIL'],
      required: true,
    },
    severity: {
      type: String,
      enum: ['info', 'warning', 'critical'],
      required: true,
    },
    expectedValue: { type: String },
    observedValue: { type: String },
    explanation: { type: String, required: true },
    sourceField: { type: String },
    requiresReview: { type: Boolean, default: false },
  },
  { _id: false }
);

const CalculatedValuesSchema = new Schema<IAcademicCalculatedValues>(
  {
    totalMarksObtained: { type: Number },
    maximumMarks: { type: Number },
    calculatedPercentage: { type: Number },
    declaredPercentage: { type: Number },
    percentageDiscrepancy: { type: Number },
    sgpa: { type: Number },
    cgpa: { type: Number },
    divisionOrGrade: { type: String },
    isPassed: { type: Boolean },
  },
  { _id: false }
);

export const AcademicCalculationSchema = new Schema<IAcademicCalculation>(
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
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    institutionName: { type: String },
    examinationYear: { type: Number },
    authoritativeInputs: {
      type: [AuthoritativeInputSchema],
      default: [],
    },
    calculatedValues: {
      type: CalculatedValuesSchema,
      default: () => ({}),
    },
    subjects: {
      type: [AcademicSubjectSchema],
      default: [],
    },
    consistencyChecks: {
      type: [ConsistencyCheckSchema],
      default: [],
    },
    crossDocumentChecks: {
      type: [ConsistencyCheckSchema],
      default: [],
    },
    overallStatus: {
      type: String,
      enum: ['passed', 'warning', 'discrepancy_detected', 'incomplete'],
      default: 'incomplete',
      index: true,
    },
    requiresReview: {
      type: Boolean,
      default: false,
      index: true,
    },
    disclaimer: {
      type: String,
      default:
        'Calculations reflect internal mathematical consistency between stated and recomputed marks. Authenticity must be verified through an authorised credential repository.',
    },
    calculatedAt: {
      type: Date,
      default: Date.now,
    },
    recalculatedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
    collection: 'academic_calculations',
  }
);

AcademicCalculationSchema.index({ documentId: 1, createdAt: -1 });
AcademicCalculationSchema.index({ studentId: 1, createdAt: -1 });

export const AcademicCalculationModel =
  (mongoose.models.AcademicCalculation as mongoose.Model<IAcademicCalculation>) ||
  mongoose.model<IAcademicCalculation>('AcademicCalculation', AcademicCalculationSchema);

export const AcademicCalculation = AcademicCalculationModel;
