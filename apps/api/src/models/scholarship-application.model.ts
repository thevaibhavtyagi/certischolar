import mongoose, { Schema, type Document as MongooseDocument } from 'mongoose';
import type { ApplicationStatus } from '@certischolar/shared';

export interface IScholarshipApplicationDocument extends MongooseDocument {
  _id: mongoose.Types.ObjectId;
  applicationNumber: string;
  scholarshipId: mongoose.Types.ObjectId;
  studentId: mongoose.Types.ObjectId;
  studentName?: string;
  studentEmail?: string;
  scholarshipName?: string;
  grantAmount?: number;
  status: ApplicationStatus;
  submittedAt: Date;
  evaluationResultId?: mongoose.Types.ObjectId;
  officerRemarks?: string;
  rejectionReason?: string;
  awardedAmount?: number;
  reviewedBy?: mongoose.Types.ObjectId;
  reviewedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export const ScholarshipApplicationSchema =
  new Schema<IScholarshipApplicationDocument>(
    {
      applicationNumber: {
        type: String,
        required: true,
        unique: true,
        index: true,
        uppercase: true,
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
      studentName: {
        type: String,
        trim: true,
      },
      studentEmail: {
        type: String,
        trim: true,
        lowercase: true,
      },
      scholarshipName: {
        type: String,
        trim: true,
      },
      grantAmount: {
        type: Number,
      },
      status: {
        type: String,
        enum: [
          'SUBMITTED',
          'UNDER_REVIEW',
          'ELIGIBLE',
          'INELIGIBLE',
          'AWARDED',
          'REJECTED',
        ],
        required: true,
        default: 'SUBMITTED',
        index: true,
      },
      submittedAt: {
        type: Date,
        default: Date.now,
      },
      evaluationResultId: {
        type: Schema.Types.ObjectId,
        ref: 'EvaluationResult',
      },
      officerRemarks: {
        type: String,
      },
      rejectionReason: {
        type: String,
      },
      awardedAmount: {
        type: Number,
      },
      reviewedBy: {
        type: Schema.Types.ObjectId,
        ref: 'User',
      },
      reviewedAt: {
        type: Date,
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

// Enforce single application per student per scholarship
ScholarshipApplicationSchema.index(
  { scholarshipId: 1, studentId: 1 },
  { unique: true }
);

ScholarshipApplicationSchema.index({ status: 1, submittedAt: -1 });

export const ScholarshipApplicationModel =
  mongoose.model<IScholarshipApplicationDocument>(
    'ScholarshipApplication',
    ScholarshipApplicationSchema
  );
