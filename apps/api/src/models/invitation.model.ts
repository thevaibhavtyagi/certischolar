import mongoose, { type Document, type Model, Schema } from 'mongoose';
import { UserRole } from '@certischolar/shared';

export interface IInvitation {
  code: string;
  role: UserRole;
  recipientName?: string;
  email?: string;
  department: string;
  createdBy?: mongoose.Types.ObjectId;
  createdByName?: string;
  isUsed: boolean;
  usedBy?: mongoose.Types.ObjectId;
  usedAt?: Date;
  revokedAt?: Date;
  revokedBy?: mongoose.Types.ObjectId;
  emailDeliveryStatus?: 'sent' | 'failed' | 'not_configured' | 'skipped';
  expiresAt: Date;
  maxUses: number;
  useCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export type InvitationDocument = Document<mongoose.Types.ObjectId, Record<string, never>, IInvitation> &
  IInvitation & {
    _id: mongoose.Types.ObjectId;
  };

export type InvitationModelType = Model<IInvitation>;

const invitationSchema = new Schema<IInvitation, InvitationModelType>(
  {
    code: {
      type: String,
      required: [true, 'Invitation code is required'],
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    role: {
      type: String,
      enum: [UserRole.VERIFICATION_OFFICER, UserRole.SCHOLARSHIP_OFFICER, UserRole.ADMIN],
      required: [true, 'Role is required'],
    },
    recipientName: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      lowercase: true,
      trim: true,
    },
    department: {
      type: String,
      required: [true, 'Department or organization name is required'],
      trim: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    createdByName: {
      type: String,
      trim: true,
    },
    isUsed: {
      type: Boolean,
      default: false,
      index: true,
    },
    usedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    usedAt: {
      type: Date,
    },
    revokedAt: {
      type: Date,
      index: true,
    },
    revokedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    emailDeliveryStatus: {
      type: String,
      enum: ['sent', 'failed', 'not_configured', 'skipped'],
      default: 'skipped',
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
    maxUses: {
      type: Number,
      default: 1,
    },
    useCount: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

export const Invitation = mongoose.model<IInvitation, InvitationModelType>(
  'Invitation',
  invitationSchema
);
