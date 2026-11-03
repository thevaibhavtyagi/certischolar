import mongoose, { Schema, type Document as MongooseDocument } from 'mongoose';
import { AuditAction } from '@certischolar/shared';

export interface IAuditEntry extends MongooseDocument {
  action: AuditAction;
  actor?: mongoose.Types.ObjectId | null;
  actorRole?: string;
  resourceType: 'document' | 'user' | 'system' | 'scholarship' | 'application' | 'verification';
  resourceId: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  correlationId?: string;
  createdAt: Date;
}

export type AuditEntryDocument = IAuditEntry;

export const AuditEntrySchema = new Schema<IAuditEntry>(
  {
    action: { type: String, enum: Object.values(AuditAction), required: true, index: true },
    actor: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    actorRole: { type: String },
    resourceType: {
      type: String,
      enum: ['document', 'user', 'system', 'scholarship', 'application', 'verification'],
      required: true,
    },
    resourceId: { type: String, required: true, index: true },
    metadata: { type: Schema.Types.Mixed },
    ipAddress: { type: String },
    userAgent: { type: String },
    correlationId: { type: String, index: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'audit_entries',
  }
);

// Indexes
AuditEntrySchema.index({ resourceId: 1, resourceType: 1 });
AuditEntrySchema.index({ createdAt: -1 });

// Immutability protection: Audit records are append-only
const blockMutation = function (this: unknown, next: (err?: Error) => void): void {
  next(new Error('Audit entries are immutable: update/delete operations are prohibited'));
};

AuditEntrySchema.pre('save', function (next) {
  if (!this.isNew) {
    return next(new Error('Audit entries are immutable and cannot be updated'));
  }
  next();
});

AuditEntrySchema.pre('updateOne', blockMutation);
AuditEntrySchema.pre('updateMany', blockMutation);
AuditEntrySchema.pre('findOneAndUpdate', blockMutation);
AuditEntrySchema.pre('replaceOne', blockMutation);
AuditEntrySchema.pre('findOneAndReplace', blockMutation);
AuditEntrySchema.pre('deleteOne', blockMutation);
AuditEntrySchema.pre('deleteMany', blockMutation);
AuditEntrySchema.pre('findOneAndDelete', blockMutation);

export const AuditEntry =
  (mongoose.models.AuditEntry as mongoose.Model<IAuditEntry>) ||
  mongoose.model<IAuditEntry>('AuditEntry', AuditEntrySchema);

export const AuditEntryModel = AuditEntry;
