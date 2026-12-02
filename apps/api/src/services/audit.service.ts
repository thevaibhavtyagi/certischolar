import { Types } from 'mongoose';
import {
  AuditAction,
  type QueryAuditInput,
  type AuditEntryItem,
  type AuditQueryResponse,
  type ExportAuditInput,
} from '@certischolar/shared';
import { AuditEntry, type IAuditEntry } from '../models/audit-entry.model.js';
import { logger } from '../config/logger.js';

export interface CreateAuditEntryInput {
  action: AuditAction;
  actor?: Types.ObjectId | string | null;
  actorRole?: string;
  resourceType: 'document' | 'user' | 'system' | 'scholarship' | 'application' | 'verification';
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
    resourceType: 'document' | 'user' | 'system' | 'scholarship' | 'application' | 'verification',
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

  /**
   * Comprehensive audit querying with filtering across action, resource, actor, and date boundaries.
   */
  async queryAuditEntries(params: QueryAuditInput = {}): Promise<AuditQueryResponse> {
    const page = Math.max(1, params.page ?? 1);
    const limit = Math.min(100, Math.max(1, params.limit ?? 25));
    const skip = (page - 1) * limit;

    const filter: Record<string, unknown> = {};

    if (params.action) {
      const actionMap: Record<string, string> = {
        correct: '(field\\.corrected|classification\\.overridden)',
        award: 'application\\.(awarded|decision|submitted|evaluated)',
        review: 'document\\.review',
        upload: '(document\\.uploaded|document\\.stored|document\\.resubmitted|ocr\\.completed|extraction\\.completed)',
        scholarship: '(scholarship\\.|application\\.|recommendations\\.)',
        login: '^user\\.(login|logout|registered|password|staff)',
        view: '(access\\.granted|access\\.requested|downloaded|exported)',
        fail: '(failed|rejected|infected|denied)',
      };
      const pattern = actionMap[params.action.toLowerCase()];
      if (pattern) {
        filter.action = { $regex: pattern, $options: 'i' };
      } else {
        filter.action = params.action;
      }
    }

    if (params.resourceType && params.resourceType !== 'all') {
      filter.resourceType = params.resourceType;
    }

    if (params.resourceId) {
      filter.resourceId = params.resourceId;
    }

    if (params.actor) {
      if (Types.ObjectId.isValid(params.actor)) {
        filter.actor = new Types.ObjectId(params.actor);
      }
    }

    if (params.startDate || params.endDate) {
      const dateFilter: Record<string, Date> = {};
      if (params.startDate) {
        dateFilter.$gte = new Date(params.startDate);
      }
      if (params.endDate) {
        dateFilter.$lte = new Date(params.endDate);
      }
      filter.createdAt = dateFilter;
    }

    const [docs, total] = await Promise.all([
      AuditEntry.find(filter)
        .populate('actor', 'firstName lastName email role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      AuditEntry.countDocuments(filter),
    ]);

    const entries: AuditEntryItem[] = docs.map((doc: any) => {
      const actorUser = doc.actor;
      const actorName = actorUser
        ? `${actorUser.firstName || ''} ${actorUser.lastName || ''}`.trim() || actorUser.email
        : 'System Service';

      return {
        id: doc._id.toString(),
        action: doc.action,
        actor: actorUser?._id ? actorUser._id.toString() : doc.actor?.toString() || null,
        actorRole: doc.actorRole || actorUser?.role || 'system',
        actorName,
        resourceType: doc.resourceType,
        resourceId: doc.resourceId,
        metadata: doc.metadata,
        ipAddress: doc.ipAddress,
        userAgent: doc.userAgent,
        correlationId: doc.correlationId,
        createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date().toISOString(),
      };
    });

    return {
      entries,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  /**
   * Exports filtered audit records as CSV or JSON format.
   */
  async exportAuditEntries(params: ExportAuditInput): Promise<{ content: string; contentType: string; filename: string }> {
    const { format = 'csv' } = params;
    const { entries } = await this.queryAuditEntries({
      ...params,
      resourceType: (params.resourceType as any) || 'all',
      page: 1,
      limit: 1000, // Export up to 1000 records
    });

    const timestampStr = new Date().toISOString().replace(/[:.]/g, '-');

    if (format === 'json') {
      return {
        content: JSON.stringify(entries, null, 2),
        contentType: 'application/json',
        filename: `certischolar_audit_trail_${timestampStr}.json`,
      };
    }

    // CSV format
    const headers = ['Timestamp (UTC)', 'Action', 'Actor Name', 'Actor Role', 'Resource Type', 'Resource ID', 'IP Address', 'Correlation ID'];
    const rows = entries.map((e) => [
      `"${e.createdAt}"`,
      `"${e.action}"`,
      `"${(e.actorName || 'System').replace(/"/g, '""')}"`,
      `"${e.actorRole || 'system'}"`,
      `"${e.resourceType}"`,
      `"${e.resourceId}"`,
      `"${e.ipAddress || ''}"`,
      `"${e.correlationId || ''}"`,
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');

    return {
      content: csvContent,
      contentType: 'text/csv',
      filename: `certischolar_audit_trail_${timestampStr}.csv`,
    };
  }

  private sanitizeMetadata(metadata: Record<string, unknown>): Record<string, unknown> {
    const sanitized: Record<string, unknown> = {};
    const sensitiveKeys = new Set(['password', 'token', 'secret', 'authorization', 'accesstoken', 'refreshtoken', 'jwt', 'auth']);

    for (const [key, val] of Object.entries(metadata)) {
      const lower = key.toLowerCase();
      if (
        sensitiveKeys.has(lower) ||
        lower.includes('token') ||
        lower.includes('secret') ||
        lower.includes('password')
      ) {
        sanitized[key] = '[REDACTED]';
      } else if (Buffer.isBuffer(val)) {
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
