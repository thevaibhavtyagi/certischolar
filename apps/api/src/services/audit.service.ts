import type { Types } from 'mongoose';
import { AuditAction } from '@certischolar/shared';
import { AuditEntry, type IAuditEntry } from '../models/audit-entry.model.js';
import { logger } from '../config/logger.js';

export interface CreateAuditEntryInput {
  action: AuditAction;
  actor?: Types.ObjectId | string | null;
  actorRole?: string;
  resourceType: 'document' | 'user' | 'system';
  resourceId: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  correlationId?: string;
}

export interface AuditPaginationOptions {
  page?: number;
  limit?: number;
}

export class AuditService {
  async createEntry(data: CreateAuditEntryInput): Promise<void> {
    try {
      // Ensure no raw file buffers or binary data are logged into audit metadata
      const sanitizedMetadata = data.metadata ? this.sanitizeMetadata(data.metadata) : undefined;

      await AuditEntry.create({
        action: data.action,
        actor: data.actor || null,
        actorRole: data.actorRole,
        resourceType: data.resourceType,
        resourceId: data.resourceId,
        metadata: sanitizedMetadata,
        ipAddress: data.ipAddress,
        userAgent: data.userAgent,
        correlationId: data.correlationId,
      });
    } catch (error) {
      // Audit creation should not crash the request flow, but must be logged with high severity
      logger.error('CRITICAL: Failed to write audit log entry:', {
        action: data.action,
        resourceType: data.resourceType,
        resourceId: data.resourceId,
        error: (error as Error).message,
      });
    }
  }

  async getEntriesForResource(
    resourceType: 'document' | 'user' | 'system',
    resourceId: string,
    pagination: AuditPaginationOptions = {}
  ): Promise<{ entries: IAuditEntry[]; total: number; page: number; limit: number }> {
    const page = Math.max(1, pagination.page ?? 1);
    const limit = Math.min(100, Math.max(1, pagination.limit ?? 20));
    const skip = (page - 1) * limit;

    const query = { resourceType, resourceId };

    const [entries, total] = await Promise.all([
      AuditEntry.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      AuditEntry.countDocuments(query),
    ]);

    return {
      entries: entries as unknown as IAuditEntry[],
      total,
      page,
      limit,
    };
  }

  private sanitizeMetadata(metadata: Record<string, unknown>): Record<string, unknown> {
    const sanitized: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(metadata)) {
      if (Buffer.isBuffer(val)) {
        sanitized[key] = '[BUFFER_OMITTED]';
      } else if (typeof val === 'string' && val.length > 2048) {
        sanitized[key] = `${val.substring(0, 2048)}...[TRUNCATED]`;
      } else {
        sanitized[key] = val;
      }
    }
    return sanitized;
  }
}

export const auditService = new AuditService();
