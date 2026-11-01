import { AuditAction } from '@certischolar/shared';
import { AuditEntryModel, type IAuditEntry } from '../models/audit-entry.model.js';
import { logger } from '../config/logger.js';

export class AuditService {
  /**
   * Sanitizes metadata to prevent any leakage of sensitive information or excessive payloads
   */
  private sanitizeMetadata(metadata: Record<string, unknown> = {}): Record<string, unknown> {
    const sensitiveKeys = ['password', 'token', 'secret', 'key', 'credential', 'auth'];
    const sanitized: Record<string, unknown> = {};

    for (const [k, v] of Object.entries(metadata)) {
      if (sensitiveKeys.some((s) => k.toLowerCase().includes(s))) {
        sanitized[k] = '[REDACTED]';
      } else if (Buffer.isBuffer(v)) {
        sanitized[k] = `[Buffer ${v.length} bytes]`;
      } else {
        sanitized[k] = v;
      }
    }

    return sanitized;
  }

  /**
   * Writes an immutable audit entry to MongoDB
   */
  public async recordEvent(
    action: AuditAction | string,
    resourceId: string,
    correlationId: string,
    metadata: Record<string, unknown> = {},
    actor: string | null = null
  ): Promise<IAuditEntry | null> {
    try {
      const sanitizedMeta = this.sanitizeMetadata(metadata);

      const entry = await AuditEntryModel.create({
        action,
        actor,
        actorRole: 'SYSTEM_WORKER',
        resourceType: 'document',
        resourceId,
        metadata: sanitizedMeta,
        ipAddress: '127.0.0.1',
        userAgent: 'CertiScholar-Worker/1.0',
        correlationId,
      });

      return entry;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      logger.error(`Failed to persist audit entry for action ${action} on resource ${resourceId}: ${msg}`);
      return null;
    }
  }

  public async recordScanStarted(
    documentId: string,
    correlationId: string,
    metadata: Record<string, unknown> = {}
  ): Promise<IAuditEntry | null> {
    return this.recordEvent(AuditAction.DOCUMENT_SCAN_STARTED, documentId, correlationId, metadata);
  }

  public async recordScanCompleted(
    documentId: string,
    correlationId: string,
    metadata: Record<string, unknown> = {}
  ): Promise<IAuditEntry | null> {
    return this.recordEvent(AuditAction.DOCUMENT_SCAN_COMPLETED, documentId, correlationId, metadata);
  }

  public async recordScanInfected(
    documentId: string,
    correlationId: string,
    metadata: Record<string, unknown> = {}
  ): Promise<IAuditEntry | null> {
    return this.recordEvent(AuditAction.DOCUMENT_SCAN_INFECTED, documentId, correlationId, metadata);
  }

  public async recordScanFailed(
    documentId: string,
    correlationId: string,
    metadata: Record<string, unknown> = {}
  ): Promise<IAuditEntry | null> {
    return this.recordEvent(AuditAction.DOCUMENT_SCAN_FAILED, documentId, correlationId, metadata);
  }

  public async recordDocumentStored(
    documentId: string,
    correlationId: string,
    metadata: Record<string, unknown> = {}
  ): Promise<IAuditEntry | null> {
    return this.recordEvent(AuditAction.DOCUMENT_STORED, documentId, correlationId, metadata);
  }
}

export const auditService = new AuditService();
