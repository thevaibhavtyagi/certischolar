import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { Types } from 'mongoose';
import {
  AuditAction,
  UserRole,
} from '@certischolar/shared';
import { createApp } from '../app.js';
import { env } from '../config/env.js';
import { AuditService } from '../services/audit.service.js';
import { TimelineService } from '../services/timeline.service.js';
import { ReportingService } from '../services/reporting.service.js';
import { AuditEntry } from '../models/audit-entry.model.js';
import { DocumentModel } from '../models/document.model.js';
import { ScholarshipApplicationModel } from '../models/scholarship-application.model.js';
import { ScholarshipModel } from '../models/scholarship.model.js';
import { VerificationResultModel } from '../models/verification-result.model.js';
import { User } from '../models/user.model.js';
import { ReviewRecordModel } from '../models/review-record.model.js';

describe('Module M10: Application Timeline, Audit Trail & Reporting', () => {
  let auditService: AuditService;
  let timelineService: TimelineService;
  let reportingService: ReportingService;

  const mockStudentId = new Types.ObjectId('507f1f77bcf86cd799439001');
  const mockOfficerId = new Types.ObjectId('507f1f77bcf86cd799439002');
  const mockDocId = new Types.ObjectId('507f1f77bcf86cd799439010');
  const mockAppId = new Types.ObjectId('507f1f77bcf86cd799439020');
  const mockScholarshipId = new Types.ObjectId('507f1f77bcf86cd799439030');

  beforeEach(() => {
    vi.clearAllMocks();
    auditService = new AuditService();
    timelineService = new TimelineService();
    reportingService = new ReportingService();
  });

  describe('1. Audit Service & Compliance Trail', () => {
    it('creates an audit entry with sanitized metadata (redacts sensitive tokens)', async () => {
      const createSpy = vi.spyOn(AuditEntry, 'create').mockResolvedValue({} as any);

      await auditService.createEntry({
        action: AuditAction.USER_LOGIN,
        actor: mockStudentId,
        actorRole: 'student',
        resourceType: 'user',
        resourceId: mockStudentId.toString(),
        metadata: {
          token: 'jwt-super-secret-token',
          password: 'plainPassword123',
          refreshToken: 'rt-token',
          normalField: 'test-value',
        },
        ipAddress: '127.0.0.1',
      });

      expect(createSpy).toHaveBeenCalledTimes(1);
      const callArg = createSpy.mock.calls[0]![0] as any;
      expect(callArg.action).toBe(AuditAction.USER_LOGIN);
      expect(callArg.metadata.token).toBe('[REDACTED]');
      expect(callArg.metadata.password).toBe('[REDACTED]');
      expect(callArg.metadata.refreshToken).toBe('[REDACTED]');
      expect(callArg.metadata.normalField).toBe('test-value');
    });

    it('queries audit entries with filters and pagination', async () => {
      const mockAuditDocs = [
        {
          _id: new Types.ObjectId('507f1f77bcf86cd799439090'),
          action: AuditAction.DOCUMENT_UPLOADED,
          actor: {
            _id: mockStudentId,
            firstName: 'Aarav',
            lastName: 'Sharma',
            email: 'aarav@example.com',
            role: 'student',
          },
          actorRole: 'student',
          resourceType: 'document',
          resourceId: mockDocId.toString(),
          metadata: { filename: 'marksheet.pdf' },
          ipAddress: '192.168.1.1',
          createdAt: new Date('2026-03-01T10:00:00Z'),
        },
      ];

      const findQueryMock = {
        populate: vi.fn().mockReturnThis(),
        sort: vi.fn().mockReturnThis(),
        skip: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue(mockAuditDocs),
      };

      vi.spyOn(AuditEntry, 'find').mockReturnValue(findQueryMock as any);
      vi.spyOn(AuditEntry, 'countDocuments').mockResolvedValue(1);

      const result = await auditService.queryAuditEntries({
        action: AuditAction.DOCUMENT_UPLOADED,
        resourceType: 'document',
        page: 1,
        limit: 10,
      });

      expect(result.total).toBe(1);
      expect(result.entries.length).toBe(1);
      expect(result.entries[0]!.action).toBe(AuditAction.DOCUMENT_UPLOADED);
      expect(result.entries[0]!.actorName).toBe('Aarav Sharma');
      expect(result.entries[0]!.resourceId).toBe(mockDocId.toString());
    });

    it('exports audit trail to formatted CSV', async () => {
      const mockAuditDocs = [
        {
          _id: new Types.ObjectId('507f1f77bcf86cd799439091'),
          action: AuditAction.DOCUMENT_REVIEW_APPROVED,
          actor: {
            _id: mockOfficerId,
            firstName: 'Priya',
            lastName: 'Patel',
            email: 'priya@certischolar.gov.in',
            role: 'verification_officer',
          },
          actorRole: 'verification_officer',
          resourceType: 'document',
          resourceId: mockDocId.toString(),
          ipAddress: '10.0.0.5',
          correlationId: 'req-corr-999',
          createdAt: new Date('2026-03-02T12:00:00Z'),
        },
      ];

      const findQueryMock = {
        populate: vi.fn().mockReturnThis(),
        sort: vi.fn().mockReturnThis(),
        skip: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue(mockAuditDocs),
      };

      vi.spyOn(AuditEntry, 'find').mockReturnValue(findQueryMock as any);
      vi.spyOn(AuditEntry, 'countDocuments').mockResolvedValue(1);

      const exportResult = await auditService.exportAuditEntries({
        format: 'csv',
        resourceType: 'document',
      });

      expect(exportResult.contentType).toBe('text/csv');
      expect(exportResult.filename).toContain('.csv');
      expect(exportResult.content).toContain('Timestamp (UTC),Action,Actor Name');
      expect(exportResult.content).toContain('document.review.approved');
      expect(exportResult.content).toContain('Priya Patel');
    });

    it('exports audit trail to JSON format', async () => {
      const mockAuditDocs = [
        {
          _id: new Types.ObjectId('507f1f77bcf86cd799439092'),
          action: AuditAction.SCHOLARSHIP_APPLICATION_SUBMITTED,
          actor: null,
          actorRole: 'system',
          resourceType: 'application',
          resourceId: mockAppId.toString(),
          createdAt: new Date('2026-03-03T15:00:00Z'),
        },
      ];

      const findQueryMock = {
        populate: vi.fn().mockReturnThis(),
        sort: vi.fn().mockReturnThis(),
        skip: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue(mockAuditDocs),
      };

      vi.spyOn(AuditEntry, 'find').mockReturnValue(findQueryMock as any);
      vi.spyOn(AuditEntry, 'countDocuments').mockResolvedValue(1);

      const exportResult = await auditService.exportAuditEntries({
        format: 'json',
      });

      expect(exportResult.contentType).toBe('application/json');
      expect(exportResult.filename).toContain('.json');
      const parsed = JSON.parse(exportResult.content);
      expect(Array.isArray(parsed)).toBe(true);
      expect(parsed[0].action).toBe(AuditAction.SCHOLARSHIP_APPLICATION_SUBMITTED);
      expect(parsed[0].actorName).toBe('System Service');
    });
  });

  describe('2. Unified Application & Student Timeline', () => {
    it('collates audit entries and generates stages summary for student', async () => {
      // Mock documents
      vi.spyOn(DocumentModel, 'find').mockReturnValue({
        lean: vi.fn().mockResolvedValue([
          {
            _id: mockDocId,
            owner: mockStudentId,
            originalFilename: 'grade_sheet_12th.pdf',
            documentType: 'marksheet',
            status: 'verified',
            createdAt: new Date('2026-02-15T09:00:00Z'),
          },
        ]),
      } as any);

      // Mock applications
      vi.spyOn(ScholarshipApplicationModel, 'find').mockReturnValue({
        populate: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue([
          {
            _id: mockAppId,
            studentId: mockStudentId,
            applicationNumber: 'CS-APP-2026-0001',
            status: 'AWARDED',
            submittedAt: new Date('2026-02-20T14:00:00Z'),
            scholarshipId: {
              _id: mockScholarshipId,
              name: 'National Merit Scholarship',
              code: 'MERIT-2026',
              grantAmount: 50000,
            },
          },
        ]),
      } as any);

      // Mock audit entries
      const mockAudits = [
        {
          _id: new Types.ObjectId(),
          action: AuditAction.DOCUMENT_UPLOADED,
          actor: { _id: mockStudentId, firstName: 'Aarav', lastName: 'Sharma', role: 'student' },
          actorRole: 'student',
          resourceType: 'document',
          resourceId: mockDocId.toString(),
          createdAt: new Date('2026-02-15T09:00:00Z'),
        },
        {
          _id: new Types.ObjectId(),
          action: AuditAction.DOCUMENT_REVIEW_APPROVED,
          actor: { _id: mockOfficerId, firstName: 'Officer', lastName: 'Reviewer', role: 'verification_officer' },
          actorRole: 'verification_officer',
          resourceType: 'document',
          resourceId: mockDocId.toString(),
          metadata: { reviewDecision: 'APPROVED', internalNotes: 'CONFIDENTIAL OFFICER NOTE' },
          createdAt: new Date('2026-02-16T11:00:00Z'),
        },
      ];

      vi.spyOn(AuditEntry, 'find').mockReturnValue({
        populate: vi.fn().mockReturnThis(),
        sort: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue(mockAudits),
      } as any);

      // Mock verifications
      vi.spyOn(VerificationResultModel, 'find').mockReturnValue({
        lean: vi.fn().mockResolvedValue([
          {
            documentId: mockDocId,
            authenticityConfirmed: true,
          },
        ]),
      } as any);

      // Call timeline service as student
      const result = await timelineService.getStudentTimeline(mockStudentId, {}, 'student');

      expect(result.events.length).toBeGreaterThanOrEqual(2);
      expect(result.stagesSummary.documentsUploaded).toBe(1);
      expect(result.stagesSummary.documentsVerified).toBe(1);
      expect(result.stagesSummary.applicationSubmitted).toBe(true);
      expect(result.stagesSummary.currentApplicationStatus).toBe('AWARDED');

      // Verify privacy filter: confidential officer internal notes should be redacted for students
      const reviewEvent = result.events.find((e) => e.action === AuditAction.DOCUMENT_REVIEW_APPROVED);
      expect(reviewEvent).toBeDefined();
      expect(reviewEvent?.metadata?.internalNotes).toBeUndefined();
    });

    it('generates synthetic baseline events when audit entries do not exist for historical records', async () => {
      // Mock documents without any matching audit entries
      vi.spyOn(DocumentModel, 'find').mockReturnValue({
        lean: vi.fn().mockResolvedValue([
          {
            _id: mockDocId,
            owner: mockStudentId,
            originalFilename: 'legacy_diploma.pdf',
            documentType: 'certificate',
            status: 'quarantined',
            createdAt: new Date('2026-01-10T10:00:00Z'),
          },
        ]),
      } as any);

      vi.spyOn(ScholarshipApplicationModel, 'find').mockReturnValue({
        populate: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue([]),
      } as any);

      // No audit entries returned
      vi.spyOn(AuditEntry, 'find').mockReturnValue({
        populate: vi.fn().mockReturnThis(),
        sort: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue([]),
      } as any);

      vi.spyOn(VerificationResultModel, 'find').mockReturnValue({
        lean: vi.fn().mockResolvedValue([]),
      } as any);

      const result = await timelineService.getStudentTimeline(mockStudentId, {}, 'student');

      // Should automatically inject baseline document uploaded event
      expect(result.events.length).toBe(1);
      expect(result.events[0]!.id).toBe(`doc_baseline_${mockDocId.toString()}`);
      expect(result.events[0]!.title).toContain('legacy_diploma.pdf');
    });

    it('scopes timeline events and stagesSummary when applicationId filter is provided', async () => {
      const otherAppId = new Types.ObjectId();

      vi.spyOn(DocumentModel, 'find').mockReturnValue({
        lean: vi.fn().mockResolvedValue([
          {
            _id: mockDocId,
            owner: mockStudentId,
            originalFilename: 'marksheet.pdf',
            documentType: 'marksheet',
            status: 'verified',
            createdAt: new Date('2026-01-10T10:00:00Z'),
          },
        ]),
      } as any);

      vi.spyOn(ScholarshipApplicationModel, 'find').mockReturnValue({
        populate: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue([
          {
            _id: mockAppId,
            studentId: mockStudentId,
            applicationNumber: 'APP-PRIMARY',
            status: 'AWARDED',
            submittedAt: new Date('2026-01-11T10:00:00Z'),
            scholarshipId: { name: 'Primary Grant' },
          },
          {
            _id: otherAppId,
            studentId: mockStudentId,
            applicationNumber: 'APP-OTHER',
            status: 'REJECTED',
            submittedAt: new Date('2026-01-12T10:00:00Z'),
            scholarshipId: { name: 'Other Grant' },
          },
        ]),
      } as any);

      vi.spyOn(AuditEntry, 'find').mockReturnValue({
        populate: vi.fn().mockReturnThis(),
        sort: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue([]),
      } as any);

      vi.spyOn(VerificationResultModel, 'find').mockReturnValue({
        lean: vi.fn().mockResolvedValue([]),
      } as any);

      const scoped = await timelineService.getStudentTimeline(
        mockStudentId,
        { applicationId: otherAppId.toString() },
        'student'
      );

      expect(scoped.events.some((e) => e.entityReference?.entityId === otherAppId.toString())).toBe(true);
      expect(scoped.events.some((e) => e.entityReference?.entityId === mockAppId.toString())).toBe(false);
      expect(scoped.events.some((e) => e.entityReference?.entityId === mockDocId.toString())).toBe(true);
      expect(scoped.stagesSummary.currentApplicationStatus).toBe('REJECTED');
    });

    it('includes NanoID document publicId audit events without throwing ObjectId BSONError in VerificationResultModel query', async () => {
      vi.spyOn(DocumentModel, 'find').mockReturnValue({
        lean: vi.fn().mockResolvedValue([
          {
            _id: mockDocId,
            publicId: 'gDwuwVXCUBB_aBOtwPgK0',
            owner: mockStudentId,
            originalFilename: 'marksheet.pdf',
            documentType: 'marksheet',
            status: 'reviewed',
            createdAt: new Date('2026-01-10T10:00:00Z'),
          },
        ]),
      } as any);

      vi.spyOn(ScholarshipApplicationModel, 'find').mockReturnValue({
        populate: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue([]),
      } as any);

      vi.spyOn(AuditEntry, 'find').mockReturnValue({
        populate: vi.fn().mockReturnThis(),
        sort: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue([
          {
            _id: new Types.ObjectId('507f1f77bcf86cd799439095'),
            action: AuditAction.DOCUMENT_OCR_COMPLETED,
            actor: null,
            actorRole: 'system',
            resourceType: 'document',
            resourceId: 'gDwuwVXCUBB_aBOtwPgK0',
            metadata: {},
            createdAt: new Date('2026-01-10T10:01:00Z'),
          },
        ]),
      } as any);

      const verFindSpy = vi.spyOn(VerificationResultModel, 'find').mockReturnValue({
        lean: vi.fn().mockResolvedValue([]),
      } as any);

      const timeline = await timelineService.getStudentTimeline(mockStudentId, {}, 'student');

      expect(timeline.events.some((e) => e.action === AuditAction.DOCUMENT_OCR_COMPLETED)).toBe(true);
      expect(verFindSpy).toHaveBeenCalledWith({ documentId: { $in: [mockDocId] } });
    });

    it('retrieves timeline for a specific scholarship application', async () => {
      vi.spyOn(ScholarshipApplicationModel, 'findById').mockReturnValue({
        populate: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue({
          _id: mockAppId,
          studentId: mockStudentId,
          applicationNumber: 'CS-APP-2026-0001',
        }),
      } as any);

      // Spy getStudentTimeline
      const mockEvents = [
        {
          id: 'ev-1',
          action: AuditAction.SCHOLARSHIP_APPLICATION_SUBMITTED,
          category: 'scholarship',
          status: 'completed',
          title: 'Submitted',
          description: 'Desc',
          timestamp: new Date().toISOString(),
          actor: { isSystem: false, name: 'Student', role: 'student' },
          entityReference: { entityType: 'application', entityId: mockAppId.toString(), label: 'CS-APP-2026-0001' },
        },
        {
          id: 'ev-2',
          action: AuditAction.DOCUMENT_UPLOADED,
          category: 'document',
          status: 'completed',
          title: 'Uploaded',
          description: 'Desc',
          timestamp: new Date().toISOString(),
          actor: { isSystem: false, name: 'Student', role: 'student' },
          entityReference: { entityType: 'document', entityId: mockDocId.toString(), label: 'doc.pdf' },
        },
      ];

      vi.spyOn(timelineService, 'getStudentTimeline').mockResolvedValue({
        events: mockEvents as any,
        total: 2,
        stagesSummary: {} as any,
      });

      const appEvents = await timelineService.getApplicationTimeline(mockAppId, 'student');
      expect(appEvents.length).toBe(1);
      expect(appEvents[0]!.id).toBe('ev-1');
    });
  });

  describe('3. Operational Reporting & Database Aggregations', () => {
    it('aggregates executive overview metrics correctly', async () => {
      vi.spyOn(User, 'countDocuments').mockResolvedValue(150);
      vi.spyOn(ScholarshipApplicationModel, 'aggregate').mockResolvedValue([
        { _id: 'AWARDED', count: 45, totalAwardedAmount: 2250000 },
        { _id: 'REJECTED', count: 15, totalAwardedAmount: 0 },
        { _id: 'SUBMITTED', count: 20, totalAwardedAmount: 0 },
      ]);
      vi.spyOn(DocumentModel, 'countDocuments')
        .mockResolvedValueOnce(310) // total
        .mockResolvedValueOnce(280); // reviewed/verified
      vi.spyOn(ScholarshipModel, 'aggregate').mockResolvedValue([
        { _id: null, totalAllocated: 5000000 },
      ]);

      const metrics = await reportingService.getOverviewMetrics();

      expect(metrics.totalStudents).toBe(150);
      expect(metrics.totalApplications).toBe(80);
      expect(metrics.totalAwardedApplications).toBe(45);
      expect(metrics.totalFundingAwarded).toBe(2250000);
      expect(metrics.totalDocumentsUploaded).toBe(310);
      expect(metrics.totalDocumentsReviewed).toBe(280);
      expect(metrics.totalFundingAllocated).toBe(5000000);
    });

    it('computes scholarship application funnel with status distribution', async () => {
      vi.spyOn(ScholarshipApplicationModel, 'aggregate')
        .mockResolvedValueOnce([
          { _id: 'SUBMITTED', count: 10 },
          { _id: 'UNDER_REVIEW', count: 15 },
          { _id: 'ELIGIBLE', count: 25 },
          { _id: 'AWARDED', count: 20 },
          { _id: 'REJECTED', count: 5 },
        ])
        .mockResolvedValueOnce([
          { _id: 'Merit-cum-Means', count: 50 },
          { _id: 'Technical Fellowship', count: 25 },
        ]);

      const funnel = await reportingService.getApplicationFunnel();

      expect(funnel.totalApplications).toBe(75);
      expect(funnel.statusDistribution.AWARDED).toBe(20);
      expect(funnel.statusDistribution.REJECTED).toBe(5);
      expect(funnel.categoryDistribution['Merit-cum-Means']).toBe(50);
      expect(funnel.awardedRatio).toBe(Math.round((20 / 75) * 100));
    });

    it('computes document processing health and quarantine metrics', async () => {
      vi.spyOn(DocumentModel, 'aggregate')
        .mockResolvedValueOnce([
          { _id: 'reviewed', count: 60 },
          { _id: 'verified', count: 40 },
        ])
        .mockResolvedValueOnce([
          { _id: 'ACADEMIC_MARKSHEET', count: 70 },
          { _id: 'INCOME_CERTIFICATE', count: 30 },
        ]);
      vi.spyOn(DocumentModel, 'countDocuments')
        .mockResolvedValueOnce(5) // quarantined
        .mockResolvedValueOnce(105); // total

      const docMetrics = await reportingService.getDocumentMetrics();

      expect(docMetrics.totalDocuments).toBe(105);
      expect(docMetrics.quarantinedCount).toBe(5);
      expect(docMetrics.statusDistribution.reviewed).toBe(60);
      expect(docMetrics.categoryDistribution.ACADEMIC_MARKSHEET).toBe(70);
    });

    it('computes officer review workload throughput', async () => {
      vi.spyOn(ReviewRecordModel, 'aggregate').mockResolvedValue([
        {
          _id: mockOfficerId,
          totalReviews: 35,
          approvals: 28,
          rejections: 7,
          correctionsCount: 4,
          returnsCount: 2,
        },
      ]);

      vi.spyOn(User, 'find').mockReturnValue({
        select: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue([
          {
            _id: mockOfficerId,
            firstName: 'Priya',
            lastName: 'Patel',
            role: 'verification_officer',
          },
        ]),
      } as any);

      const workload = await reportingService.getOfficerWorkload();

      expect(workload.officers.length).toBe(1);
      expect(workload.officers[0]!.officerName).toBe('Priya Patel');
      expect(workload.officers[0]!.totalReviews).toBe(35);
      expect(workload.officers[0]!.approvals).toBe(28);
    });

    it('computes scholarship capacity and funding utilization', async () => {
      vi.spyOn(ScholarshipModel, 'find').mockReturnValue({
        lean: vi.fn().mockResolvedValue([
          {
            _id: mockScholarshipId,
            code: 'MERIT-2026',
            name: 'National Merit Scholarship',
            maxRecipients: 100,
            currentAwardedCount: 40,
            grantAmount: 50000,
          },
        ]),
      } as any);

      const capacity = await reportingService.getScholarshipCapacity();

      expect(capacity.scholarships.length).toBe(1);
      const sch = capacity.scholarships[0]!;
      expect(sch.code).toBe('MERIT-2026');
      expect(sch.totalBudget).toBe(5000000);
      expect(sch.committedBudget).toBe(2000000);
      expect(sch.utilizationPercentage).toBe(40);
    });

    it('exports official awardee roster CSV format with sanitized quoting', async () => {
      vi.spyOn(ScholarshipApplicationModel, 'find').mockReturnValue({
        populate: vi.fn().mockReturnThis(),
        sort: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue([
          {
            applicationNumber: 'CS-APP-2026-0001',
            studentId: {
              firstName: 'Aarav',
              lastName: 'Sharma',
              email: 'aarav@example.com',
            },
            scholarshipId: {
              code: 'MERIT-2026',
              name: 'National "Merit" Scholarship',
              grantAmount: 50000,
            },
            awardedAmount: 50000,
            updatedAt: new Date('2026-03-01T10:00:00Z'),
            officerRemarks: 'Approved with full honors',
          },
        ]),
      } as any);

      const roster = await reportingService.exportAwardeeRosterCsv();

      expect(roster.filename).toContain('certischolar_awarded_roster_');
      expect(roster.content).toContain('Application Number,Student Name,Student Email');
      expect(roster.content).toContain('CS-APP-2026-0001');
      expect(roster.content).toContain('Aarav Sharma');
      expect(roster.content).toContain('National ""Merit"" Scholarship');
      expect(roster.content).toContain('Approved with full honors');
    });
  });

  describe('4. Phase A Reporting Endpoint RBAC Guardrails (Supertest)', () => {
    const app = createApp();
    const adminUserId = new Types.ObjectId('507f1f77bcf86cd799439091');
    const verifUserId = new Types.ObjectId('507f1f77bcf86cd799439092');
    const scholarUserId = new Types.ObjectId('507f1f77bcf86cd799439093');
    const stuUserId = new Types.ObjectId('507f1f77bcf86cd799439094');

    const signToken = (id: Types.ObjectId, role: UserRole, email: string) =>
      jwt.sign({ userId: String(id), role, email }, env.JWT_ACCESS_SECRET, { expiresIn: '15m' });

    const stubUsersAndReports = () => {
      vi.spyOn(User, 'findById').mockImplementation(((id: string) => {
        if (id === String(adminUserId)) {
          return Promise.resolve({ _id: adminUserId, role: UserRole.ADMIN, isActive: true }) as any;
        }
        if (id === String(verifUserId)) {
          return Promise.resolve({ _id: verifUserId, role: UserRole.VERIFICATION_OFFICER, isActive: true }) as any;
        }
        if (id === String(scholarUserId)) {
          return Promise.resolve({ _id: scholarUserId, role: UserRole.SCHOLARSHIP_OFFICER, isActive: true }) as any;
        }
        if (id === String(stuUserId)) {
          return Promise.resolve({ _id: stuUserId, role: UserRole.STUDENT, isActive: true }) as any;
        }
        return Promise.resolve(null) as any;
      }) as any);

      vi.spyOn(ReportingService.prototype, 'getOverviewMetrics').mockResolvedValue({
        totalStudents: 2,
        totalApplications: 0,
        totalAwardedApplications: 0,
        totalRejectedApplications: 0,
        totalUnderReviewApplications: 0,
        totalDocumentsUploaded: 5,
        totalDocumentsReviewed: 3,
        totalFundingAllocated: 1000000,
        totalFundingAwarded: 0,
        generatedAt: new Date().toISOString(),
      });
      vi.spyOn(ReportingService.prototype, 'exportAwardeeRosterCsv').mockResolvedValue({
        content: 'Application Number,Student Name\r\n',
        filename: 'roster.csv',
      });
    };

    it('permits SCHOLARSHIP_OFFICER, VERIFICATION_OFFICER, and ADMIN across /api/v1/reports/*', async () => {
      stubUsersAndReports();

      for (const [id, role, email] of [
        [scholarUserId, UserRole.SCHOLARSHIP_OFFICER, 'scholarship@certischolar.com'],
        [verifUserId, UserRole.VERIFICATION_OFFICER, 'officer@certischolar.com'],
        [adminUserId, UserRole.ADMIN, 'admin@certischolar.com'],
      ] as const) {
        const res = await request(app)
          .get('/api/v1/reports/overview')
          .set('Authorization', `Bearer ${signToken(id, role, email)}`);
        expect(res.status).toBe(200);
        expect(res.body?.success).toBe(true);
      }

      const csvRes = await request(app)
        .get('/api/v1/reports/export-roster')
        .set('Authorization', `Bearer ${signToken(scholarUserId, UserRole.SCHOLARSHIP_OFFICER, 'scholarship@certischolar.com')}`);
      expect(csvRes.status).toBe(200);
      expect(csvRes.headers['content-type']).toContain('text/csv');
    });

    it('forbids STUDENT from /api/v1/reports/* endpoints with 403', async () => {
      stubUsersAndReports();

      const token = signToken(stuUserId, UserRole.STUDENT, 'student@certischolar.com');
      const overviewRes = await request(app)
        .get('/api/v1/reports/overview')
        .set('Authorization', `Bearer ${token}`);
      expect(overviewRes.status).toBe(403);

      const exportRes = await request(app)
        .get('/api/v1/reports/export-roster')
        .set('Authorization', `Bearer ${token}`);
      expect(exportRes.status).toBe(403);
    });
  });
});
