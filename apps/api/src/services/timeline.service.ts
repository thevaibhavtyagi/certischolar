import { Types } from 'mongoose';
import {
  AuditAction,
  type TimelineEventItem,
  type TimelineFeedResponse,
  type TimelineCategory,
  type TimelineEventStatus,
  type QueryTimelineInput,
} from '@certischolar/shared';
import { AuditEntry } from '../models/audit-entry.model.js';
import { DocumentModel } from '../models/document.model.js';
import { ScholarshipApplicationModel } from '../models/scholarship-application.model.js';
import { VerificationResultModel } from '../models/verification-result.model.js';

export class TimelineService {
  /**
   * Collates and returns the chronological timeline for a specific student,
   * synthesizing events from audit logs, document states, and application lifecycle.
   */
  async getStudentTimeline(
    studentId: string | Types.ObjectId,
    query: QueryTimelineInput = {},
    viewerRole: string = 'student'
  ): Promise<TimelineFeedResponse> {
    const studentObjId = new Types.ObjectId(studentId.toString());

    // 1. Fetch all student's documents to get both _id and publicId identifiers
    const documents = await DocumentModel.find({ owner: studentObjId }).lean();
    const documentIds = documents.flatMap((d) =>
      d.publicId ? [d._id.toString(), d.publicId] : [d._id.toString()]
    );
    const docMap = new Map<string, any>();
    for (const d of documents) {
      docMap.set(d._id.toString(), d);
      if (d.publicId) docMap.set(d.publicId, d);
    }

    // 2. Fetch all student's scholarship applications
    const applications = await ScholarshipApplicationModel.find({ studentId: studentObjId })
      .populate('scholarshipId', 'name code grantAmount')
      .lean();
    const applicationIds = applications.map((a) => a._id.toString());
    const appMap = new Map(applications.map((a) => [a._id.toString(), a]));

    // 3. Query audit entries related to student, their documents, or their applications
    const auditQuery: Record<string, unknown> = {
      $or: [
        { actor: studentObjId },
        { resourceId: studentObjId.toString() },
        { resourceId: { $in: documentIds } },
        { resourceId: { $in: applicationIds } },
      ],
    };

    const auditDocs = await AuditEntry.find(auditQuery)
      .populate('actor', 'firstName lastName email role')
      .sort({ createdAt: -1 })
      .limit(Math.min(100, query.limit || 50))
      .lean();

    // 4. Normalize audit entries into TimelineEventItem format
    const timelineEvents: TimelineEventItem[] = [];

    for (const entry of auditDocs) {
      const normalized = this.normalizeAuditToTimeline(entry, docMap, appMap, viewerRole);
      if (normalized) {
        if (!query.category || query.category === 'all' || normalized.category === query.category) {
          timelineEvents.push(normalized);
        }
      }
    }

    // 5. Ensure baseline events exist if student has uploaded documents or applications
    // (Protects historical continuity for data created before audit logging was enabled)
    for (const doc of documents) {
      const docIdStr = doc._id.toString();
      const hasUploadEvent = timelineEvents.some(
        (e) => e.entityReference?.entityId === docIdStr && e.action === AuditAction.DOCUMENT_UPLOADED
      );

      if (!hasUploadEvent && (!query.category || query.category === 'all' || query.category === 'document')) {
        timelineEvents.push({
          id: `doc_baseline_${docIdStr}`,
          action: AuditAction.DOCUMENT_UPLOADED,
          category: 'document',
          status: 'completed',
          title: `Document Uploaded: ${(doc as any).originalName || doc.originalFilename || 'Document'}`,
          description: `Document ingested into secure quarantine storage (${doc.detectedCategory || doc.documentType}).`,
          timestamp: doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date().toISOString(),
          actor: { isSystem: false, name: 'Student Applicant', role: 'student' },
          entityReference: {
            entityType: 'document',
            entityId: docIdStr,
            label: (doc as any).originalName || doc.originalFilename,
          },
        });
      }
    }

    for (const app of applications) {
      const appIdStr = app._id.toString();
      const hasAppEvent = timelineEvents.some(
        (e) => e.entityReference?.entityId === appIdStr && e.action === AuditAction.SCHOLARSHIP_APPLICATION_SUBMITTED
      );

      if (!hasAppEvent && (!query.category || query.category === 'all' || query.category === 'scholarship')) {
        const schName = (app.scholarshipId as any)?.name || 'Scholarship';
        timelineEvents.push({
          id: `app_baseline_${appIdStr}`,
          action: AuditAction.SCHOLARSHIP_APPLICATION_SUBMITTED,
          category: 'scholarship',
          status: app.status === 'AWARDED' ? 'completed' : app.status === 'REJECTED' ? 'rejected' : 'in_progress',
          title: `Scholarship Application Submitted: ${app.applicationNumber}`,
          description: `Formal application for ${schName} submitted and queued for evaluation. Current status: ${app.status}.`,
          timestamp: app.submittedAt ? new Date(app.submittedAt).toISOString() : new Date().toISOString(),
          actor: { isSystem: false, name: 'Student Applicant', role: 'student' },
          entityReference: {
            entityType: 'application',
            entityId: appIdStr,
            label: app.applicationNumber,
          },
        });
      }
    }

    // 5b. Scope timeline to requested application or document while keeping shared evidence events
    const scopedEvents = timelineEvents.filter((event) => {
      const refId = event.entityReference?.entityId;
      if (query.applicationId && refId && appMap.has(refId) && refId !== query.applicationId) {
        return false;
      }
      if (query.documentId && refId && docMap.has(refId) && refId !== query.documentId) {
        return false;
      }
      return true;
    });

    // 6. Chronological sort (newest first)
    scopedEvents.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    // 7. Calculate overall stages summary (use MongoDB _ids cleanly for VerificationResultModel)
    const verifications = await VerificationResultModel.find({
      documentId: { $in: documents.map((d) => d._id) },
    }).lean();

    const selectedApp = query.applicationId ? appMap.get(query.applicationId) : undefined;
    const stagesSummary = {
      documentsUploaded: documents.length,
      documentsReviewed: documents.filter((d) => d.status === 'reviewed' || d.status === 'verified').length,
      documentsVerified: verifications.filter((v) => v.authenticityConfirmed).length,
      applicationSubmitted: applications.length > 0,
      currentApplicationStatus: selectedApp?.status ?? applications[0]?.status,
    };

    return {
      events: scopedEvents,
      total: scopedEvents.length,
      stagesSummary,
    };
  }

  /**
   * Retrieves chronological lifecycle history for a single scholarship application.
   */
  async getApplicationTimeline(
    applicationId: string | Types.ObjectId,
    viewerRole: string = 'student'
  ): Promise<TimelineEventItem[]> {
    const appObjId = new Types.ObjectId(applicationId.toString());
    const application = await ScholarshipApplicationModel.findById(appObjId)
      .populate('scholarshipId', 'name code grantAmount')
      .lean();

    if (!application) {
      return [];
    }

    const { events } = await this.getStudentTimeline(application.studentId, {}, viewerRole);
    return events.filter(
      (e) =>
        e.entityReference?.entityId === appObjId.toString() ||
        e.category === 'scholarship' ||
        e.category === 'academic' ||
        e.category === 'verification'
    );
  }

  // ==========================================
  // Private Normalization & Privacy Helpers
  // ==========================================

  private normalizeAuditToTimeline(
    entry: any,
    docMap: Map<string, any>,
    appMap: Map<string, any>,
    viewerRole: string
  ): TimelineEventItem | null {
    const action = entry.action as AuditAction;
    const actorUser = entry.actor;
    const isSystem = !actorUser;
    const actorName = actorUser
      ? `${actorUser.firstName || ''} ${actorUser.lastName || ''}`.trim() || actorUser.email
      : 'Automated System';
    const actorRole = entry.actorRole || actorUser?.role || 'system';

    const timestamp = entry.createdAt ? new Date(entry.createdAt).toISOString() : new Date().toISOString();
    const resourceId = entry.resourceId;

    // Resolve human-readable title and description based on AuditAction
    let title = 'System Activity';
    let description = `Action ${action} was recorded.`;
    let category: TimelineCategory = 'system';
    let status: TimelineEventStatus = 'info';
    let entityType: 'document' | 'scholarship' | 'application' | 'verification' | 'user' = 'system' as any;
    let label = resourceId;

    switch (action) {
      case AuditAction.DOCUMENT_UPLOADED:
        category = 'document';
        status = 'completed';
        entityType = 'document';
        title = 'Document Intake & Upload';
        description = 'Document was uploaded and placed into secure quarantine storage.';
        break;

      case AuditAction.DOCUMENT_SCAN_COMPLETED:
        category = 'document';
        status = 'completed';
        entityType = 'document';
        title = 'Antivirus & Quarantine Scan Passed';
        description = 'Document scanned clean of malware and verified safe for processing.';
        break;

      case AuditAction.DOCUMENT_SCAN_INFECTED:
        category = 'document';
        status = 'rejected';
        entityType = 'document';
        title = 'Security Threat Detected (Quarantined)';
        description = 'Document failed security inspection and remains quarantined.';
        break;

      case AuditAction.DOCUMENT_OCR_COMPLETED:
        category = 'document';
        status = 'completed';
        entityType = 'document';
        title = 'OCR Text Extraction Completed';
        description = 'Optical character recognition extracted spatial text tokens successfully.';
        break;

      case AuditAction.DOCUMENT_CLASSIFIED:
        category = 'document';
        status = 'completed';
        entityType = 'document';
        title = 'Automated Classification';
        description = `Document classified as ${entry.metadata?.detectedCategory || 'academic mark sheet'}.`;
        break;

      case AuditAction.DOCUMENT_EXTRACTION_COMPLETED:
        category = 'document';
        status = 'completed';
        entityType = 'document';
        title = 'Structured Field Extraction';
        description = 'Key academic and financial fields extracted with bounding box coordinates.';
        break;

      case AuditAction.DOCUMENT_FIELD_CORRECTED:
        category = 'document';
        status = 'completed';
        entityType = 'document';
        title = 'Human Officer Field Correction';
        description = viewerRole === 'student'
          ? 'An authorized verification officer reviewed and adjusted a field value.'
          : `Field '${entry.metadata?.fieldName || 'field'}' corrected: '${entry.metadata?.oldValue}' -> '${entry.metadata?.newValue}'.`;
        break;

      case AuditAction.DOCUMENT_REVIEW_APPROVED:
        category = 'document';
        status = 'completed';
        entityType = 'document';
        title = 'Verification Desk Approval';
        description = 'Document approved and marked verified by verification officer.';
        break;

      case AuditAction.DOCUMENT_REVIEW_REJECTED:
        category = 'document';
        status = 'rejected';
        entityType = 'document';
        title = 'Document Rejected';
        description = String(entry.metadata?.rejectionReason || 'Document rejected during officer verification.');
        break;

      case AuditAction.DOCUMENT_REVIEW_RETURNED:
        category = 'document';
        status = 'action_required';
        entityType = 'document';
        title = 'Document Returned for Correction';
        description = String(entry.metadata?.returnInstructions || 'Please re-upload a clearer copy of the document.');
        break;

      case AuditAction.ACADEMIC_CALCULATION_PERFORMED:
        category = 'academic';
        status = 'completed';
        entityType = 'document';
        title = 'Academic Math Verification';
        description = 'Subject marks, percentages, and SGPA recomputed with 2-decimal precision.';
        break;

      case AuditAction.ACADEMIC_CALCULATION_DISCREPANCY_FLAGGED:
        category = 'academic';
        status = 'action_required';
        entityType = 'document';
        title = 'Academic Math Discrepancy Flagged';
        description = 'Recomputed marks sum diverges from declared percentage threshold.';
        break;

      case AuditAction.VERIFICATION_DISPATCHED:
        category = 'verification';
        status = 'in_progress';
        entityType = 'verification';
        title = 'External Authority Verification Dispatched';
        description = `Request dispatched to ${entry.metadata?.targetAuthority || 'National Academic Depository'}.`;
        break;

      case AuditAction.VERIFICATION_RECEIVED:
        category = 'verification';
        status = 'completed';
        entityType = 'verification';
        title = 'Official Registry Verification Confirmed';
        description = 'Credential authenticity confirmed by official issuing authority.';
        break;

      case AuditAction.SCHOLARSHIP_EVALUATION_PERFORMED:
        category = 'scholarship';
        status = 'completed';
        entityType = 'scholarship';
        title = 'Scholarship Rule Evaluation';
        description = 'Applicant profile evaluated against configured scholarship criteria.';
        break;

      case AuditAction.SCHOLARSHIP_APPLICATION_SUBMITTED:
        category = 'scholarship';
        status = 'completed';
        entityType = 'application';
        title = 'Application Formally Submitted';
        description = 'Student submitted scholarship application with signed undertaking.';
        break;

      case AuditAction.SCHOLARSHIP_AWARDED:
        category = 'scholarship';
        status = 'completed';
        entityType = 'application';
        title = 'Scholarship Awarded!';
        description = 'Scholarship committee approved grant allocation and disbursed award.';
        break;

      case AuditAction.SCHOLARSHIP_REJECTED:
        category = 'scholarship';
        status = 'rejected';
        entityType = 'application';
        title = 'Application Rejected';
        description = String(entry.metadata?.remarks || 'Application did not meet quota or eligibility limits.');
        break;

      case AuditAction.RECOMMENDATIONS_GENERATED:
      case AuditAction.RECOMMENDATIONS_REFRESHED:
        category = 'scholarship';
        status = 'completed';
        entityType = 'scholarship';
        title = 'AI Recommendations Updated';
        description = 'Personalized scholarship portfolio synthesized from latest verified records.';
        break;

      default:
        // Ignore low-level logins or generic reads in student timeline
        if (typeof action === 'string' && (action.startsWith('user.') || action.startsWith('document.access'))) {
          if (viewerRole === 'student') return null;
          category = 'system';
          status = 'info';
          title = action.replace(/\./g, ' ').toUpperCase();
        }
        break;
    }

    // Resolve entity label if available
    if (docMap.has(resourceId)) {
      label = (docMap.get(resourceId) as any)?.originalName || docMap.get(resourceId)?.originalFilename || label;
    } else if (appMap.has(resourceId)) {
      label = appMap.get(resourceId)?.applicationNumber || label;
    }

    let sanitizedMetadata = entry.metadata;
    if (viewerRole === 'student' && entry.metadata) {
      const { internalNotes, officerNotes, officerInternalNotes, ...rest } = entry.metadata;
      sanitizedMetadata = rest;
    }

    return {
      id: entry._id.toString(),
      action,
      category,
      status,
      title,
      description,
      timestamp,
      actor: {
        id: actorUser?._id?.toString(),
        name: actorName,
        role: actorRole,
        isSystem,
      },
      entityReference: {
        entityType,
        entityId: resourceId,
        label,
      },
      metadata: sanitizedMetadata,
    };
  }
}

export const timelineService = new TimelineService();
